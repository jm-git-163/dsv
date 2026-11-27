"""복지 서비스 자동 수집(AC-DC1~DC4): 브론즈 저장 · 실버 검사 · 골드 갱신 · 실패해도 예전 골드 유지 · API.
진짜 공공데이터포털은 부르지 않는다(가짜 응답). 응답 모양은 공식 SWAGGER(NationalWelfarelistV001_response)를 따랐다."""
import json

import pytest

from app import collect_welfare as cw

OK_XML = """<?xml version="1.0" encoding="UTF-8"?>
<wantedList><totalCount>4</totalCount><pageNo>1</pageNo><numOfRows>500</numOfRows><resultCode>0</resultCode><resultMessage>SUCCESS</resultMessage>
<servList><servId>WLF00000001</servId><servNm>기초연금</servNm><servDgst>  만 65세 이상 어르신께
 매달 연금을 드려요 </servDgst><servDtlLink>https://www.bokjiro.go.kr/ssis-tbu/twataa/wlfareInfo/moveTWAT52011M.do?wlfareInfoId=WLF00000001</servDtlLink>
<jurMnofNm>보건복지부</jurMnofNm><rprsCtadr>국민연금공단 1355</rprsCtadr><sprtCycNm>월</sprtCycNm><srvPvsnNm>현금지급</srvPvsnNm><onapPsbltYn>Y</onapPsbltYn></servList>
<servList><servId>WLF00000002</servId><servNm>노인맞춤돌봄서비스</servNm><servDgst>안부 확인과 생활 지원</servDgst><servDtlLink>https://www.bokjiro.go.kr/x?id=2</servDtlLink><onapPsbltYn>N</onapPsbltYn></servList>
<servList><servId>WLF00000002</servId><servNm>중복</servNm><servDgst>중복</servDgst><servDtlLink>https://www.bokjiro.go.kr/x?id=2</servDtlLink></servList>
<servList><servId>WLF00000003</servId><servNm>수상한 링크</servNm><servDgst>요약</servDgst><servDtlLink>https://evil.example/x</servDtlLink></servList>
<servList><servId>WLF00000004</servId><servNm></servNm><servDgst>이름 없음</servDgst><servDtlLink>https://www.bokjiro.go.kr/x?id=4</servDtlLink></servList>
</wantedList>"""
PORTAL_ERR = """<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>"""


@pytest.fixture(autouse=True)
def _tmp_data(tmp_path, monkeypatch):
    monkeypatch.setenv("DSV_DATA_DIR", str(tmp_path))
    cw.STATUS.update(last_run=None, ok=None, error=None, count=None)


def test_parse_and_silver():
    items, total = cw.parse(OK_XML.encode())
    assert total == 4 and len(items) == 5
    keep, dropped = cw.silver(items)
    assert [k["servId"] for k in keep] == ["WLF00000001", "WLF00000002"]
    assert keep[0]["servDgst"] == "만 65세 이상 어르신께 매달 연금을 드려요"          # 공백·줄바꿈 정리
    reasons = sorted(d["reason"] for d in dropped)
    assert reasons == ["duplicate", "link not bokjiro", "missing servNm"]


def test_run_writes_bronze_and_gold(tmp_path):
    st = cw.run("k", fetcher=lambda k: OK_XML.encode())
    assert st["ok"] is True and st["count"] == 2
    assert len(list((tmp_path / "raw" / "welfare").glob("*.xml"))) == 1
    g = json.loads((tmp_path / "gold" / "welfare.json").read_text(encoding="utf-8"))
    assert g["count"] == 2 and g["items"][0]["name"] == "기초연금" and g["items"][0]["online"] is True
    assert len(g["dropped"]) == 3 and g["source"].startswith("공공데이터포털")
    # 같은 날 다시 받아도 브론즈는 한 파일(멱등)
    cw.run("k", fetcher=lambda k: OK_XML.encode())
    assert len(list((tmp_path / "raw" / "welfare").glob("*.xml"))) == 1


def test_failure_keeps_last_gold():
    cw.run("k", fetcher=lambda k: OK_XML.encode())
    before = cw.read_gold()["fetched_at"]
    def boom(k):
        raise cw.CollectError("fetch failed: URLError")
    st = cw.run("k", fetcher=boom)
    assert st["ok"] is False and "fetch failed" in st["error"] and cw.read_gold()["fetched_at"] == before
    st = cw.run("k", fetcher=lambda k: PORTAL_ERR.encode())                  # 인증키 오류 응답
    assert st["ok"] is False and "30" in st["error"] and cw.read_gold()["count"] == 2


def test_no_key_and_empty_result():
    assert cw.run("")["error"] == "no_key"
    empty = "<wantedList><totalCount>0</totalCount><resultCode>0</resultCode></wantedList>"
    assert cw.run("k", fetcher=lambda k: empty.encode())["error"] == "0 valid items"
    assert cw.read_gold() is None                                              # 빈 결과로 골드를 만들지 않음


def test_api_latest(monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    r = c.get("/api/welfare/latest").json()
    assert r["count"] == 0 and r["items"] == []
    cw.run("k", fetcher=lambda k: OK_XML.encode())
    r = c.get("/api/welfare/latest?limit=1").json()
    assert r["count"] == 2 and len(r["items"]) == 1 and r["items"][0]["link"].startswith("https://www.bokjiro.go.kr/")
    assert "serviceKey" not in json.dumps(r) and set(r["status"]) == {"last_run", "ok", "error", "count"}   # 키 값·주소는 내보내지 않음


@pytest.fixture(autouse=True)
def _reset_circuit():
    cw.CIRCUIT.update(fails=0, open_until=0.0)
    yield
    cw.CIRCUIT.update(fails=0, open_until=0.0)


def test_backoff_retries_network_errors_only():
    calls, waits = [], []
    def flaky(k):
        calls.append(1)
        if len(calls) < 3:
            raise cw.CollectError("fetch failed: URLError")
        return OK_XML.encode()
    st = cw.run("k", fetcher=flaky, sleep=waits.append)
    assert st["ok"] is True and len(calls) == 3 and waits == [1.0, 2.0]          # 지수 백오프 1·2초
    calls.clear(); waits.clear()
    st = cw.run("k", fetcher=lambda k: (calls.append(1), PORTAL_ERR.encode())[1], sleep=waits.append)
    assert st["ok"] is False and len(calls) == 1 and waits == []                   # 인증키 오류는 다시 해도 같다 → 재시도 안 함


def test_circuit_opens_after_three_failed_runs_and_half_open(monkeypatch):
    cw.run("k", fetcher=lambda k: OK_XML.encode())
    calls = []
    def down(k):
        calls.append(1); raise cw.CollectError("fetch failed: URLError")
    for _ in range(3):
        cw.run("k", fetcher=down, sleep=lambda s: None)
    assert cw.circuit_state() == "open" and len(calls) == 9                       # 3번 × 재시도 3회
    st = cw.run("k", fetcher=down, sleep=lambda s: None)
    assert st["error"] == "circuit_open" and len(calls) == 9 and cw.read_gold()["count"] == 2   # 부르지 않고 마지막 골드 유지
    cw.CIRCUIT["open_until"] = 1.0                                                  # 60초가 지났다고 치면 half-open
    assert cw.circuit_state() == "half_open"
    st = cw.run("k", fetcher=lambda k: OK_XML.encode())
    assert st["ok"] is True and cw.circuit_state() == "closed"
