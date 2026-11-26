"""NL2SQL 질의 카탈로그 RAG(AC-NC, 교수님 화이트보드 설계): 문서 = 제목·의도·설명·쿼리·키워드·파라미터,
BM25(단어)+BM25(글자 조각) RRF 로 가까운 3개를 few-shot 예시로, LLM 이 없으면 1등 쿼리에 파라미터만 채운다."""
import pytest

from app import nl2sql


def test_catalog_shape():
    items = nl2sql.catalog()["items"]
    assert len(items) >= 10
    for i in items:
        assert {"id", "title", "intent", "desc", "keywords", "params", "sql"} <= set(i)
        nl2sql.validate(i["sql"].replace(":alias", "'x'").replace(":n", "3"))   # 모든 카탈로그 쿼리가 안전 검사를 통과


def test_retrieve_finds_intent_with_different_words():
    assert nl2sql.retrieve("누가 제일 열심히 연습했어?", 1)[0][0]["id"] == "Q10"
    assert nl2sql.retrieve("어려운 단계일수록 통과를 못 하나요", 1)[0][0]["id"] == "Q09"
    assert nl2sql.retrieve("오늘 날씨 어때", 3) == []          # 겹치는 말이 없으면 예시를 주지 않음


def test_catalog_only_question_works_without_llm():
    sql, how = nl2sql.to_sql("난이도별 통과율 알려줘")
    assert how == "catalog:Q09" and "GROUP BY difficulty" in sql
    r = nl2sql.ask("난이도별 통과율 알려줘")
    assert r["via"] == "catalog:Q09" and r["examples"][0] == "Q09"


def test_param_fill_and_no_guessing():
    sql, how = nl2sql.to_sql("영희님 마지막 5번 결과", "linked")
    assert "user_alias='영희'" in sql and "LIMIT 5" in sql           # 규칙 또는 카탈로그 어느 쪽이든 이름·개수 채움
    q02 = next(i for i in nl2sql.catalog()["items"] if i["id"] == "Q02")
    assert nl2sql._fill(q02, "수법별로 몇 번씩 연습했나") is None      # 누구인지 없으면 이름을 추측해 채우지 않음
    assert "user_alias='철수'" in nl2sql._fill(q02, "철수님 수법별 횟수")


def test_fewshot_uses_top3_catalog_examples():
    text, ids = nl2sql.fewshot_text("가장 많이 속은 수법이 뭐야")
    assert ids[0] == "Q03" and len(ids) == 3 and ":alias" not in text and ":n" not in text


def _rate(path):
    import json
    rows = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
    top = [[i["id"] for i, _ in nl2sql.retrieve(r["q"], 3)] for r in rows]
    t1 = sum(bool(t) and t[0] == r["expect"] for t, r in zip(top, rows)) / len(rows)
    t3 = sum(r["expect"] in t for t, r in zip(top, rows)) / len(rows)
    return t1, t3


def test_heldout_retrieval_not_leaked():
    """보류 질문 10개(evals/nl2sql_catalog_heldout.jsonl)는 키워드를 고칠 때 보지 않았다 — 고칠 때는 dev 10개만 봤음.
    측정 1회 결과: top-1 80%, top-3 100%. 이 아래로 떨어지면 카탈로그가 나빠진 것."""
    t1, t3 = _rate("evals/nl2sql_catalog_heldout.jsonl")
    assert t3 == 1.0 and t1 >= 0.8


def test_access_failure_is_not_unsafe_sql(monkeypatch):
    import sqlite3
    from app import db

    def boom():
        raise sqlite3.OperationalError("unable to open database file")
    monkeypatch.setattr(db, "ro", boom)
    r = nl2sql.ask("난이도별 통과율 알려줘")
    assert r["status"] == "access_failure" and r["retryable"] is True and r["rows"] == []
