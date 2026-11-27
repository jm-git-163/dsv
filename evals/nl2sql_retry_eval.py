"""NL2SQL 자기교정 루프의 재시도 효과표(2주 2차시 p.11 D4.4 · 3주 2차시 p.12, 대조표 #72·#106).

기본(--sim): **모의 생성기** — 첫 시도에 강의가 든 전형적 오류(없는 열·없는 표·형식 미준수·위험 SQL)를 일부러 내고,
'원래 질문 + 실패한 SQL + 구체적 오류'를 받으면 정답 SQL 로 고친다. 일부는 오류를 무시하고 같은 SQL 을 반복(→ 중단),
일부는 질문에 이름이 없어 되묻는다(→ 재시도 무효). 루프가 규칙대로 도는지 보는 것이지 **실제 LLM 의 효과가 아니다.**
--real: app/llm.py 가 Claude/Azure 로 켜져 있을 때 같은 질문으로 진짜 효과를 잰다(비용 발생 — 사람이 결정).
사용: python -m evals.nl2sql_retry_eval [--real]   → evals/nl2sql_retry_results.md
"""
from __future__ import annotations

import collections
import json
import pathlib
import sqlite3
import sys
import tempfile

from app import db, llm, nl2sql

H = pathlib.Path(__file__).resolve().parent
CORRUPT = [  # (오류 유형, 정답 SQL → 첫 시도 SQL)
    ("COLUMN_NOT_FOUND", lambda s: s.replace("result", "outcome", 1) if "result" in s else s.replace("tactic", "scam_type", 1) if "tactic" in s else s.replace("duration_s", "seconds", 1) if "duration_s" in s else s.replace("user_alias", "alias", 1)),
    ("TABLE_NOT_ALLOWED", lambda s: s.replace("FROM sessions", "FROM session", 1).replace("FROM plays", "FROM play", 1)),
    ("FORMAT", lambda s: "결과를 보려면 세션 표를 보면 됩니다."),
    ("UNSAFE_SQL", lambda s: "DELETE FROM sessions"),
]


def sim_chat_for(items):
    """질문별로 시나리오를 정한 모의 chat(system, user, fallback) -> (text, src)."""
    plan = {}
    for i, it in enumerate(items):
        kind, bad = CORRUPT[i % len(CORRUPT)]
        stubborn = i == len(items) - 1                      # 마지막 문항: 오류를 받아도 같은 SQL 을 반복
        plan[it["q"]] = (kind, bad(it["gold_sql"]), it["gold_sql"], stubborn)

    def chat(system, user, fallback, max_tokens=200):
        if user.startswith("원래 질문: "):
            q = user.split("\n")[0].removeprefix("원래 질문: ")
            kind, bad, gold, stubborn = plan[q]
            sql = bad if stubborn else gold
        else:
            q = user
            if q in CLARIFY:
                return json.dumps({"sql": None, "tables": [], "assumptions": [], "clarification_needed": "누구의 기록인지 이름을 알려 주세요."}, ensure_ascii=False), "sim"
            kind, sql, gold, stubborn = plan[q]
        if sql.startswith("결과를"):
            return sql, "sim"
        return json.dumps({"sql": sql, "tables": ["sessions"], "assumptions": [], "clarification_needed": None}, ensure_ascii=False), "sim"
    return chat


CLARIFY = ["최근 결과 보여 줘", "지난번에 몇 번 틀렸어"]


