"""RAG 단계별 실험(E0~E4)과 3모드 비교 — 같은 평가셋, 변수 하나씩.

강의 요구: 2주차 고급 RAG(쿼리 재작성·메타 필터·리랭킹을 하나씩 붙여 Before/After), 3모드(벡터만 / 하이브리드 RRF /
하이브리드+리랭커) Recall@k·MRR·nDCG 표, 실험표(Δ·채택/되돌림)·지연·토큰. 대조표 #77·#78·#158.

평가셋: evals/cards_eval.py 의 GOLD(어르신 말투 24문항) — 질의 사전을 같은 문항으로 보강했으므로 **낙관적**이다.
토큰: 검색은 LLM 을 부르지 않아 모든 모드가 0 토큰. 지연은 이 PC 에서 잰 질의당 평균(ms).
실행: python -m evals.rag_modes_eval → evals/rag_modes_results.md / .json
"""
import json, math, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app.cards import CardIndex
from evals.cards_eval import GOLD

ROOT = pathlib.Path(__file__).resolve().parent

# (실험 ID, 이름, 바꾼 변수 하나, search 인자)
EXPERIMENTS = [
    ("E0", "단어 BM25만", "기준선", dict(legs=("kw",), rerank=False, rewrite_q=False)),
    ("E1", "+ 질의 재작성", "어르신 말 → 안내 말", dict(legs=("kw",), rerank=False, rewrite_q=True)),
    ("E2", "+ 글자 2-gram (RRF)", "두 번째 검색 다리", dict(legs=("kw", "bg"), rerank=False, rewrite_q=True)),
    ("E3", "+ 벡터 (RRF)", "세 번째 검색 다리", dict(legs=("kw", "bg", "vec"), rerank=False, rewrite_q=True)),
    ("E4", "+ 리랭크(키워드·제목 일치)", "재순위", dict(legs=("kw", "bg", "vec"), rerank=True, rewrite_q=True)),
]
MODES = [
    ("벡터만", dict(legs=("vec",), rerank=False, rewrite_q=True)),
    ("하이브리드 RRF(단어+2-gram+벡터)", dict(legs=("kw", "bg", "vec"), rerank=False, rewrite_q=True)),
    ("하이브리드 + 리랭커 (운영)", dict(legs=("kw", "bg", "vec"), rerank=True, rewrite_q=True)),
]


def ndcg_at(top: list[str], ans: list[str], k: int = 10) -> float:
    """이진 관련도 nDCG@k: 정답 카드(여러 개 가능)는 관련도 1."""
    dcg = sum(1 / math.log2(i + 2) for i, t in enumerate(top[:k]) if t in ans)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(len(ans), k)))
    return dcg / ideal if ideal else 0.0


def measure(ix: CardIndex, gold, kw: dict) -> dict:
    h1 = r3 = r5 = 0
    rr = nd = 0.0
    t0 = time.perf_counter()
    for q, ans in gold:
        top = [c["id"] for c in ix.search(q, k=10, **kw)]
        h1 += bool(top[:1] and top[0] in ans)
        r3 += any(t in ans for t in top[:3])
        r5 += any(t in ans for t in top[:5])
        rr += next((1 / (i + 1) for i, t in enumerate(top) if t in ans), 0.0)
        nd += ndcg_at(top, ans)
    ms = (time.perf_counter() - t0) * 1000 / len(gold)
    n = len(gold)
    return {"hit@1": round(h1 / n, 3), "recall@3": round(r3 / n, 3), "recall@5": round(r5 / n, 3),
            "mrr@10": round(rr / n, 3), "ndcg@10": round(nd / n, 3), "ms_per_query": round(ms, 2), "tokens": 0}


def run() -> dict:
    ix = CardIndex()
    ids = {c["id"] for c in ix.cards}
    gold = [(q, [a for a in ans if a in ids]) for q, ans in GOLD]
    gold = [(q, a) for q, a in gold if a]
    ix.search("준비", k=3)                                   # 첫 호출(벡터 준비) 시간을 지연에 넣지 않는다
    exps, prev = [], None
    for eid, name, var, kw in EXPERIMENTS:
        m = measure(ix, gold, kw)
        if prev is None:
            d, verdict = None, "기준선"
        else:
            d = round(m["ndcg@10"] - prev["ndcg@10"], 3)
            # 채택 규칙(결과를 보기 전에 정함): nDCG@10 이 떨어지지 않고 Recall@3 도 떨어지지 않으면 채택
            verdict = "채택" if d >= 0 and m["recall@3"] >= prev["recall@3"] else "되돌림 검토"
        exps.append({"id": eid, "name": name, "variable": var, **m, "delta_ndcg": d, "verdict": verdict})
        prev = m
    modes = [{"mode": name, **measure(ix, gold, kw)} for name, kw in MODES]
    return {"n": len(gold), "vector_mode": ix.vector_mode, "experiments": exps, "modes": modes}


