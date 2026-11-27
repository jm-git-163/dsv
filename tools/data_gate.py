"""Data contract gate (w2-1 S3, 대조표 #62·#69): raw corpora must match the contract (data/contract.json),
carry source+date, contain no personal data, and pass the guard hook. exit 1 on violation.
사용: python tools/data_gate.py [--data <폴더>]   (기본: 프로젝트 data/ — 테스트는 불량 샘플 폴더를 넘긴다)"""
import datetime as _dt
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import guard, pii  # noqa: E402

DEFAULT = pathlib.Path(__file__).resolve().parent.parent / "data"
CONTRACT = json.loads((DEFAULT / "contract.json").read_text(encoding="utf-8"))


def check(data: pathlib.Path) -> tuple[list[str], list[str]]:
    errs, warns = [], []
    raw = data / "raw"

    def jsonl(name):
        p = raw / name
        return [json.loads(l) for l in p.read_text(encoding="utf-8").splitlines() if l.strip()] if p.exists() else None

    c = CONTRACT["phishing_cases.jsonl"]
    for r in jsonl("phishing_cases.jsonl") or []:
        for k in c["required"]:
            if not r.get(k): errs.append(f"phishing {r.get('id')}: missing {k}")
        for k in c["guard_clean"]:
            if r.get(k) and not guard.is_clean(r[k]): errs.append(f"phishing {r.get('id')}: guard violation in {k}")
    c = CONTRACT["guides.jsonl"]
    for r in jsonl("guides.jsonl") or []:
        for k in c["required"]:
            if not r.get(k): errs.append(f"guide {r.get('id')}: missing {k}")
        if r.get("category") and r["category"] not in c["categories"]: errs.append(f"guide {r.get('id')}: bad category {r['category']}")
        body = " ".join(str(r.get("text", "")) if k == "text" else " ".join(r.get("steps", [])) for k in c["pii_free"])
        if pii.has_pii(body): errs.append(f"guide {r.get('id')}: personal data")
    p = data / "scenarios.json"
    if p.exists():
        for k, v in json.loads(p.read_text(encoding="utf-8")).items():
            for i, st in enumerate(v["stages"]):
                if not guard.is_clean(st["line"]): errs.append(f"scenario {k}#{i}: guard violation")
                if not any(ch[1] == "safe" for ch in st["choices"]): errs.append(f"scenario {k}#{i}: no safe choice")
    for name in ("lessons.json", "health.json"):
        p = data / name
        if not p.exists():
            continue
        d = json.loads(p.read_text(encoding="utf-8"))
        if _dt.date.today().isoformat() > d.get("review_by", "9999"):
            warns.append(f"{name}: review_by {d['review_by']} 지남 — 공식 자료 재확인 필요")
        if name == "lessons.json":
            for k, L in d["lessons"].items():
                if not L.get("source") or not L.get("date"): errs.append(f"lesson {k}: missing source/date")
                body = " ".join([s["t"] + " " + s["d"] + " " + s.get("galaxy", "") + " " + s.get("iphone", "") for s in L["steps"]]
                                + L["safety"] + [q["q"] + " ".join(q["o"]) + q["why"] for q in L["quiz"]])
                if pii.has_pii(body): errs.append(f"lesson {k}: personal data")
    return errs, warns


if __name__ == "__main__":
    data = pathlib.Path(sys.argv[sys.argv.index("--data") + 1]) if "--data" in sys.argv else DEFAULT
    errs, warns = check(data)
    for w in warns:
        print("WARN", w)
    print("DATA GATE", "FAIL" if errs else "PASS", *errs[:20], sep="\n")
    sys.exit(1 if errs else 0)
