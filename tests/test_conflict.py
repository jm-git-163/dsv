"""상충 정보(대조표 #80, 2주 3차시 p.12 D5.6): 값이 다르면 하나를 고르지 않고 양쪽 값 + 출처·날짜, conflict 로그.
강의 지시대로 상충 문서를 일부러 넣어 시험한다(가짜 공공데이터포털 응답)."""
import asyncio
import json

import pytest

from app import collect_welfare as cw, conflict, helper


@pytest.fixture(autouse=True)
def _tmp(tmp_path, monkeypatch):
    monkeypatch.setenv("DSV_DATA_DIR", str(tmp_path))
    cw.CIRCUIT.update(fails=0, open_until=0.0)
    conflict.LOG.clear()


def test_fact_parsing():
    f = conflict.facts("2026년 최대 월 349,700원(단독). 만 65세 이상. 문의 국민연금공단 1355, 보건복지상담 129")
    assert f["amount"] == {349700} and f["age"] == {65} and f["phone"] == {"1355", "129"}
    assert conflict.facts("월 34만 원")["amount"] == {340000}
    assert conflict.facts("월 34만 9천7백 원")["amount"] == {349700}


def test_same_values_or_different_programs_are_not_conflicts():
    a = {"name": "기초연금", "text": "최대 월 349,700원", "source": "A", "date": "2026-11-24"}
    b = {"name": "기초 연금(65세)", "text": "월 349,700원까지", "source": "B", "date": "2026-12-01"}
    c = {"name": "에너지바우처", "text": "1인 295,200원", "source": "C", "date": "2026-11-24"}
    assert conflict.compare([a, b, c]) == []
    assert conflict.compare([a, {"name": "기초연금", "text": "신청은 주민센터", "source": "D", "date": ""}]) == []   # 한쪽만 말하면 상충 아님


GOLD_XML = """<wantedList><totalCount>1</totalCount><resultCode>0</resultCode>
<servList><servId>WLF00000999</servId><servNm>기초연금</servNm><servDgst>만 65세 이상 어르신께 월 최대 340,000원을 드려요</servDgst>
<servDtlLink>https://www.bokjiro.go.kr/x?id=999</servDtlLink><rprsCtadr>국민연금공단 1355</rprsCtadr></servList></wantedList>"""


def test_collect_records_conflict_with_both_values_and_sources(tmp_path):
    st = cw.run("k", fetcher=lambda k: GOLD_XML.encode())
    assert st["ok"] is True
    g = cw.read_gold()
    amt = [c for c in g["conflicts"] if c["kind"] == "amount"]
    assert amt and {tuple(v["value"]) for v in amt[0]["values"]} == {(349700,), (340000,)}
    assert all(v["source"] and v["date"] for v in amt[0]["values"])              # 출처·날짜를 함께
    log = (tmp_path / "logs" / "conflicts.jsonl").read_text(encoding="utf-8").splitlines()
    assert any(json.loads(l)["where"] == "collect" for l in log)


def test_assistant_shows_both_values_not_one():
    cw.run("k", fetcher=lambda k: GOLD_XML.encode())
    helper.SESS.pop("cf", None)
    async def go():
        return [e async for e in helper.run("cf", "기초연금 얼마 받아요?")]
    fin = [e for e in asyncio.run(go()) if e["type"] == "final"][0]["text"]
    assert "자료마다 달라요" in fin and "349,700원" in fin and "340,000원" in fin and "129" in fin
    assert any(c["where"] == "answer" for c in conflict.LOG)


def test_decimal_amount_and_different_meaning_amounts():
    assert 3952000 in conflict.facts("부부 395.2만 원 이하")["amount"]
    card = {"name": "기초연금", "text": "최대 월 349,700원. 소득인정액 단독 247만 원 이하", "source": "카드", "date": "2026-11-24"}
    api = {"name": "기초연금", "text": "월 최대 349,700원을 드려요", "source": "API", "date": "2026-12-01"}
    assert conflict.compare([card, api]) == []          # 지급액이 같으면 소득 기준 금액이 한쪽에만 있어도 상충 아님