def to_md(R: dict) -> str:
    L = ["# RAG 단계별 실험 · 3모드 비교 (자동 생성: python -m evals.rag_modes_eval)", "",
         f"- 평가셋: 어르신 말투 {R['n']}문항(`evals/cards_eval.py` GOLD). 질의 사전을 같은 문항으로 보강해서 **낙관적**(보류 세트 아님).",
         f"- 벡터: `{R['vector_mode']}`(키가 없으면 글자 TF-IDF). 토큰: 검색은 LLM 을 부르지 않아 0. 지연: 이 PC 질의당 평균 ms.",
         "- 채택 규칙(실행 전에 정함): 앞 단계보다 nDCG@10 과 Recall@3 이 둘 다 떨어지지 않으면 채택, 아니면 되돌림 검토.", "",
         "## 3모드 비교", "", "| 모드 | Hit@1 | Recall@3 | Recall@5 | MRR@10 | nDCG@10 | ms/질의 | 토큰 |", "|---|---|---|---|---|---|---|---|"]
    for m in R["modes"]:
        L.append(f"| {m['mode']} | {m['hit@1']:.0%} | {m['recall@3']:.0%} | {m['recall@5']:.0%} | {m['mrr@10']:.3f} | {m['ndcg@10']:.3f} | {m['ms_per_query']} | 0 |")
    L += ["", "## 변수 하나씩 (E0 → E4)", "", "| ID | 붙인 것 | Hit@1 | Recall@3 | Recall@5 | MRR@10 | nDCG@10 | ΔnDCG | ms/질의 | 판정 |", "|---|---|---|---|---|---|---|---|---|---|"]
    for e in R["experiments"]:
        d = "—" if e["delta_ndcg"] is None else f"{e['delta_ndcg']:+.3f}"
        L.append(f"| {e['id']} | {e['name']} | {e['hit@1']:.0%} | {e['recall@3']:.0%} | {e['recall@5']:.0%} | {e['mrr@10']:.3f} | {e['ndcg@10']:.3f} | {d} | {e['ms_per_query']} | {e['verdict']} |")
    e4 = R["experiments"][-1]
    if e4["verdict"] != "채택":
        L += ["", "## E4 판정 메모",
              f"- 리랭크(키워드·제목 일치 가산점)가 nDCG@10 을 {e4['delta_ndcg']:+.3f} 낮췄다. Recall@3·@5 는 그대로(정답이 3위 안에는 남음) — 순위만 바뀜.",
              "- 2026-11-27 확인한 원인: '배우고'·'전화'·'단톡방' 같은 흔한 키워드가 겹친 카드가 정답 위로 올라감(예: '검찰이라고 전화 왔어요' → 1위가 기관 사칭 카드가 아닌 다른 안내).",
              "- 결정: **운영은 아직 그대로 둔다(보류).** 이 24문항은 질의 사전을 보강한 튜닝 세트라, 여기 맞춰 끄면 과적합이다. 리랭크는 근거 판정(제목 일치)과도 묶여 있어 AI 비서 '모름' 판정에 영향이 있다. 보류 세트를 만든 뒤 그 결과로 끄거나 가중치를 줄인다."]
    L += ["", "## 다음 백로그(효과·비용 근거)",
          "- 보류 질문 세트(규칙을 안 본 사람이 쓴 어르신 말투 30문항)로 같은 표를 다시 잰다 — 지금 수치는 튜닝 세트라 낙관적.",
          "- 임베딩 키가 생기면 E3(벡터)만 바꿔 다시 잰다(다른 변수는 고정). 비용은 질의당 임베딩 1회.",
          "- 리랭크가 순위만 올리고 Recall 은 그대로면, 리랭크 가중치(0.01·0.05)를 보류 세트에서만 조정한다.", ""]
    return "\n".join(L)


if __name__ == "__main__":
    R = run()
    (ROOT / "rag_modes_results.json").write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf-8")
    (ROOT / "rag_modes_results.md").write_text(to_md(R), encoding="utf-8")
    print(to_md(R))