def run(real: bool = False) -> dict:
    spec = json.load(open(H / "nl2sql_ex.json", encoding="utf-8"))
    tmp = pathlib.Path(tempfile.mkdtemp()) / "retry.db"
    con = sqlite3.connect(tmp); con.executescript(db.SCHEMA)
    con.executemany("INSERT INTO sessions VALUES (?,?,?,?,?,?,?,?,?,?)", spec["fixture"]["sessions"])
    con.executemany("INSERT INTO plays (session_id,user_alias,scene,tactic,turn,choice_label,success,created_at) VALUES (?,?,?,?,?,?,?,?)",
                    spec["fixture"]["plays"])
    con.commit(); con.close()
    old = db.DB_PATH; db.DB_PATH = tmp
    try:
        chat = llm.chat if real else sim_chat_for(spec["items"])
        res = []
        for it in spec["items"]:
            g = nl2sql.generate(it["q"], chat=chat, shots="")
            ok = False
            if g["status"] == "ok":
                c2 = sqlite3.connect(tmp)
                got = [tuple(r) for r in c2.execute(nl2sql.validate(g["sql"])).fetchall()]; c2.close()
                ok = sorted(map(str, got)) == sorted(map(str, map(tuple, it["expected"])))
            first = g["log"][0] if g["log"] else {}
            res.append({"q": it["q"], "first_error": first.get("error_code"), "status": g["status"], "attempts": g["attempts"],
                        "ex_ok": ok, "log": g["log"]})
        for q in CLARIFY:
            g = nl2sql.generate(q, chat=chat, shots="")
            res.append({"q": q, "first_error": "정보 없음", "status": g["status"], "attempts": g["attempts"], "ex_ok": None, "log": g["log"]})
    finally:
        db.DB_PATH = old
    return {"mode": "real" if real else "sim", "items": res}


def table(R: dict) -> str:
    by = collections.defaultdict(lambda: {"n": 0, "first_ok": 0, "fixed": 0, "stopped": 0, "clar": 0, "retries": 0})
    for r in R["items"]:
        k = r["first_error"] or "첫 시도 성공"
        b = by[k]; b["n"] += 1; b["retries"] += max(0, r["attempts"] - 1)
        if r["status"] == "ok" and r["attempts"] == 1: b["first_ok"] += 1
        if r["status"] == "ok" and r["attempts"] > 1: b["fixed"] += 1
        if r["status"] == "failed": b["stopped"] += 1
        if r["status"] == "clarification_needed": b["clar"] += 1
    rows = "\n".join(f"| {k} | {v['n']} | {v['retries']} | {v['fixed']} | {v['stopped']} | {v['clar']} |" for k, v in by.items())
    n = len(R["items"]); okn = sum(r["status"] == "ok" for r in R["items"])
    ex = [r for r in R["items"] if r["ex_ok"] is not None]
    note = ("**모의 생성기** — 첫 시도에 일부러 전형적 오류를 내고, 오류를 받으면 정답으로 고치게 만든 것. "
            "루프 규칙(오류 첨부·상한 3회·같은 오류 반복 시 중단·정보 없으면 재시도 안 함)이 지켜지는지 보는 표이며 **실제 LLM 효과가 아니다.** "
            "키가 생기면 `python -m evals.nl2sql_retry_eval --real` 로 같은 질문의 진짜 값을 잰다(비용 발생).") if R["mode"] == "sim" else "실제 LLM 측정."
    return f"""# NL2SQL 자기교정 재시도 효과표 (자동 생성: python -m evals.nl2sql_retry_eval)

{note}

| 첫 시도 오류 유형 | 문항 | 재시도 수 | 재시도로 고쳐짐 | 같은 오류 반복으로 중단 | 정보 없음 → 재시도 안 하고 되묻기 |
|---|---|---|---|---|---|
{rows}

- 전체 {n}문항 중 SQL 확정 {okn} · 실행 결과 정답(EX) {sum(1 for r in ex if r['ex_ok'])}/{len(ex)}
- 재시도 유효 = 형식·열·표·위험 SQL 처럼 '고칠 정보가 오류 메시지에 있는' 경우. 무효 = 질문에 정보가 없는 경우(재시도하지 않음, 2주 2차시 p.11).
- 같은 오류가 두 번 나오면 상한(3회) 전에 멈추고 카탈로그 쿼리로 대체한다(app/nl2sql.py `to_sql`).
"""


if __name__ == "__main__":
    R = run(real="--real" in sys.argv)
    md = table(R)
    (H / "nl2sql_retry_results.md").write_text(md, encoding="utf-8")
    (H / "nl2sql_retry_results.json").write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf-8")
    print(md)
