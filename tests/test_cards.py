import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "evals"))
from app.cards import CardIndex
from app import learn
import datetime as dt

IX = CardIndex()

def test_index_has_all_sources():
    kinds = {c["kind"] for c in IX.cards}
    assert kinds == {"guide", "lesson", "benefit"} and len(IX.cards) >= 70

def test_hybrid_vector_eval():
    from cards_eval import run
    r = run()
    assert r["hybrid_plus_vector"]["hit@3"] >= 0.9
    assert r["hybrid_plus_vector"]["hit@1"] >= r["before_bm25"]["hit@1"]

def test_off_topic_gets_no_buttons():
    assert IX.related("오늘 저녁 뭐 먹지", "2026-11-24") == []

def test_a2ui_parts_are_whitelisted_and_phones_official():
    for q in ["기초연금 얼마 받아요", "난방비 지원", "키오스크 주문 어려워", "이상한 문자 링크"]:
        for u in IX.related(q, "2026-11-24"):
            assert u["type"] in {"lesson", "benefit"}
            for _, n in u.get("phones", []):
                assert all(ch.isdigit() or ch == "-" for ch in n)

def test_stale_public_info_flagged_after_expiry():
    kst = dt.timezone(dt.timedelta(hours=9))
    now = learn.public_now(dt.datetime(2026, 11, 24, tzinfo=kst))
    later = learn.public_now(dt.datetime(2027, 1, 5, tzinfo=kst))
    p = {i["id"]: i for i in now["items"]}; q = {i["id"]: i for i in later["items"]}
    assert not p["pension"]["stale"] and q["pension"]["stale"]          # 2026년 금액은 해가 바뀌면 경고
    assert not p["energy"]["closed"] and q["energy"]["closed"]          # 신청 마감 표시
    assert not q["energy"]["stale"]                                      # 사용 기간(2027.5.31)은 아직 유효
