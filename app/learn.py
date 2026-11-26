"""배움 교실·건강 알림 데이터 (data/lessons.json, data/health.json). 날짜 기반 계산은 서버에서 한다."""
from __future__ import annotations
import datetime as dt, json, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent / "data"
KST = dt.timezone(dt.timedelta(hours=9))
def _load(name: str) -> dict:
    return json.loads((ROOT / name).read_text(encoding="utf-8"))
LESSONS = _load("lessons.json")
HEALTH = _load("health.json")
PUBLIC = _load("public_info.json")

def current_term(now: dt.datetime | None = None) -> dict | None:
    now = now or dt.datetime.now(KST)
    past = [t for t in HEALTH["terms"] if dt.datetime.fromisoformat(t["at"]) <= now]
    if not past:
        return None
    cur = past[-1]
    nxt = next((t for t in HEALTH["terms"] if dt.datetime.fromisoformat(t["at"]) > now), None)
    return {"name": cur["name"], "at": cur["at"], "meaning": HEALTH["meaning"][cur["name"]],
            "next": nxt and {"name": nxt["name"], "at": nxt["at"], "days": (dt.datetime.fromisoformat(nxt["at"]).date() - now.date()).days}}

def today(now: dt.datetime | None = None) -> dict:
    now = now or dt.datetime.now(KST)
    term = current_term(now)
    season = next((k for k, v in HEALTH["season"].items() if term and term["name"] in v["terms"]), None)
    vax = [v for v in HEALTH["vaccines"] if v["from"] <= now.date().isoformat() <= v["to"]]
    stale = now.date().isoformat() > HEALTH["review_by"]
    return {"date": now.date().isoformat(), "term": term, "season": season,
            "tips": HEALTH["season"][season]["tips"] if season else [], "vaccines": vax,
            "weather_rules": HEALTH["weather"], "air_note": HEALTH["air_note"],
            "data_version": HEALTH["version"], "review_by": HEALTH["review_by"], "stale": stale}


def public_now(now: dt.datetime | None = None) -> dict:
    """공공 정보에 오늘 날짜 기준 상태를 붙인다: 유효기간 지남(stale) · 신청 마감(closed). 날짜는 한국 시간."""
    now = now or dt.datetime.now(dt.timezone(dt.timedelta(hours=9)))
    today_s = now.strftime("%Y-%m-%d")
    items = []
    for it in PUBLIC["items"]:
        x = dict(it)
        x["stale"] = bool(it.get("valid_until") and today_s > it["valid_until"])
        x["closed"] = bool(it.get("apply_until") and today_s > it["apply_until"])
        items.append(x)
    return dict(PUBLIC, items=items, today=today_s)
