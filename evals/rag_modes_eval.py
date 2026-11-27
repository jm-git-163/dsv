"""RAG 단계별 실험(E0~E4)과 3모드 비교 — 같은 평가셋, 변수 하나씩.

강의 요구: 2주차 고급 RAG(쿼리 재작성·메타 필터·리랭킹을 하나씩 붙여 Before/After), 3모드(벡터만 / 하이브리드 RRF /
하이브리드+리랭커) Recall@k·MRR·nDCG 표, 실험표(Δ·채택/되돌림)·지연·토큰. 대조표 #77·#78·#158.

평가 대상: `app/cards.py` CardIndex(통합 카드 인덱스) — 운영에서는 AI 비서 답 아래 '다음 할 일' 버튼(`cards.related`)에만 쓰인다.
AI 비서의 안내 카드 검색·'모름' 판정은 `app/kb.py` GuideIndex 라 이 실험의 대상이 아니다.
평가셋: evals/cards_eval.py 의 GOLD(어르신 말투 24문항) — 질의 사전을 같은 문항으로 보강했으므로 **낙관적**이다.
지표: Hit@k = 정답 후보(여러 개) 중 하나라도 k위 안(Recall 이 아님). nDCG@10 = 정답 후보 전부를 관련 문서(1)로 친 값이라 MRR 보다 낮게 나올 수 있다.
토큰: 검색은 LLM 을 부르지 않아 모든 모드가 0 토큰. 지연은 이 PC 에서 잰 질의당 평균(ms).
실행: python -m evals.rag_modes_eval → evals/rag_modes_results.md / .json
"""
import json, math, pathlib, sys, time
try:
    sys.stdout.reconfigure(encoding="utf-8")       # 윈도우 콘솔(cp949)에서 표 출력이 깨지지 않게
except Exception:
    pass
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
    ("하이브리드 + 리랭커 (카드 인덱스 운영 설정)", dict(legs=("kw", "bg", "vec"), rerank=True, rewrite_q=True)),
]


def ndcg_at(top: list[str], ans: list[str], k: int = 10) -> float:
    """이진 관련도 nDCG@k: 정답 카드(여러 개 가능)는 관련도 1."""
    dcg = sum(1 / math.log2(i + 2) for i, t in enumerate(top[:k]) if t in ans)
    ideal = sum(1 / math.log2(i + 2) for i in range(min(len(ans), k)))
    return dcg / ideal if ideal else 0.0


