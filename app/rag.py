"""Hybrid retrieval over the gold corpus.

- keyword: BM25 over whitespace tokens (Before baseline)
- hybrid:  keyword BM25 + character-bigram BM25 fused with Reciprocal Rank Fusion (After)
Korean particles break whitespace matching ("문자를" vs "문자"); bigrams recover it.
"""
from __future__ import annotations

import json
import math
import pathlib
import re
from collections import Counter

GOLD = pathlib.Path(__file__).resolve().parent.parent / "data" / "gold" / "chunks.json"


def _words(t: str) -> list[str]:
    return re.findall(r"[가-힣A-Za-z0-9]+", t.lower())


def _bigrams(t: str) -> list[str]:
    s = re.sub(r"[^가-힣A-Za-z0-9]", "", t.lower())
    return [s[i:i + 2] for i in range(len(s) - 1)]


class BM25:
    def __init__(self, docs: list[list[str]], k1: float = 1.5, b: float = 0.75):
        self.docs = [Counter(d) for d in docs]
        self.lens = [len(d) for d in docs]
        self.avg = sum(self.lens) / max(1, len(docs))
        df = Counter(t for d in docs for t in set(d))
        n = len(docs)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}
        self.k1, self.b = k1, b

    def scores(self, q: list[str]) -> list[float]:
        out = []
        for d, L in zip(self.docs, self.lens):
            s = 0.0
            for t in q:
                if t in d:
                    tf = d[t]
                    s += self.idf.get(t, 0) * tf * (self.k1 + 1) / (tf + self.k1 * (1 - self.b + self.b * L / self.avg))
            out.append(s)
        return out


class Retriever:
    def __init__(self, path: pathlib.Path = GOLD):
        if not path.exists():
            from app import pipeline
            pipeline.run()
        self.chunks = json.loads(path.read_text(encoding="utf-8"))
        texts = [c["content"] for c in self.chunks]
        self.kw = BM25([_words(t) for t in texts])
        self.bg = BM25([_bigrams(t) for t in texts])

    @staticmethod
    def _rank(scores: list[float]) -> list[int]:
        return [i for i in sorted(range(len(scores)), key=lambda i: -scores[i]) if scores[i] > 0]

    def search(self, query: str, k: int = 3, mode: str = "hybrid") -> list[dict]:
        r_kw = self._rank(self.kw.scores(_words(query)))
        if mode == "keyword":
            order = r_kw
        else:
            r_bg = self._rank(self.bg.scores(_bigrams(query)))
            fused = Counter()
            for ranking in (r_kw, r_bg):
                for pos, i in enumerate(ranking):
                    fused[i] += 1.0 / (60 + pos + 1)
            order = [i for i, _ in fused.most_common()]
        return [self.chunks[i] for i in order[:k]]

    def by_tactic(self, tactic: str) -> list[dict]:
        return [c for c in self.chunks if c["tactic"] == tactic]
