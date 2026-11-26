"""Data contract gate (w2-1): raw corpora must match schema, carry source+date, and contain no personal data. exit 1 on violation."""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import guard, pii
R = pathlib.Path(__file__).resolve().parent.parent / "data" / "raw"
errs = []
for l in (R / "phishing_cases.jsonl").read_text(encoding="utf-8").splitlines():
    r = json.loads(l)
    for k in ("id", "title", "tactic", "text", "safe_action", "source"):
        if not r.get(k): errs.append(f"{r.get('id')}: missing {k}")
    if not guard.is_clean(r["text"]): errs.append(f"{r['id']}: guard violation in corpus text")
for l in (R / "guides.jsonl").read_text(encoding="utf-8").splitlines():
    r = json.loads(l)
    for k in ("id", "title", "category", "text", "steps", "source", "date"):
        if not r.get(k): errs.append(f"{r.get('id')}: missing {k}")
    if pii.has_pii(r["text"] + " ".join(r["steps"])): errs.append(f"{r['id']}: personal data")
sc = json.loads((R.parent / "scenarios.json").read_text(encoding="utf-8"))
for k, v in sc.items():
    for i, st in enumerate(v["stages"]):
        if not guard.is_clean(st["line"]): errs.append(f"scenario {k}#{i}: guard violation")
        if not any(c[1] == "safe" for c in st["choices"]): errs.append(f"scenario {k}#{i}: no safe choice")
import datetime as _dt
for name in ("lessons.json", "health.json"):
    d = json.loads((R.parent / name).read_text(encoding="utf-8"))
    if _dt.date.today().isoformat() > d["review_by"]:
        print(f"WARN {name}: review_by {d['review_by']} 지남 — 공식 자료 재확인 필요")
    if name == "lessons.json":
        for k, L in d["lessons"].items():
            if not L.get("source") or not L.get("date"): errs.append(f"lesson {k}: missing source/date")
            body = " ".join([s["t"] + " " + s["d"] + " " + s.get("galaxy", "") + " " + s.get("iphone", "") for s in L["steps"]] + L["safety"] + [q["q"] + " ".join(q["o"]) + q["why"] for q in L["quiz"]])
            if pii.has_pii(body): errs.append(f"lesson {k}: personal data")
print("DATA GATE", "FAIL" if errs else "PASS", *errs[:20], sep="\n")
sys.exit(1 if errs else 0)
