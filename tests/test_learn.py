"""배움 교실·건강 알림 데이터 계약 (AC-L1~L4, AC-W1~W3)."""
import datetime as dt, json, pathlib, re
from fastapi.testclient import TestClient
from app import learn
from app.main import app

D = learn.LESSONS
H = learn.HEALTH

def test_acl1_every_lesson_has_source_date_steps():
    for k, L in D["lessons"].items():
        assert L["source"] and re.match(r"\d{4}-\d{2}-\d{2}", L["date"]), k
        assert L["steps"] and all(s["t"] for s in L["steps"]), k

def test_acl2_quiz_answers_valid_and_explained():
    for k, L in D["lessons"].items():
        for q in L["quiz"]:
            assert 0 <= q["a"] < len(q["o"]) and len(q["o"]) >= 2 and q["why"], k

def test_acl3_courses_reference_existing_lessons_once():
    seen = [l for c in D["courses"] for l in c["lessons"]]
    assert len(seen) == len(set(seen)) == len(D["lessons"])

def test_acl4_fake_messages_have_no_real_contacts():
    for m in D["smish"]:
        assert m["why"]
        assert not re.search(r"01[016789]-?\d{3,4}-?\d{4}", m["text"])       # 실제 휴대폰 번호 형식 금지
        assert not re.search(r"https?://(?![^ ]*○○)", m["text"])               # 주소는 ○○ 가린 가짜 형식만
    assert any(m["fake"] for m in D["smish"]) and any(not m["fake"] for m in D["smish"])

def test_acl5_practice_links_are_known():
    ok = {"kiosk", "taxi", "sos", "ask", "smish", "scam", "bank", "hospital", "guard"}
    for L in D["lessons"].values():
        if L["practice"]:
            assert L["practice"].split(":")[0] in ok

def test_acw1_solar_term_today_and_next():
    t = learn.current_term(dt.datetime(2026, 11, 24, 12, tzinfo=learn.KST))
    assert t["name"] == "소설" and t["next"]["name"] == "대설"
    t2 = learn.current_term(dt.datetime(2027, 2, 4, 11, tzinfo=learn.KST))
    assert t2["name"] == "입춘"

def test_acw2_vaccine_window_and_season():
    r = learn.today(dt.datetime(2026, 11, 24, 9, tzinfo=learn.KST))
    assert r["season"] == "winter" and any("독감" in v["name"] for v in r["vaccines"])
    r2 = learn.today(dt.datetime(2027, 5, 15, 9, tzinfo=learn.KST))
    assert not any("독감" in v["name"] for v in r2["vaccines"]) and any("코로나" in v["name"] for v in r2["vaccines"])

def test_acw3_weather_rules_match_official_thresholds():
    w = H["weather"]
    assert [x[0] for x in w["heat"]] == [38, 35, 33]
    assert w["cold"][0][0] == -12 and [x[0] for x in w["pm10"]] == [151, 81] and [x[0] for x in w["pm25"]] == [76, 36]

def test_endpoints():
    c = TestClient(app)
    assert len(c.get("/api/learn").json()["lessons"]) == len(D["lessons"])
    assert "term" in c.get("/api/health/today").json()

def test_public_info_contract():
    P = learn.PUBLIC
    cats = {c[0] for c in P["cats"]}
    for it in P["items"]:
        assert it["cat"] in cats and it["source"] and it["checked"] and it["how"], it["id"]
        for _, num in it["phones"]:
            assert re.fullmatch(r"\d{3,4}(-\d{3,4})?", num), num
        for _, url in it["links"]:
            assert url.startswith("https://"), url
    c = TestClient(app); assert len(c.get("/api/public").json()["items"]) == len(P["items"])
