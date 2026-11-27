"""NL2SQL 자기교정 루프(대조표 #72·#106, 2주 2차시 p.11 D4.4 · 3주 2차시 p.11·12).
재요청에는 원래 질문 + 실패한 SQL + 구체적 오류를 붙이고, 상한 3회, 같은 오류 반복이면 중단, 정보가 없으면 재시도하지 않는다."""
import json

from app import nl2sql

GOOD = "SELECT result FROM sessions WHERE result IS NOT NULL LIMIT 3"


def scripted(*answers):
    calls = []

    def chat(system, user, fallback, max_tokens=200):
        calls.append(user)
        a = answers[min(len(calls) - 1, len(answers) - 1)]
        return (a if isinstance(a, str) else json.dumps(a, ensure_ascii=False)), "sim"
    return chat, calls


def js(sql, **kw):
    return dict({"sql": sql, "tables": ["sessions"], "assumptions": [], "clarification_needed": None}, **kw)


def test_wrong_column_is_fixed_with_error_attached():
    chat, calls = scripted(js("SELECT outcome FROM sessions LIMIT 3"), js(GOOD))
    g = nl2sql.generate("결과 3개", chat=chat, shots="")
    assert g["status"] == "ok" and g["attempts"] == 2 and g["sql"] == GOOD
    assert g["tables"] == ["sessions"] and "assumptions" in g                 # 생성 스키마 4필드(#106)
    retry = calls[1]
    assert "원래 질문: 결과 3개" in retry and "SELECT outcome" in retry and "COLUMN_NOT_FOUND" in retry   # 원문 + 실패 출력 + 구체 오류


def test_no_retry_when_information_is_missing():
    chat, calls = scripted(js(None, clarification_needed="누구의 기록인지 알려 주세요"))
    g = nl2sql.generate("최근 결과", chat=chat, shots="")
    assert g["status"] == "clarification_needed" and len(calls) == 1 and g["log"][0]["valid_retry"] is False


def test_same_error_twice_stops_before_cap():
    chat, calls = scripted(js("SELECT x FROM session"), js("SELECT x FROM session"), js(GOOD))
    g = nl2sql.generate("아무 질문", chat=chat, shots="")
    assert g["status"] == "failed" and len(calls) == 2 and "반복" in g["log"][-1]["detected_pattern"]


def test_cap_is_three_attempts():
    chat, calls = scripted(js("DELETE FROM sessions"), js("SELECT outcome FROM sessions LIMIT 1"), "형식 없는 대답", js(GOOD))
    g = nl2sql.generate("아무 질문", chat=chat, shots="")
    assert g["status"] == "failed" and len(calls) == nl2sql.MAX_TRIES == 3
    assert [x["error_code"] for x in g["log"]] == ["UNSAFE_SQL", "COLUMN_NOT_FOUND", "FORMAT"]


def test_ask_falls_back_to_catalog_and_clarifies(monkeypatch):
    from app import llm
    monkeypatch.setattr(llm, "mode", lambda: "claude")
    monkeypatch.setattr(llm, "chat", lambda *a, **k: ('{"sql": "SELECT nope FROM sessions", "tables": [], "assumptions": [], "clarification_needed": null}', "sim"))
    r = nl2sql.ask("난이도별 통과율 알려줘")                                   # 생성이 끝내 실패 → 카탈로그 Q09 로 대체
    assert r["status"] in ("ok", "empty") and r["via"] == "catalog:Q09"
    monkeypatch.setattr(llm, "chat", lambda *a, **k: ('{"sql": null, "tables": [], "assumptions": [], "clarification_needed": "어느 분 기록인가요?"}', "sim"))
    r = nl2sql.ask("그분 기록 다 보여 줘")
    assert r["status"] == "clarification_needed" and r["clarification"] == "어느 분 기록인가요?"
