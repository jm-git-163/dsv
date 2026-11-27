"""Help-guide retrieval for the '무엇이든 물어보세요' helper (w2-3 advanced RAG, applied).

Pipeline: query rewrite (senior vocabulary -> guide vocabulary) -> hybrid BM25 (word + char-bigram, RRF)
          -> metadata filter (device: galaxy / iphone / any) -> rerank (my-apps, device, category boosts)
          -> grounding threshold ("찾지 못함" instead of guessing).
Every answer keeps claim · steps · source · date so the UI can show where it came from.
"""
from __future__ import annotations

import json
import re
import pathlib
from collections import Counter

from app.rag import BM25, _bigrams, _words

GUIDES = pathlib.Path(__file__).resolve().parent.parent / "data" / "gold" / "guides.json"

# How people actually ask  ->  words used in the guides
REWRITE = {
    "카톡": "카카오톡", "단톡": "카카오톡", "글씨": "글자", "잘 안 보여": "글자 크게", "안보여": "글자 크게", "작아서": "글자 크게",
    "폰": "휴대폰", "핸드폰": "휴대폰", "스마트폰": "휴대폰", "삼성": "갤럭시", "애플": "아이폰",
    "이상한 문자": "의심 문자 스미싱", "링크": "링크 스미싱", "모르는 전화": "모르는 번호 스팸 피싱", "070": "모르는 번호 스팸",
    "돈 보냈": "송금 피해 지급정지", "입금했": "송금 피해 지급정지", "속았": "피해 지급정지",
    "배우고": "배우 교육", "가르쳐": "교육 배움터", "택시 잡": "택시 콜택시", "녹음": "통화 녹음",
    "대출 막": "여신거래 안심차단", "통장 막": "계좌 안심차단",
    "추운": "추위 한랭질환", "추워": "추위 한랭질환", "더운": "더위 온열질환", "더워": "더위 온열질환", "먼지": "미세먼지",
    "혼자 사": "독거 혼자 사는 돌봄", "까는": "앱 설치", "깔아": "앱 설치", "깔고": "앱 설치",
    "챗GPT": "AI 인공지능 물어보기", "챗지피티": "AI 인공지능 물어보기", "인공지능": "AI",
    "목소리": "AI 목소리 가족 사칭", "아들": "가족 사칭", "딸이": "가족 사칭", "검찰": "검찰 기관 사칭", "경찰이라": "기관 사칭",
    "투자": "투자 사기 리딩방 고수익", "코인": "투자 사기 고수익", "일자리": "노인일자리 사회활동", "요양": "장기요양 등급", "외로": "말벗 돌봄", "난방비": "에너지바우처", "연금": "기초연금",
}
DEVICE_WORDS = {"galaxy": ["갤럭시", "삼성"], "iphone": ["아이폰", "애플"]}
NAMES = re.compile(r"카카오톡|카톡|아이폰|갤럭시|삼성|애플|휴대폰|핸드폰|스마트폰|폰")


def _tag_in(tag: str, query: str) -> bool:
    """근거 판정용 태그 일치: 단어 앞부분이 같아야 한다('글씨가' ⊃ 글씨 O, '영상통화' ⊃ 통화 X). 띄어쓴 태그는 그대로 포함 검사."""
    if " " in tag:
        return tag in query
    return any(w.startswith(tag) for w in re.findall(r"[가-힣A-Za-z0-9]+", query))


def rewrite(q: str) -> str:
    extra = [v for k, v in REWRITE.items() if k in q]
    return q + (" " + " ".join(extra) if extra else "")


def detect_device(q: str) -> str | None:
    for dev, words in DEVICE_WORDS.items():
        if any(w in q for w in words):
            return dev
    return None


class GuideIndex:
    def __init__(self, path: pathlib.Path = GUIDES):
        if not path.exists():
            from app import pipeline
            pipeline.run()
        self.docs = json.loads(path.read_text(encoding="utf-8"))
        texts = [d["content"] for d in self.docs]
        self.kw = BM25([_words(t) for t in texts])
        self.bg = BM25([_bigrams(t) for t in texts])

    def search(self, query: str, k: int = 3, device: str | None = None, my_apps: list[str] | None = None,
               categories: set[str] | None = None, mode: str = "advanced") -> list[dict]:
        """mode=basic: raw query, keyword BM25 only (Before).  mode=advanced: full pipeline (After)."""
        q = query if mode == "basic" else rewrite(query)
        kw = self.kw.scores(_words(q))
        if mode == "basic":
            order = [i for i in sorted(range(len(kw)), key=lambda i: -kw[i]) if kw[i] > 0]
            return [dict(self.docs[i], score=round(kw[i], 3)) for i in order[:k]]
        bg = self.bg.scores(_bigrams(q))
        fused = Counter()
        for sc in (kw, bg):
            ranked = [i for i in sorted(range(len(sc)), key=lambda i: -sc[i]) if sc[i] > 0]
            for pos, i in enumerate(ranked):
                fused[i] += 1 / (60 + pos + 1)
        # 근거 판정은 '이름만 같은 것'을 빼고 본다: 아이폰·카톡 같은 기기·앱 이름만 겹치면 근거가 아니다(카드 없는 질문에 엉뚱한 카드 방지)
        q_content = NAMES.sub(" ", q)
        kw_content = self.kw.scores(_words(q_content))
        dev = detect_device(query) or device
        out = []
        for i, s in fused.items():
            d = self.docs[i]
            if dev and d["device"] not in ("any", dev):          # metadata filter
                continue
            if categories and d["category"] not in categories:
                continue
            boost = 0.0
            if dev and d["device"] == dev:
                boost += 0.004
            if my_apps and set(d.get("apps", [])) & set(my_apps):
                boost += 0.003
            hits = sum(1 for t in d.get("tags", []) if t in query)  # rerank on exact intent words
            boost += 0.02 * hits
            content_hits = sum(1 for t in d.get("tags", []) if _tag_in(t, query) and not NAMES.fullmatch(t))
            grounded = kw_content[i] >= 3.0 or content_hits > 0    # grounding threshold(이름 말고 내용이 맞아야)
            out.append(dict(d, score=round(s + boost, 4), grounded=grounded, hits=hits))
        out.sort(key=lambda d: -d["score"])
        return out[:k]

    def answer(self, query: str, **kw) -> dict:
        hits = [h for h in self.search(query, **kw) if h.get("grounded")]
        if not hits:
            return {"found": False, "message": "그 질문은 제가 확실히 아는 자료가 없어요. 틀린 걸 알려 드리면 안 되니까, "
                                               "디지털배움터(1800-0096)나 가족에게 물어봐 주세요."}
        top = hits[0]
        return {"found": True, "claim": top["text"], "title": top["title"], "steps": top["steps"],
                "source": top["source"], "date": top["date"], "url": top.get("url", ""), "id": top["id"],
                "also": [{"id": h["id"], "title": h["title"]} for h in hits[1:3]]}


_INDEX: GuideIndex | None = None


def index() -> GuideIndex:
    global _INDEX
    if _INDEX is None:
        _INDEX = GuideIndex()
    return _INDEX
