"""Data pipeline for the phishing-tactic corpus (bronze -> silver -> gold).

bronze: data/raw/*.jsonl as collected (public guidance, summarised)
silver: schema-checked, whitespace-normalised, de-duplicated, guard-scrubbed
gold:   retrieval chunks + build manifest (counts, dropped rows) for the RAG index

Run: python -m app.pipeline
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re
import time

from app import guard

ROOT = pathlib.Path(__file__).resolve().parent.parent / "data"
REQUIRED = ["id", "title", "tactic", "text", "safe_action", "source"]


def _read(name: str) -> list[dict]:
    f = ROOT / "raw" / name
    return [json.loads(l) for l in f.read_text(encoding="utf-8").splitlines() if l.strip()]


def bronze() -> list[dict]:
    return _read("phishing_cases.jsonl")


GUIDE_REQUIRED = ["id", "title", "category", "text", "steps", "source", "date"]
GUIDE_CATS = {"device", "app", "scam", "safety", "life", "crisis"}


def guides() -> tuple[list[dict], list[dict]]:
    """Help-guide corpus. Official numbers/URLs are kept on purpose; personal data is not allowed (PII gate)."""
    from app import pii
    keep, dropped, seen = [], [], set()
    for r in _read("guides.jsonl"):
        if any(not r.get(k) for k in GUIDE_REQUIRED) or r["category"] not in GUIDE_CATS:
            dropped.append({"id": r.get("id"), "reason": "schema"}); continue
        if pii.has_pii(r["text"] + " ".join(r["steps"])):
            dropped.append({"id": r["id"], "reason": "pii"}); continue
        if r["id"] in seen:
            dropped.append({"id": r["id"], "reason": "duplicate"}); continue
        seen.add(r["id"])
        r["content"] = f"{r['title']}. {r['text']} " + " ".join(r["steps"]) + " " + " ".join(r.get("tags", []))
        keep.append(r)
    return keep, dropped


def silver(rows: list[dict]) -> tuple[list[dict], list[dict]]:
    keep, dropped, seen = [], [], set()
    for r in rows:
        if any(not str(r.get(k, "")).strip() for k in REQUIRED):
            dropped.append({"id": r.get("id"), "reason": "missing_field"})
            continue
        r = {k: re.sub(r"\s+", " ", str(r[k])).strip() for k in REQUIRED}
        h = hashlib.sha1(r["text"].encode()).hexdigest()
        if h in seen:
            dropped.append({"id": r["id"], "reason": "duplicate"})
            continue
        seen.add(h)
        r["text"], v = guard.check(r["text"])  # corpus must not carry numbers/URLs either
        if v:
            r["scrubbed"] = v
        keep.append(r)
    return keep, dropped


def gold(rows: list[dict]) -> list[dict]:
    return [{"chunk_id": r["id"], "title": r["title"], "tactic": r["tactic"],
             "content": f"{r['title']}. {r['text']} 대처: {r['safe_action']}",
             "safe_action": r["safe_action"], "source": r["source"]} for r in rows]


def data_version() -> dict:
    """입력 원본(raw) 파일별 sha256 앞 16자 + 전체 버전. 같은 입력이면 같은 값 — 빌드 시각 대신 이것으로 재현성을 본다(#128·#190)."""
    files = {}
    for name in ("phishing_cases.jsonl", "guides.jsonl"):
        files[name] = hashlib.sha256((ROOT / "raw" / name).read_bytes()).hexdigest()[:16]
    for name in ("scenarios.json", "lessons.json", "health.json", "public_info.json", "sql_catalog.json"):
        p = ROOT / name
        if p.exists():
            files[name] = hashlib.sha256(p.read_bytes()).hexdigest()[:16]
    allv = hashlib.sha256("".join(f"{k}:{v};" for k, v in sorted(files.items())).encode()).hexdigest()[:12]
    return {"data_version": allv, "inputs_sha256_16": files}


def run() -> dict:
    b = bronze()
    s, dropped = silver(b)
    g = gold(s)
    out = ROOT / "gold"
    out.mkdir(exist_ok=True)
    (out / "chunks.json").write_text(json.dumps(g, ensure_ascii=False, indent=1), encoding="utf-8")
    gd, gdrop = guides()
    (out / "guides.json").write_text(json.dumps(gd, ensure_ascii=False, indent=1), encoding="utf-8")
    # 빌드 시각은 넣지 않는다 — 같은 입력이면 manifest 도 같아야(두 번 돌려도 바뀌지 않음, git 상태가 늘 깨끗)
    manifest = {**data_version(), "bronze": len(b), "silver": len(s),
                "gold_chunks": len(g), "dropped": dropped, "guides": len(gd), "guides_dropped": gdrop,
                "lineage": {"phishing_cases.jsonl": "공식 기관 안내·보도 요약 재구성", "guides.jsonl": "공식 누리집·제조사 도움말·보도(출처·날짜 필드)"}}
    (out / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    return manifest


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=1))
