"""복지 서비스 자동 수집(v30, 강의 2주차 DataOps: 수집 → 브론즈 → 실버 → 골드).

출처: 공공데이터포털 '한국사회보장정보원_중앙부처복지서비스' 목록조회 API(복지로 제공, 무료, 이용허락범위 제한 없음)
  GET https://apis.data.go.kr/B554287/NationalWelfareInformationsV001/NationalWelfarelistV001
  필수: serviceKey · callTp=L · pageNo · numOfRows(≤500) · srchKeyCode(001 제목) / 선택: age(나이)
  응답(XML): wantedList > totalCount · resultCode · servList*(servId · servNm · servDgst · servDtlLink · jurMnofNm · rprsCtadr · sprtCycNm · srvPvsnNm · onapPsbltYn ...)
웹페이지를 긁지 않고 공식 Open API만 쓴다(약관). 인증키는 사람이 공공데이터포털에서 발급해 환경 변수 DATA_GO_KR_API_KEY(강의 표준 이름)에 넣는다(코드·이미지에 넣지 않음).

  브론즈: <data>/raw/welfare/<YYYYMMDD>.xml   받은 그대로(같은 날 다시 받으면 덮어씀 — 멱등)
  실버  : 필수 칸 검사 · 공백 정리 · servId 중복 제거 · 상세 링크는 복지로 주소만 허용 · 이상한 줄은 dropped 로 기록
  골드  : <data>/gold/welfare.json   화면이 읽는 완성본(수집 시각·출처·건수) — 수집이 실패하면 마지막 골드를 그대로 둔다
<data> 는 DSV_DATA_DIR(없으면 DSV_DB_PATH 가 있는 폴더, 그것도 없으면 프로젝트 data/). Azure 에서는 /home/data(영구 저장소).
실행: python -m app.collect_welfare   (서버는 키가 있으면 켜질 때와 하루마다 저절로 실행 — app/main.py)
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import pathlib
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from app import envfile

envfile.load()
URL = "https://apis.data.go.kr/B554287/NationalWelfareInformationsV001/NationalWelfarelistV001"
SOURCE = "공공데이터포털 · 한국사회보장정보원 중앙부처복지서비스(복지로)"
FIELDS = ["servId", "servNm", "servDgst", "servDtlLink", "jurMnofNm", "jurOrgNm", "rprsCtadr", "sprtCycNm", "srvPvsnNm", "onapPsbltYn", "lifeArray", "intrsThemaArray"]
REQUIRED = ["servId", "servNm", "servDgst", "servDtlLink"]
LINK_OK = re.compile(r"^https?://(www\.)?bokjiro\.go\.kr/")
AGE = int(os.getenv("WELFARE_AGE", "65"))
EVERY_S = 24 * 3600


def data_dir() -> pathlib.Path:
    if os.getenv("DSV_DATA_DIR"):
        return pathlib.Path(os.environ["DSV_DATA_DIR"])
    if os.getenv("DSV_DB_PATH"):
        return pathlib.Path(os.environ["DSV_DB_PATH"]).parent
    return pathlib.Path(__file__).resolve().parent.parent / "data"


def key() -> str:
    """강의 실습 환경 변수 이름(DATA_GO_KR_API_KEY)이 기본. 예전 이름(DATA_GO_KR_KEY)도 받는다."""
    return (os.getenv("DATA_GO_KR_API_KEY") or os.getenv("DATA_GO_KR_KEY") or "").strip()


class CollectError(RuntimeError):
    pass


# ---------- 수집(브론즈)
def fetch(service_key: str, age: int = AGE, rows: int = 500, timeout: float = 20.0) -> bytes:
    q = urllib.parse.urlencode({"serviceKey": service_key, "callTp": "L", "pageNo": 1, "numOfRows": rows, "srchKeyCode": "001", "age": age})
    req = urllib.request.Request(f"{URL}?{q}", headers={"Accept": "application/xml", "User-Agent": "dsv-collector/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise CollectError(f"fetch failed: {type(e).__name__}") from None   # 키가 섞일 수 있는 URL 은 남기지 않음


def save_bronze(raw: bytes, day: str | None = None) -> pathlib.Path:
    d = data_dir() / "raw" / "welfare"; d.mkdir(parents=True, exist_ok=True)
    f = d / f"{day or dt.date.today().strftime('%Y%m%d')}.xml"
    f.write_bytes(raw)
    return f


# ---------- 해석
def parse(raw: bytes) -> tuple[list[dict], int]:
    """XML → (servList 목록, totalCount). 오류 응답(인증키 오류 등)은 CollectError."""
    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        raise CollectError("not xml") from None
    # 공공데이터포털 공통 오류 형식(OpenAPI_ServiceResponse > cmmMsgHeader)
    err = root.find(".//cmmMsgHeader")
    if err is not None:
        raise CollectError(f"portal error {err.findtext('returnReasonCode', '')}: {err.findtext('returnAuthMsg', '')}")
    code = (root.findtext(".//resultCode") or "").strip()
    if code not in ("0", "00", ""):
        raise CollectError(f"api error {code}: {root.findtext('.//resultMessage', '')}")
    items = [{f: (s.findtext(f) or "").strip() for f in FIELDS} for s in root.iter("servList")]
    total = int((root.findtext(".//totalCount") or "0").strip() or 0)
    return items, total


# ---------- 정리(실버)
def silver(items: list[dict]) -> tuple[list[dict], list[dict]]:
    seen, keep, dropped = set(), [], []
    for it in items:
        it = {k: re.sub(r"\s+", " ", v).strip() for k, v in it.items()}
        miss = [f for f in REQUIRED if not it.get(f)]
        if miss:
            dropped.append({"servId": it.get("servId", ""), "reason": "missing " + ",".join(miss)}); continue
        if not LINK_OK.match(it["servDtlLink"]):
            dropped.append({"servId": it["servId"], "reason": "link not bokjiro"}); continue
        if it["servId"] in seen:
            dropped.append({"servId": it["servId"], "reason": "duplicate"}); continue
        seen.add(it["servId"]); keep.append(it)
    return keep, dropped


# ---------- 완성본(골드)
def gold_path() -> pathlib.Path:
    return data_dir() / "gold" / "welfare.json"


def write_gold(items: list[dict], dropped: list[dict], total: int, raw: bytes) -> dict:
    g = {"source": SOURCE, "age": AGE, "fetched_at": dt.datetime.now().isoformat(timespec="seconds"),
         "raw_sha256": hashlib.sha256(raw).hexdigest()[:16], "total_reported": total, "count": len(items), "dropped": dropped,
         "items": [{"id": i["servId"], "name": i["servNm"], "summary": i["servDgst"], "link": i["servDtlLink"], "ministry": i["jurMnofNm"],
                    "contact": i["rprsCtadr"], "cycle": i["sprtCycNm"], "kind": i["srvPvsnNm"], "online": i["onapPsbltYn"] == "Y"} for i in items]}
    from app import conflict                     # 상충 정보(#80): 정리해 둔 혜택 카드와 같은 제도의 숫자가 다르면 골드에 적고 로그
    g["conflicts"] = conflict.compare(conflict.curated_docs() + conflict.gold_docs(g))
    conflict.record(g["conflicts"], "collect")
    p = gold_path(); p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp"); tmp.write_text(json.dumps(g, ensure_ascii=False, indent=1), encoding="utf-8"); tmp.replace(p)   # 반쯤 쓴 파일을 화면이 읽지 않게
    return g


def read_gold() -> dict | None:
    try:
        return json.loads(gold_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


STATUS: dict = {"last_run": None, "ok": None, "error": None, "count": None}

# ---------- 회복력(3주 1차시 p.9·18-19, 생애주기 보강 s13): 지수 백오프 3회 → 서킷(연속 3회 실패 · 60초 · half-open 1회)
RETRIES, BACKOFF_S = 3, 1.0
CIRCUIT = {"fails": 0, "open_until": 0.0, "threshold": 3, "cooldown_s": 60.0}


def fetch_with_retry(fetcher, k: str, retries: int = RETRIES, base: float = BACKOFF_S, sleep=time.sleep) -> bytes:
    """네트워크 실패(CollectError)만 1·2·4초 간격으로 다시 시도한다. 인증키 오류 같은 '응답이 온' 실패는 다시 해도 같으니 재시도하지 않는다."""
    for i in range(retries):
        try:
            return fetcher(k)
        except CollectError:
            if i == retries - 1:
                raise
            sleep(base * (2 ** i))
    raise CollectError("unreachable")


def circuit_state(now: float | None = None) -> str:
    now = time.monotonic() if now is None else now
    if CIRCUIT["open_until"] and now < CIRCUIT["open_until"]:
        return "open"
    return "half_open" if CIRCUIT["open_until"] else "closed"


def run(service_key: str | None = None, fetcher=fetch, sleep=time.sleep) -> dict:
    """한 번 수집. 성공하면 새 골드, 실패하면 예전 골드를 그대로 두고 구조화한 이유(error)만 기록."""
    k = service_key if service_key is not None else key()
    STATUS.update(last_run=dt.datetime.now().isoformat(timespec="seconds"))
    if not k:
        STATUS.update(ok=False, error="no_key"); return STATUS
    if circuit_state() == "open":                     # 막혀 있으면 부르지 않고 마지막 골드 그대로
        STATUS.update(ok=False, error="circuit_open"); return STATUS
    try:
        raw = fetch_with_retry(fetcher, k, sleep=sleep)
        save_bronze(raw)
        items, total = parse(raw)
        keep, dropped = silver(items)
        if not keep:
            raise CollectError("0 valid items")       # 빈 결과로 멀쩡한 골드를 덮지 않는다
        g = write_gold(keep, dropped, total, raw)
        STATUS.update(ok=True, error=None, count=g["count"])
        CIRCUIT.update(fails=0, open_until=0.0)        # 성공 → 닫힘(half-open 시험 성공 포함)
    except CollectError as e:
        STATUS.update(ok=False, error=str(e))
        CIRCUIT["fails"] += 1
        if CIRCUIT["fails"] >= CIRCUIT["threshold"] or circuit_state() == "half_open":
            CIRCUIT["open_until"] = time.monotonic() + CIRCUIT["cooldown_s"]   # half-open 시험이 실패하면 다시 열림
    return STATUS


def stale(max_age_s: float = EVERY_S) -> bool:
    g = read_gold()
    if not g:
        return True
    try:
        return (dt.datetime.now() - dt.datetime.fromisoformat(g["fetched_at"])).total_seconds() > max_age_s
    except (KeyError, ValueError):
        return True


def start_scheduler() -> bool:
    """키가 있을 때만: 골드가 하루보다 오래됐으면 바로 한 번, 그 뒤로 하루마다(서버 안 백그라운드 스레드)."""
    if not key() or os.getenv("DSV_LLM") == "mock" and os.getenv("WELFARE_IN_TESTS") != "1":
        return False                                    # 테스트·점검 실행기에서는 진짜 호출 금지

    def loop():
        while True:
            if stale():
                run()
            time.sleep(3600)                            # 한 시간마다 '오래됐나'만 확인

    threading.Thread(target=loop, name="welfare-collector", daemon=True).start()
    return True


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False))
