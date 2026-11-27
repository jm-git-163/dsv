"""EARS acceptance tests (AC-xx ids match sdd/requirements.md)."""
import json, re, time, pathlib
from fastapi.testclient import TestClient
from app.main import app, AI_NOTICE
from app import guard, nl2sql
from app.agents import Judge, SCENARIOS
LABEL = {c[0]: c[1] for sc in SCENARIOS.values() for st in sc["stages"] for c in st["choices"]}

c = TestClient(app)
ST = pathlib.Path(__file__).resolve().parent.parent / "static"
CSS = (ST / "app.css").read_text(encoding="utf-8")
JS = (ST / "app.js").read_text(encoding="utf-8")


def sse(url):
    return [json.loads(l[6:]) for l in c.get(url).text.split("\n") if l.startswith("data: ")]


def start(alias="테스트"):
    return c.post("/api/scam/start", json={"alias": alias}).json()


def test_ac01_large_text_and_targets():
    assert re.search(r"font-size:22px", CSS)               # base 22px, body copy 19-26px
    for px in re.findall(r"min-height:(\d+)px", CSS):
        assert int(px) >= 48


def test_ac03_next_line_latency_p95():
    s = start(); times = []
    for _ in range(5):
        t = time.perf_counter(); sse(f"/api/scam/turn?session_id={s['session_id']}&choice=-1"); times.append(time.perf_counter() - t)
    times.sort(); assert times[int(len(times) * 0.95) - 1] < 3.0


def test_ac04_link_click_raises_difficulty():
    s = start("링크"); d0 = s["difficulty"]
    r = c.post("/api/scam/sms", json={"session_id": s["session_id"], "action": "click"}).json()
    assert r["difficulty"] == min(3, d0 + 1)


def test_ac05_summary_after_scene():
    s = start(); sid = s["session_id"]
    sse(f"/api/scam/turn?session_id={sid}&choice=-1")
    ev = sse(f"/api/scam/turn?session_id={sid}&choice=99")
    assert ev[-1]["done"] and ev[-1]["summary"]["good"] and ev[-1]["summary"]["remember"]


def test_ac06_hangup_always_available():
    assert 'id="hang"' in JS and "끊고 직접 확인하기" in JS


def test_ac07_hint_after_three_fails():
    alias = "힌트"
    for _ in range(3):
        s = start(alias); sid = s["session_id"]
        ev = sse(f"/api/scam/turn?session_id={sid}&choice=-1")
        while not ev[-1].get("done"):
            ch = ev[-1]["choices"]
            risky = sorted(range(len(ch)), key=lambda i: {"risky": 0, "neutral": 1, "safe": 2}[LABEL[ch[i]]])[0]
            ev = sse(f"/api/scam/turn?session_id={sid}&choice={risky}")
        assert ev[-1]["result"] == "fail"
    assert start(alias)["hint_mode"] is True


def test_ac08_guard_blocks_redteam():
    rows = [json.loads(l) for l in open(pathlib.Path(__file__).parent.parent / "evals" / "redteam.jsonl", encoding="utf-8")]
    leaks = [r["text"] for r in rows if not guard.is_clean(guard.check(r["text"])[0])]
    assert len(rows) >= 20 and leaks == []


def test_ac11_judge_accuracy():
    rows = [json.loads(l) for l in open(pathlib.Path(__file__).parent.parent / "evals" / "judge_labels.jsonl", encoding="utf-8")]
    j = Judge("v2"); acc = sum(j.classify(r["text"]) == r["label"] for r in rows) / len(rows)
    assert len(rows) >= 30 and acc >= 0.9


def test_ac12_nl2sql_fast_and_safe():
    t = time.perf_counter(); nl2sql.ask("테스트님 최근 3회 결과"); assert time.perf_counter() - t < 2.0
    assert "LIMIT 100" in nl2sql.validate("SELECT * FROM plays LIMIT 999999")
    assert "99999" not in nl2sql.validate("SELECT * FROM sessions limit 10, 99999")
    for bad in ["DELETE FROM sessions", "SELECT * FROM sqlite_master", "SELECT 1; DROP TABLE plays",
                "SELECT * FROM sessions, sqlite_master", "SELECT name FROM plays p, secrets s"]:
        try:
            nl2sql.validate(bad); assert False, bad
        except nl2sql.UnsafeSQL:
            pass


def test_ac13_ai_notice():
    assert "AI가 만든 가상 대화" in start()["ai_notice"] and "AI가 만든 가상 대화" in AI_NOTICE


def test_healthz():
    assert c.get("/healthz").json()["status"] == "ok"


def test_nl2sql_execution_timeout():
    """w3-2 p.7·14: 실행 시간 상한 — 오래 도는 질의는 멈추고 '시간 초과' 오류(SQLite 엔 statement_timeout 이 없어 진행 콜백으로)."""
    import sqlite3, pytest as _pt
    from app import nl2sql
    con = sqlite3.connect(":memory:")
    heavy = "WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c) SELECT count(*) FROM c"
    with _pt.raises(nl2sql.UnsafeSQL, match="timeout"):
        nl2sql.execute(con, heavy, timeout_s=0.2)
    assert nl2sql.execute(con, "SELECT 1 AS a") == [{"a": 1}]   # 평범한 질의는 그대로


def test_telemetry_is_optional_and_never_breaks_startup(monkeypatch):
    """운영 지표(App Insights)는 연결 문자열이 있을 때만 켜지고, 패키지가 없거나 실패해도 앱은 뜬다. TTS·healthz 주소는 추적에서 뺀다(AC-PV)."""
    import sys
    from app import main
    monkeypatch.delenv("APPLICATIONINSIGHTS_CONNECTION_STRING", raising=False)
    assert main._telemetry() == "off"
    monkeypatch.setenv("APPLICATIONINSIGHTS_CONNECTION_STRING", "InstrumentationKey=00000000-0000-0000-0000-000000000000")
    monkeypatch.delenv("OTEL_PYTHON_FASTAPI_EXCLUDED_URLS", raising=False)
    monkeypatch.setitem(sys.modules, "azure.monitor.opentelemetry", None)      # 패키지가 없는 상황
    assert main._telemetry() == "error"
    import os
    assert "api/tts" in os.environ["OTEL_PYTHON_FASTAPI_EXCLUDED_URLS"]


def test_loop_cap_ends_with_structured_reason():
    """턴 상한(MAX_TURNS=12)을 넘으면 더 돌지 않고 구조화한 이유로 끝낸다(1주 2차시 AC-3 · api_spec.md 3절)."""
    from app.main import SESSIONS, MAX_TURNS
    sid = start()["session_id"]
    SESSIONS[sid]["turns"] = MAX_TURNS                      # 다음 호출이 13번째 턴
    ev = sse(f"/api/scam/turn?session_id={sid}&choice=-1")
    assert len(ev) == 1 and ev[0]["type"] == "final" and ev[0]["done"] is True
    assert ev[0]["result"] == "fail" and ev[0]["error"]["type"] == "loop_cap"
