"""상충 정보 탐지(2주 3차시 p.12 D5.6, 대조표 #80).

같은 제도를 다른 자료가 다른 숫자로 말하면 **둘 중 하나를 고르거나 평균 내지 않고** 양쪽 값과 출처·날짜를 함께 보여 주고,
conflict 로그를 남긴다. 날짜가 함께 있어야 '시점 차이'를 모순으로 오해하지 않는다.

비교하는 사실(같은 종류끼리만):
  amount  — 금액(원). '349,700원'·'34만 9천7백 원'·'34만 원' → 정수 원
  age     — 나이 기준('만 65세 이상'의 65)
  phone   — 문의 번호(129·1355·1577-1000 같은 대표번호)
비교 대상은 '같은 제도'(이름을 정규화해 같은 것)뿐 — 다른 제도끼리 번호가 다른 것은 상충이 아니다.
"""
from __future__ import annotations

import datetime as dt
import json
import re

_AMOUNT = re.compile(r"(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(만)?\s*(?:(\d+)\s*천)?\s*(?:(\d+)\s*백)?\s*원")
_AGE = re.compile(r"(?:만\s*)?(\d{2})\s*세")
_PHONE = re.compile(r"(?<![\d-])(1\d{2,3}(?:-\d{4})?|\d{2,4}-\d{3,4}-\d{4})(?![\d-])")
LOG: list[dict] = []                     # 최근 상충(메모리) — 파일 로그는 log_path()


def name_key(name: str) -> str:
    """'기초연금(65세 이상)' · '기초 연금' → '기초연금'."""
    return re.sub(r"\(.*?\)|\s|·", "", name or "")


def _won(m: re.Match) -> int:
    num = float(m.group(1).replace(",", ""))
    if m.group(2):
        num = num * 10000 + int(m.group(3) or 0) * 1000 + int(m.group(4) or 0) * 100
    return int(round(num))


def facts(text: str) -> dict[str, set]:
    t = text or ""
    return {"amount": {_won(m) for m in _AMOUNT.finditer(t) if _won(m) >= 1000},
            "age": {int(a) for a in _AGE.findall(t) if 40 <= int(a) <= 100},
            "phone": set(_PHONE.findall(t))}


LABEL = {"amount": "금액이", "age": "나이 기준이", "phone": "문의 번호가"}


def compare(docs: list[dict]) -> list[dict]:
    """docs = [{name, text, source, date}] 중 이름이 같은 것끼리 사실을 비교.
    한쪽에만 있는 사실은 상충이 아니다(말하지 않은 것) — 둘 다 그 종류를 말했는데 값 묶음이 다를 때만 상충."""
    out = []
    groups: dict[str, list[dict]] = {}
    for d in docs:
        groups.setdefault(name_key(d["name"]), []).append(d)
    for key, ds in groups.items():
        if len(ds) < 2:
            continue
        fs = [facts(d["text"]) for d in ds]
        for kind in ("amount", "age", "phone"):
            said = [(d, f[kind]) for d, f in zip(ds, fs) if f[kind]]
            # 상충 = 두 자료가 같은 종류를 말했는데 겹치는 값이 하나도 없을 때(한 자료가 지급액·소득 기준처럼 여러 금액을 말해도
            # 하나라도 같으면 같은 사실을 말한 것으로 본다 — 다른 뜻의 숫자끼리 상충이라고 하지 않기)
            for i in range(len(said)):
                for j in range(i + 1, len(said)):
                    (da, va), (db, vb) = said[i], said[j]
                    if va & vb:
                        continue
                    a1, b1 = _closest(va, vb, kind)
                    out.append({"name": ds[0]["name"], "kind": kind, "label": LABEL[kind],
                                "values": [{"value": [a1], "source": da["source"], "date": da.get("date", "")},
                                           {"value": [b1], "source": db["source"], "date": db.get("date", "")}],
                                "all": [sorted(va, key=str), sorted(vb, key=str)]})
    return out


def _closest(va: set, vb: set, kind: str):
    """보여 줄 짝: 서로 가장 가까운 값(금액·나이는 크기, 번호는 그대로 첫 값)."""
    if kind == "phone":
        return sorted(va)[0], sorted(vb)[0]
    import math
    return min(((a, b) for a in va for b in vb), key=lambda p: abs(math.log(max(p[0], 1)) - math.log(max(p[1], 1))))


def fmt_value(kind: str, vals: list) -> str:
    if kind == "amount":
        return "·".join(f"{v:,}원" for v in vals)
    if kind == "age":
        return "·".join(f"{v}세" for v in vals)
    return "·".join(vals)


def sentence(c: dict) -> str:
    """양쪽 값 + 출처 + 날짜를 한 문장으로(하나를 고르지 않는다)."""
    def short(s: str) -> str:
        s = re.split(r"\s·\s|\(", s or "")[0].strip()
        return s[:30]
    parts = [f"{fmt_value(c['kind'], v['value'])}({short(v['source'])}{', ' + v['date'] if v['date'] else ''})" for v in c["values"]]
    return f"'{c['name']}' {c['label']} 자료마다 달라요: " + " / ".join(parts) + ". 정확한 값은 보건복지상담 129에 확인하세요."


def log_path():
    from app import collect_welfare
    return collect_welfare.data_dir() / "logs" / "conflicts.jsonl"


def record(conflicts: list[dict], where: str) -> None:
    """conflict 로그: 메모리 최근 200개 + <data>/logs/conflicts.jsonl 에 한 줄씩(실패해도 답은 계속)."""
    if not conflicts:
        return
    now = dt.datetime.now().isoformat(timespec="seconds")
    rows = [dict(c, where=where, at=now) for c in conflicts]
    LOG.extend(rows); del LOG[:-200]
    try:
        p = log_path(); p.parent.mkdir(parents=True, exist_ok=True)
        with p.open("a", encoding="utf-8") as f:
            for r in rows:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    except OSError:
        pass


# ---------- 연결: 정리해 둔 카드(공식 출처로 사람이 확인) ↔ 자동 수집한 복지 목록(공공데이터포털 골드)
def curated_docs() -> list[dict]:
    """data/public_info.json 의 혜택 카드를 비교용 문서로."""
    import pathlib
    p = pathlib.Path(__file__).resolve().parent.parent / "data" / "public_info.json"
    P = json.loads(p.read_text(encoding="utf-8"))
    out = []
    for it in P["items"]:
        text = " ".join([it.get("summary", ""), it.get("who", "")] + list(it.get("how", [])) + [f"{n} {ph}" for n, ph in it.get("phones", [])])
        out.append({"name": it["title"], "text": text, "source": it.get("source", "data/public_info.json"), "date": P.get("version", "")})
    return out


def gold_docs(gold: dict | None) -> list[dict]:
    if not gold:
        return []
    return [{"name": i["name"], "text": " ".join([i.get("summary", ""), i.get("contact", "")]),
             "source": gold.get("source", "공공데이터포털"), "date": (gold.get("fetched_at") or "")[:10]} for i in gold.get("items", [])]


def against_gold(title: str, text: str, source: str, date: str, gold: dict | None = None) -> list[dict]:
    """AI 비서가 고른 카드 하나를 최신 골드의 같은 이름 항목과 비교."""
    if gold is None:
        from app import collect_welfare
        gold = collect_welfare.read_gold()
    same = [d for d in gold_docs(gold) if name_key(d["name"]) == name_key(title)]
    if not same:
        return []
    return compare([{"name": title, "text": text, "source": source, "date": date}] + same)
