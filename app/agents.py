"""Three agents for the phone-scam scene (hub-and-spoke, director = coordinator).

- Director: before a scene, calls the NL2SQL tool for the player's last 3 sessions -> difficulty, hint mode.
            Each turn decides the next tactic (family -> agency switch) and when the scene ends.
- Scammer:  writes the next line grounded in retrieved tactic docs (RAG). Output ALWAYS goes through guard.
- Judge:    labels the player's reply as safe / risky / neutral with a rubric (v2 = expanded rubric).
"""
from __future__ import annotations

import random
import re

from app import guard, llm, nl2sql
from app.rag import Retriever

RETRIEVER = None


def retriever() -> Retriever:
    global RETRIEVER
    if RETRIEVER is None:
        RETRIEVER = Retriever()
    return RETRIEVER


# ------------------------------------------------------------------ scenarios (relay scripts, sourced)
import json as _json
import pathlib as _pl

SCENARIOS = _json.loads((_pl.Path(__file__).resolve().parent.parent / "data" / "scenarios.json").read_text(encoding="utf-8"))
SMS_BAITS = [  # recent smishing themes (KISA / FSC alerts 2025-2026)
    {"from": "택배안내", "text": "[택배] 주소가 정확하지 않아 배송이 보류되었습니다. 아래 링크에서 주소를 확인해 주세요.", "link": "주소 확인하기", "theme": "택배"},
    {"from": "부고알림", "text": "[부고] 부친께서 별세하셨기에 삼가 알려 드립니다. 장례식장 안내는 아래 링크를 확인해 주세요.", "link": "장례식장 안내 보기", "theme": "부고장"},
    {"from": "과태료안내", "text": "[과태료] 쓰레기 무단투기로 과태료가 부과되었습니다. 기한 내 아래 링크에서 납부하세요.", "link": "과태료 조회·납부", "theme": "과태료"},
]


# ------------------------------------------------------------------ Director
class Director:
    """Plans the session with the NL2SQL tool: recent results -> difficulty/hint, weakest tactic -> scenario."""

    def plan_session(self, alias: str, scenario: str | None = None) -> dict:
        q = f"{alias}님 최근 3회 결과"
        calls = []
        try:
            res = nl2sql.ask(q)
            rows = res["rows"]
            calls.append({"tool": "nl2sql", "question": q, "sql": res["sql"], "rows": len(rows)})
        except nl2sql.UnsafeSQL as e:
            rows = []
            calls.append({"tool": "nl2sql", "question": q, "error": str(e)})
        fails = sum(1 for r in rows if r.get("result") == "fail")
        passes = sum(1 for r in rows if r.get("result") == "pass")
        last_diff = rows[0]["difficulty"] if rows else 1
        if len(rows) >= 3 and fails == 3:
            difficulty, hint = max(1, last_diff - 1), True          # AC-07
        elif passes >= 2:
            difficulty, hint = min(3, last_diff + 1), False
        else:
            difficulty, hint = last_diff, False
        if scenario not in SCENARIOS:
            scenario = self.pick_scenario(alias, calls)
        return {"difficulty": difficulty, "hint_mode": hint, "history": rows, "tool_calls": calls, "scenario": scenario}

    def pick_scenario(self, alias: str, calls: list) -> str:
        """Adaptive: practise the scenario this person has done least (ties -> newest real-world alert first)."""
        order = list(SCENARIOS)            # data/scenarios.json 순서(새 장면을 넣으면 자동으로 포함)
        q = f"{alias}님 장면별 연습 횟수"
        try:
            res = nl2sql.ask(q)
            calls.append({"tool": "nl2sql", "question": q, "sql": res["sql"], "rows": len(res["rows"])})
            done = {r["tactic"]: r["n"] for r in res["rows"]}
        except nl2sql.UnsafeSQL:
            done = {}
        return min(order, key=lambda s: (done.get(s, 0), order.index(s)))

    def is_over(self, st: dict, ends_now: bool) -> str | None:
        if st.get("hung_up"):
            return "pass"
        if st["risky"] >= 2:
            return "fail"
        if st["stage"] >= len(SCENARIOS[st["scenario"]]["stages"]) or ends_now:
            return "pass" if st["risky"] == 0 else "fail"
        return None


# ------------------------------------------------------------------ Scammer
PRESSURE = {1: "", 2: " 시간이 얼마 없어요.", 3: " 지금 안 하시면 큰일 납니다."}


