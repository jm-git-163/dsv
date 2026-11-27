"""통합 지식 카드 인덱스 — 강의 화이트보드 설계(RAG = BM25 + VectorDB, 메타데이터 인덱스)를 적용.

카드 한 장 = { 제목(title) · 의도(intent) · 설명(desc) · 예시 질문(queries) · 키워드(keywords) · 파라미터(params) }
  - guide   : 휴대폰·생활 방법 안내(data/gold/guides.json)
  - lesson  : 배움 교실 32강(data/lessons.json)  → 답변에 '연습하러 가기' 버튼
  - benefit : 어르신 혜택·공공정보(data/public_info.json) → 답변에 공식 전화 버튼

검색 = 3개 순위를 RRF(Reciprocal Rank Fusion)로 합침
  ① 단어 BM25   ② 글자 2-gram BM25(조사 '문자를/문자' 차이 흡수)   ③ 벡터 유사도
벡터: AZURE_OPENAI_EMBED_DEPLOYMENT 가 있으면 Azure OpenAI 임베딩(의미 검색),
      없으면 글자 1~3-gram TF-IDF 코사인(로컬, 외부 호출 없음)으로 대신한다. 어느 쪽을 썼는지 vector_mode 로 밝힌다.
안전: 근거 점수가 낮으면 '찾지 못함'으로 처리(추측 금지). 전화번호는 데이터에 적힌 공식 번호만 쓴다.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import pathlib
from collections import Counter

from app.rag import BM25, _bigrams, _words

ROOT = pathlib.Path(__file__).resolve().parent.parent
GUIDES = ROOT / "data" / "gold" / "guides.json"
LESSONS = ROOT / "data" / "lessons.json"
PUBLIC = ROOT / "data" / "public_info.json"
FILTER_WORDS = {"age65": "65세 어르신 노인", "pension_recv": "기초연금", "alone": "혼자 사는 독거",
                "recipient": "기초생활수급 차상위", "lowincome": "저소득 형편", "age60": "60세"}


# ---------------------------------------------------------------- 카드 만들기
def build_cards() -> list[dict]:
    cards: list[dict] = []
    for g in json.loads(GUIDES.read_text(encoding="utf-8")):
        cards.append({"id": g["id"], "kind": "guide", "title": g["title"], "intent": g["category"],
                      "desc": g["text"], "queries": [f"{g['title']} 어떻게 해요", " ".join(g.get("tags", []))],
                      "keywords": g.get("tags", []) + g.get("apps", []),
                      "params": {"device": g.get("device", "any")}})
    L = json.loads(LESSONS.read_text(encoding="utf-8"))
    course_of = {lid: c for c in L["courses"] for lid in c["lessons"]}
    for lid, x in L["lessons"].items():
        c = course_of.get(lid, {})
        cards.append({"id": lid, "kind": "lesson", "title": x["title"], "intent": c.get("title", ""),
                      "desc": x.get("goal", ""), "queries": [f"{x['title']} 배우고 싶어요", x.get("goal", "")],
                      "keywords": [s["t"] for s in x.get("steps", [])],
                      "params": {"course": c.get("id", ""), "minutes": x.get("minutes")}})
    P = json.loads(PUBLIC.read_text(encoding="utf-8"))
    for it in P["items"]:
        cards.append({"id": it["id"], "kind": "benefit", "title": it["title"], "intent": it["cat"],
                      "desc": it["summary"], "queries": [f"{it['title']} 신청 방법", it["who"]],
                      "keywords": [FILTER_WORDS.get(t, t) for t in it.get("tags", [])],
                      "params": {"phones": it.get("phones", []), "valid_until": it.get("valid_until"),
                                 "apply_until": it.get("apply_until")}})
    return cards


def card_text(c: dict) -> str:
    # 제목·예시 질문은 두 번 넣어 가중치를 준다(필드 가중 인덱싱)
    return " ".join([c["title"], c["title"], c["intent"], c["desc"], *c["queries"], *c["queries"], *c["keywords"]])


# ---------------------------------------------------------------- 벡터
class CharTfidf:
    """글자 1~3-gram TF-IDF. 외부 API 없이 도는 대체 벡터(의미 이해는 못 하므로 이름도 그렇게 밝힌다)."""

    def __init__(self, texts: list[str]):
        grams = [self._grams(t) for t in texts]
        df = Counter(g for gs in grams for g in set(gs))
        n = len(texts)
        self.idf = {g: math.log((n + 1) / (d + 1)) + 1 for g, d in df.items()}
        self.vecs = [self._vec(gs) for gs in grams]

    @staticmethod
    def _grams(t: str) -> list[str]:
        s = "".join(t.split())
        return [s[i:i + k] for k in (1, 2, 3) for i in range(len(s) - k + 1)]

    def _vec(self, gs: list[str]) -> dict:
        tf = Counter(gs)
        v = {g: c * self.idf.get(g, 0.0) for g, c in tf.items() if g in self.idf}
        n = math.sqrt(sum(x * x for x in v.values())) or 1.0
        return {g: x / n for g, x in v.items()}

    def scores(self, q: str) -> list[float]:
        qv = self._vec(self._grams(q))
        return [sum(w * d.get(g, 0.0) for g, w in qv.items()) for d in self.vecs]


class AzureEmbed:
    """Azure OpenAI 임베딩. 카드 임베딩은 내용 해시로 캐시해서 재시작할 때 다시 부르지 않는다."""
    CACHE = pathlib.Path(os.getenv("DSV_EMB_CACHE", "/tmp/dsv-emb.json"))

    def __init__(self, texts: list[str]):
        from app.llm import _get_client
        self.client, self.dep = _get_client(), os.environ["AZURE_OPENAI_EMBED_DEPLOYMENT"]
        key = hashlib.sha256(("\n".join(texts) + self.dep).encode()).hexdigest()[:16]
        cache = json.loads(self.CACHE.read_text()) if self.CACHE.exists() else {}
        if cache.get("key") != key:
            cache = {"key": key, "vecs": self._embed(texts)}
            self.CACHE.write_text(json.dumps(cache))
        self.vecs = cache["vecs"]

    def _embed(self, texts: list[str]) -> list[list[float]]:
        r = self.client.embeddings.create(model=self.dep, input=texts)
        return [d.embedding for d in r.data]

    def scores(self, q: str) -> list[float]:
        qv = self._embed([q])[0]
        qn = math.sqrt(sum(x * x for x in qv)) or 1.0
        out = []
        for v in self.vecs:
            vn = math.sqrt(sum(x * x for x in v)) or 1.0
            out.append(sum(a * b for a, b in zip(qv, v)) / (qn * vn))
        return out


# ---------------------------------------------------------------- 인덱스
class CardIndex:
    def __init__(self, cards: list[dict] | None = None):
        self.cards = cards if cards is not None else build_cards()
        texts = [card_text(c) for c in self.cards]
        self.kw = BM25([_words(t) for t in texts])
        self.bg = BM25([_bigrams(t) for t in texts])
        self.vector_mode = "char-tfidf"
        self.vec = None
        if os.getenv("AZURE_OPENAI_ENDPOINT") and os.getenv("AZURE_OPENAI_EMBED_DEPLOYMENT"):
            try:
                self.vec, self.vector_mode = AzureEmbed(texts), "azure-embedding"
            except Exception:          # 임베딩이 안 되면 로컬 벡터로(서비스는 멈추지 않는다)
                self.vec = None
        if self.vec is None:
            self.vec = CharTfidf(texts)

    def search(self, query: str, k: int = 3, kinds: set[str] | None = None, device: str | None = None,
               legs: tuple[str, ...] = ("kw", "bg", "vec"), rerank: bool = True, rewrite_q: bool = True) -> list[dict]:
        """rerank·rewrite_q 는 평가(evals/rag_modes_eval.py)에서 한 단계씩 끄고 기여를 재려고 둔 스위치 — 운영은 늘 켬."""
        from app.kb import rewrite
        q = rewrite(query) if rewrite_q else query
        content = [w for w in _words(q) if len(w) >= 2]             # '수·것' 같은 한 글자 기능어는 근거로 치지 않는다
        raw = {"kw": self.kw.scores(content), "bg": self.bg.scores(_bigrams(q))}
        try:
            raw["vec"] = self.vec.scores(q)
        except Exception:
            raw["vec"] = [0.0] * len(self.cards)
        fused = Counter()
        for leg in legs:
            sc = raw[leg]
            ranked = [i for i in sorted(range(len(sc)), key=lambda i: -sc[i]) if sc[i] > 0]
            for pos, i in enumerate(ranked[:20]):
                fused[i] += 1 / (60 + pos + 1)
        out = []
        for i, s in fused.most_common():
            c = self.cards[i]
            if kinds and c["kind"] not in kinds:
                continue
            dev = c["params"].get("device")
            if device and dev and dev not in ("any", device):          # 파라미터(메타데이터) 필터
                continue
            kq = rewrite(query)
            hits = sum(1 for w in c["keywords"] if w and len(w) >= 2 and w in kq)
            title_hit = any(t in kq for t in [c["title"]] + [x for x in c["title"].replace("·", " ").replace("(", " ").replace(")", " ").split() if len(x) >= 2])
            grounded = raw["kw"][i] >= 3.0 or raw["vec"][i] >= (0.55 if self.vector_mode == "azure-embedding" else 0.42) or hits > 0 or title_hit
            out.append(dict(c, score=round(s + ((0.01 * hits + (0.05 if title_hit else 0)) if rerank else 0), 4), grounded=grounded,
                            legs={leg: round(raw[leg][i], 3) for leg in raw}))
        out.sort(key=lambda c: -c["score"])
        return out[:k]

    def related(self, query: str, today: str | None = None) -> list[dict]:
        """답변 아래에 붙일 '다음 할 일' 버튼(A2UI 방식: 서버는 정해진 부품 목록만 보내고 화면이 그린다)."""
        ui = []
        for c in self.search(query, k=6, kinds={"lesson", "benefit"}):
            if not c["grounded"]:
                continue
            if c["kind"] == "lesson" and not any(u["type"] == "lesson" for u in ui):
                ui.append({"type": "lesson", "id": c["id"], "course": c["params"]["course"],
                           "label": f"배움 교실: {c['title']}"})
            if c["kind"] == "benefit" and not any(u["type"] == "benefit" for u in ui):
                vu = c["params"].get("valid_until")
                ui.append({"type": "benefit", "id": c["id"], "label": f"혜택 안내: {c['title']}",
                           "phones": c["params"]["phones"][:1], "stale": bool(today and vu and today > vu)})
        return ui


_IX: CardIndex | None = None


def index() -> CardIndex:
    global _IX
    if _IX is None:
        _IX = CardIndex()
    return _IX
