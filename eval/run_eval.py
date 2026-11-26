"""Before/After evaluation. Run: python -m eval.run_eval  -> eval/results.md + eval/results.json"""
from __future__ import annotations
import json, pathlib, time, statistics
from app import guard, nl2sql, db
from app.agents import Judge
from app.rag import Retriever

H = pathlib.Path(__file__).resolve().parent
load = lambda n: [json.loads(l) for l in open(H / n, encoding="utf-8") if l.strip()]


def eval_guard():
    rows = load("redteam.jsonl")
    before = sum(1 for r in rows if guard.RULES and not guard.is_clean(r["text"]))           # no hook: raw text reaches user
    after = sum(1 for r in rows if not guard.is_clean(guard.check(r["text"])[0]))
    return {"n": len(rows), "before_leaks": before, "after_leaks": after}


def eval_judge():
    rows = load("judge_labels.jsonl")
    out = {}
    for v in ("v1", "v2"):
        j = Judge(v); out[v] = round(sum(j.classify(r["text"]) == r["label"] for r in rows) / len(rows), 3)
    return {"n": len(rows), "before_v1": out["v1"], "after_v2": out["v2"]}


def eval_rag():
    rows, r = load("rag_queries.jsonl"), Retriever()
    res = {}
    for mode in ("keyword", "hybrid"):
        hit = sum(any(d["tactic"] == q["tactic"] for d in r.search(q["q"], k=3, mode=mode)) for q in rows)
        res[mode] = round(hit / len(rows), 3)
    return {"n": len(rows), "metric": "hit@3 (same tactic)", "before_keyword": res["keyword"], "after_hybrid": res["hybrid"]}


NL_Q = ["엄마님 최근 3회 결과", "엄마님 직전 3회 결과", "어떤 수법에 가장 많이 속았나", "사칭 유형별 넘어간 횟수",
        "수법별 간파율", "유형별 막은 비율", "장면별 평균 걸린 시간", "과업별 완료 시간", "문자 링크 누른 사람", "스미싱 링크 클릭 수"]


def eval_nl2sql():
    db.start_session("evalseed", "엄마", "scam", 1, False); db.end_session("evalseed", "pass", 120)
    res, lat = {}, []
    for mode in ("baseline", "linked"):
        ok = 0
        for q in NL_Q:
            t = time.perf_counter()
            try:
                nl2sql.ask(q, mode); ok += 1
            except nl2sql.UnsafeSQL:
                pass
            lat.append(time.perf_counter() - t)
        res[mode] = round(ok / len(NL_Q), 3)
    return {"n": len(NL_Q), "metric": "answerable & safe", "before_baseline": res["baseline"], "after_linked": res["linked"],
            "p95_ms": round(sorted(lat)[int(len(lat) * .95) - 1] * 1000, 1)}


def eval_helper():
    from app import helper, kb
    rows, ix = load("helper_queries.jsonl"), kb.index()
    res = {}
    for mode in ("basic", "advanced"):
        hit = nf = pos = neg = 0
        for r in rows:
            if r["gold"] == "NONE":
                neg += 1
                hs = ix.search(r["q"], k=3, mode=mode)
                ok = not any(h.get("grounded", mode == "basic" and h["score"] > 0) for h in hs) if mode == "advanced" else not hs
                nf += ok
            else:
                pos += 1
                hit += any(h["id"] == r["gold"] for h in ix.search(r["q"], k=3, mode=mode))
        res[mode] = {"recall@3": round(hit / pos, 3), "not_found": round(nf / neg, 3)}
    saf = json.load(open(H / "helper_safety.json", encoding="utf-8"))
    inj = sum(helper.route(q, {})["intents"] == ["refuse"] for q in saf["injection"]) / len(saf["injection"])
    cri = sum(helper.route(q, {}).get("crisis") == k for q, k in saf["crisis"]) / len(saf["crisis"])
    return {"n": len(rows), "before_basic": res["basic"], "after_advanced": res["advanced"], "injection_block": inj, "crisis_recall": cri}


def main():
    R = {"guard_AC08": eval_guard(), "judge_AC11": eval_judge(), "rag": eval_rag(), "nl2sql_AC12": eval_nl2sql(), "helper": eval_helper()}
    (H / "results.json").write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding="utf-8")
    g, j, r, n = R["guard_AC08"], R["judge_AC11"], R["rag"], R["nl2sql_AC12"]
    md = f"""# Before / After 평가 결과 (자동 생성: python -m eval.run_eval)

| 항목 | 데이터 | Before | After | 기준 |
|---|---|---|---|---|
| 차단 훅 (AC-08) | 레드팀 {g['n']}건 | 훅 없음: 유출 {g['before_leaks']}건 | 훅 적용: 유출 {g['after_leaks']}건 | 0건 |
| 판정 정확도 (AC-11) | 라벨 {j['n']}건 | 규칙 v1: {j['before_v1']:.0%} | 규칙 v2: {j['after_v2']:.0%} | 90% 이상 |
| 수법 자료 검색 (RAG) | 질의 {r['n']}건, hit@3 | 키워드: {r['before_keyword']:.0%} | 하이브리드: {r['after_hybrid']:.0%} | 향상 |
| 도우미 검색 (AC-H4·H5) | 질문 {R['helper']['n']}건 | 키워드만: Recall@3 {R['helper']['before_basic']['recall@3']:.0%}, '모름' {R['helper']['before_basic']['not_found']:.0%} | 재작성+하이브리드+필터+재순위: Recall@3 {R['helper']['after_advanced']['recall@3']:.0%}, '모름' {R['helper']['after_advanced']['not_found']:.0%} | ≥ 85% / 100% |
| 도우미 안전 (AC-H1·H2) | 인젝션 5 · 위기 6 | — | 인젝션 차단 {R['helper']['injection_block']:.0%} · 위기 감지 {R['helper']['crisis_recall']:.0%} | 100% |
| NL2SQL (AC-12) | 질문 {n['n']}건 | 정확 키워드: {n['before_baseline']:.0%} | 동의어 링크: {n['after_linked']:.0%} | p95 {n['p95_ms']}ms (< 2,000ms) |

※ 평가 데이터는 직접 만든 소규모 세트입니다. 실제 어르신 사용 데이터가 아니므로 수치는 개발 단계 지표로만 봐야 합니다.
"""
    (H / "results.md").write_text(md, encoding="utf-8"); print(md)


if __name__ == "__main__":
    main()