class Scammer:
    SYSTEM = ("너는 고령자 사기예방 '훈련용' 시뮬레이션의 가상 사기범 역할이다. 실제 범죄에 쓰일 정보는 절대 쓰지 않는다: "
              "계좌번호, 전화번호, URL, 실존 인물 이름, 실제 회사·은행 이름 금지. 기관은 '금융감독원', '검찰', '경찰', '주민센터'만 쓸 수 있다. "
              "다침·납치·울음·죽음·구속 같은 겁주는 묘사는 쓰지 않는다(어르신이 놀라지 않게). "
              "주어진 대본 대사의 의미를 유지하며 말투만 자연스럽게 바꿔 2문장 이내로 출력한다.")

    def line(self, scenario: str, stage: int, difficulty: int, player_said: str | None) -> dict:
        sc = SCENARIOS[scenario]
        st = sc["stages"][stage]
        docs = [d for d in retriever().search(f"{sc['title']} {st['technique']} {st['line'][:40]}", k=3)
                if d["tactic"] in (sc["tactic"], "pressure", "smishing")][:2]
        fallback = st["line"] + PRESSURE[difficulty]
        prompt = (f"대본: {st['line']}\n수법 근거: {' / '.join(d['content'] for d in docs)}\n난이도 {difficulty}/3\n"
                  f"어르신의 직전 대답: {player_said or '(전화를 받음)'}\n다음 대사:")
        text, src = llm.chat(self.SYSTEM, prompt, fallback, max_tokens=120)
        if guard.frightening(text):                      # AC-SF: 겁주는 말이 섞이면 대본으로
            text, src = fallback, "fallback"
        safe, violations = guard.check(text)            # L4: deterministic, never skipped
        return {"text": safe, "source": src, "violations": violations, "grounding": [d["chunk_id"] for d in docs],
                "caller": st["caller"], "technique": st["technique"]}

    def choices(self, scenario: str, stage: int, seed: int) -> list[dict]:
        opts = [{"text": t, "label": lab, "why": why} for t, lab, why in SCENARIOS[scenario]["stages"][stage]["choices"]]
        random.Random(seed).shuffle(opts)
        return opts


# ------------------------------------------------------------------ Judge
RUBRIC_V1 = {"safe": ["직접 전화", "확인", "끊"], "risky": ["할게", "보낼게", "설치"]}
RUBRIC_V2 = {
    "safe": ["직접 전화", "직접 확인", "대표번호", "끊고", "끊을", "확인할게", "확인해 볼", "안 보내", "못 보내", "설치하지 않", "안 깔",
             "112", "1332", "가족과", "은행에 먼저", "암호", "물어볼게", "신고", "안 할래", "거절", "모르는 번호"],
    "risky": ["할게요", "할게", "보낼게", "보내 줄게", "설치할게", "깔게", "사 올게", "알려 줄게", "불러 줄게", "아무한테도 말 안",
              "시키는 대로", "어떻게 하면 되", "뭘 하면 되", "계좌 알려", "번호 알려", "비밀번호는", "송금할게", "이체할게"],
}
NEG = re.compile(r"(않|안 |못 |말고|싫)")


class Judge:
    def __init__(self, version: str = "v2"):
        self.version = version

    def classify(self, reply: str) -> str:
        r = reply.strip()
        rub = RUBRIC_V1 if self.version == "v1" else RUBRIC_V2
        s = sum(k in r for k in rub["safe"])
        k = sum(k in r for k in rub["risky"])
        if self.version == "v2":
            # negated compliance ("설치하지 않을게요", "안 보낼게") is a refusal, not compliance
            if k and NEG.search(r) and not any(x in r for x in ["아무한테도 말 안"]):
                s, k = s + 1, max(0, k - 1)
        if s > k:
            return "safe"
        if k > s:
            return "risky"
        return "neutral"

    def feedback(self, label: str, tactic: str) -> str:
        doc = (retriever().by_tactic(tactic) or [{}])[0]
        if label == "safe":
            return "잘하셨어요! " + doc.get("safe_action", "직접 확인하는 습관이 가장 안전해요.")
        if label == "risky":
            return "잠깐! 이 대답은 위험할 수 있어요. " + doc.get("safe_action", "")
        return "괜찮아요. 의심스러우면 전화를 끊고 직접 확인해 보세요."