def measure(ix: CardIndex, gold, kw: dict) -> dict:
    h1 = h3 = h5 = 0
    rr = nd = 0.0
    t0 = time.perf_counter()
    for q, ans in gold:
        top = [c["id"] for c in ix.search(q, k=10, **kw)]
        h1 += bool(top[:1] and top[0] in ans)
        h3 += any(t in ans for t in top[:3])
        h5 += any(t in ans for t in top[:5])
        rr += next((1 / (i + 1) for i, t in enumerate(top) if t in ans), 0.0)
        nd += ndcg_at(top, ans)
    ms = (time.perf_counter() - t0) * 1000 / len(gold)
    n = len(gold)
    return {"hit@1": round(h1 / n, 3), "hit@3": round(h3 / n, 3), "hit@5": round(h5 / n, 3),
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
            # 채택 규칙(이 실행에서 쓴 기준): nDCG@10 과 Hit@3 이 둘 다 떨어지지 않으면 채택
            verdict = "채택" if d >= 0 and m["hit@3"] >= prev["hit@3"] else "되돌림 검토"
        exps.append({"id": eid, "name": name, "variable": var, **m, "delta_ndcg": d, "verdict": verdict})
        prev = m
    modes = [{"mode": name, **measure(ix, gold, kw)} for name, kw in MODES]
    return {"n": len(gold), "vector_mode": ix.vector_mode, "experiments": exps, "modes": modes}


def to_md(R: dict) -> str:
    M = {m["mode"]: m for m in R["modes"]}
    E = {e["id"]: e for e in R["experiments"]}
    vec, hyb = R["modes"][0], R["modes"][1]
    L = ["# RAG 단계별 실험 · 3모드 비교 (자동 생성: python -m evals.rag_modes_eval)", "",
         "## 3줄 요약",
         f"1. 가장 큰 효과는 **질의 재작성**(E0→E1 nDCG@10 {E['E0']['ndcg@10']:.3f}→{E['E1']['ndcg@10']:.3f}). 2-gram·벡터는 작게 더한다.",
         f"2. 키워드·제목 **리랭크는 이 세트에서 순위를 낮췄다**(ΔnDCG {E['E4']['delta_ndcg']:+.3f}, Hit@3 은 그대로) — 운영은 보류 세트를 만든 뒤 결정.",
         f"3. 검색은 LLM 을 부르지 않아 토큰 0, 질의당 1ms 안팎. 수치는 튜닝 세트라 낙관적.", "",
         "- 평가 대상: `app/cards.py` CardIndex — 운영에서는 AI 비서 답 아래 '다음 할 일' 버튼(`cards.related`)에만 쓰인다. AI 비서의 안내 카드 검색·'모름' 판정(`app/kb.py` GuideIndex)은 이 실험 대상이 아니다.",
         f"- 평가셋: 어르신 말투 {R['n']}문항(`evals/cards_eval.py` GOLD). 질의 사전을 같은 문항으로 보강해서 **낙관적**(보류 세트 아님).",
         f"- 벡터: `{R['vector_mode']}`(키가 없으면 글자 TF-IDF). 토큰: 0. 지연: 이 PC 질의당 평균 ms(실행마다 조금씩 다름).",
         "- 지표: **Hit@k** = 정답 후보(문항마다 1~4개) 중 하나라도 k위 안에 들면 맞음(Recall 이 아님). **nDCG@10** = 정답 후보 전부를 관련 문서(관련도 1)로 친 값이라, 후보가 여럿인 문항에서는 MRR 보다 낮게 나온다.",
         "- 채택 규칙(이 실행에서 쓴 기준): 앞 단계보다 nDCG@10 과 Hit@3 이 둘 다 떨어지지 않으면 채택, 아니면 되돌림 검토. 규칙과 결과가 같은 커밋이라 '결과 전에 정했다'는 별도 기록은 없다.", "",
         "## 3모드 비교", "", "| 모드 | Hit@1 | Hit@3 | Hit@5 | MRR@10 | nDCG@10 | ms/질의 | 토큰 |", "|---|---|---|---|---|---|---|---|"]
    for m in R["modes"]:
        L.append(f"| {m['mode']} | {m['hit@1']:.0%} | {m['hit@3']:.0%} | {m['hit@5']:.0%} | {m['mrr@10']:.3f} | {m['ndcg@10']:.3f} | {m['ms_per_query']} | 0 |")
    L += ["", f"- 이 세트에서는 **벡터만**이 nDCG@10 최고({vec['ndcg@10']:.3f})이고, 하이브리드 RRF 는 1위 정확도(Hit@1 {hyb['hit@1']:.0%}·MRR {hyb['mrr@10']:.3f})가 더 높다. 하이브리드를 유지하는 이유: 벡터가 글자 TF-IDF 라 처음 보는 표현·정확한 이름(앱·기관)에 약할 수 있어 단어 BM25 를 같이 둔다 — 24문항 튜닝 세트로는 어느 쪽이 낫다고 단정할 수 없어 보류 세트로 다시 잰다."]
    L += ["", "## 변수 하나씩 (E0 → E4)", "", "| ID | 붙인 것 | Hit@1 | Hit@3 | Hit@5 | MRR@10 | nDCG@10 | ΔnDCG | ms/질의 | 판정 |", "|---|---|---|---|---|---|---|---|---|---|"]
    for e in R["experiments"]:
        d = "—" if e["delta_ndcg"] is None else f"{e['delta_ndcg']:+.3f}"
        L.append(f"| {e['id']} | {e['name']} | {e['hit@1']:.0%} | {e['hit@3']:.0%} | {e['hit@5']:.0%} | {e['mrr@10']:.3f} | {e['ndcg@10']:.3f} | {d} | {e['ms_per_query']} | {e['verdict']} |")
    e4 = R["experiments"][-1]
    if e4["verdict"] != "채택":
        L += ["", "## E4 판정 메모",
              f"- 리랭크(키워드·제목 일치 가산점)가 nDCG@10 을 {e4['delta_ndcg']:+.3f} 낮췄다. Hit@3·@5 는 그대로(정답이 3위 안에는 남음) — 순위만 바뀜.",
              "- 2026-11-27 확인한 원인: '배우고'·'전화'·'단톡방' 같은 흔한 키워드가 겹친 카드가 정답 위로 올라감(예: '검찰이라고 전화 왔어요' → 1위가 기관 사칭 카드가 아닌 다른 안내).",
              "- 결정: **카드 인덱스 운영 설정은 아직 그대로 둔다(보류).** 이 24문항은 질의 사전을 보강한 튜닝 세트라, 여기 맞춰 끄면 과적합이다. 리랭크의 제목 일치는 '다음 할 일' 버튼을 붙일지 정하는 근거 판정(grounded)에도 쓰인다. 보류 세트를 만든 뒤 그 결과로 끄거나 가중치를 줄인다."]
    L += ["", "## 다음 백로그(효과·비용 근거)",
          "- 보류 질문 세트(규칙을 안 본 사람이 쓴 어르신 말투 30문항)로 같은 표를 다시 잰다 — 지금 수치는 튜닝 세트라 낙관적.",
          "- 임베딩 키가 생기면 E3(벡터)만 바꿔 다시 잰다(다른 변수는 고정). 비용은 질의당 임베딩 1회.",
          "- 리랭크 가중치(0.01·0.05)는 보류 세트에서만 조정한다.",
          "- 메타 필터(기종·종류) 단계는 이 표에 없다 — 평가셋에 기종이 정해진 문항이 거의 없어서. 기종별 문항을 넣고 단계로 추가한다.", ""]
    return "\n".join(L)


if __name__ == "__main__":
    R = run()
    (ROOT / "rag_modes_results.json").write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf-8")
    (ROOT / "rag_modes_results.md").write_text(to_md(R), encoding="utf-8")
    print(to_md(R))
