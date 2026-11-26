import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, json, sys
from playwright.async_api import async_playwright
# v26: React 배움 교실(AC-LR·AC-L1·AC-L2·AC-L3) — 5과정 35강 → 과정 → 강의(단계 → 꼭 기억해요·출처·확인 날짜 → 퀴즈 → 완료),
# 기종 고르기(고르기 전 둘 다 / 고르면 그 기종만, 기존 앱과 같은 device 키), 퀴즈 정답 표시·근거, 처음만 별 1개·'배우기' 도장,
# 다 마쳐야 수료증('공식 자격증이 아님'), 직접 해 보기는 옮긴 연습이면 새 화면으로. 넘침 0·누르기 44px 이상.
LAYOUT = """(()=>({ox:document.documentElement.scrollWidth-innerWidth,
  small:[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).map(e=>e.textContent.trim().slice(0,12))}))()"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    pg = await b.new_page(viewport={"width": 360, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    async def layout(tag):
      v = await pg.evaluate(LAYOUT)
      if v["ox"] > 1 or v["small"]: fails.append(("넘침·작은 버튼", tag, v))
    async def tap(sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(500)
    await pg.goto(BASE_URL + "/new/learn"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.click("main a:has-text('배움 교실')"); await pg.wait_for_timeout(1200)
    if not pg.url.endswith("/new/classroom"): fails.append(("배움 교실 연결", pg.url))
    if "0 / 35강" not in await pg.inner_text("[data-testid=learn-total]"): fails.append(("전체 진도", await pg.inner_text("main")))
    if await pg.locator("main a[href^='/new/classroom/']").count() != 5: fails.append(("과정 5개", ""))
    await layout("교실")
    await tap("main a:has-text('스마트폰 첫걸음')")
    if await pg.locator("[data-lesson]").count() != 8: fails.append(("강의 8개", ""))
    await layout("과정")
    if "모든 강의를 마치면" not in await pg.inner_text("main"): fails.append(("수료증 안내", ""))
    await tap("[data-lesson=s_font]")
    # 1단계 → 2단계(기종마다 다름): 고르기 전엔 둘 다
    if "1 / 5" not in await pg.inner_text("main"): fails.append(("단계 진행", ""))
    await layout("단계1")
    await tap("main button:has-text('다음')")
    # v27: 휴대폰 따라 하기 화면(PhoneSim) — 기종을 안 골랐으면 갤럭시 화면, '아이폰'을 고르면 아이폰 화면(메뉴 이름이 기종대로)
    sim = "[data-testid=phone-sim]"
    g = await pg.inner_text(sim) if await pg.locator(sim).count() else ""
    if "디스플레이" not in g or "디스플레이 및 밝기" in g: fails.append(("기종 고르기 전 갤럭시 화면", g[:80]))
    await tap("main button:has-text('아이폰')")
    st = await pg.inner_text(sim) if await pg.locator(sim).count() else ""
    if "디스플레이 및 밝기" not in st: fails.append(("아이폰 화면", st[:80]))
    # 직접 눌러 보기: 틀린 곳은 안 넘어가고, 반짝이는 곳을 누르면 다음 화면 → 마지막이면 '잘하셨어요'
    await tap(sim + " [data-sim]:not([data-target])")
    if await pg.locator(sim).get_attribute("data-scene") != "0": fails.append(("틀린 곳 눌러도 넘어감", ""))
    await tap(sim + " [data-target]"); await tap(sim + " [data-target]")
    if not await pg.locator(sim + "[data-done]").count(): fails.append(("따라 하기 끝(2번 눌러 '잘하셨어요')", ""))
    if await pg.evaluate("localStorage.getItem('device')") != '"iphone"': fails.append(("기종 저장(기존 앱과 같은 키)", ""))
    await layout("단계2")
    await pg.screenshot(path=str(OUT / "react_lesson_step.png"))
    for _ in range(4): await tap("main button:has-text('다음')")   # 2단계 → 3·4·5단계 → 꼭 기억해요
    # 꼭 기억해요 · 출처 · 확인 날짜 · 직접 해 보기
    body = await pg.inner_text("main")
    if "꼭 기억해요" not in body: fails.append(("꼭 기억해요", body[:60]))
    src = await pg.inner_text("[data-testid=lesson-source]")
    if "출처:" not in src or "확인 2026-" not in src: fails.append(("출처·확인 날짜", src))
    href = await pg.get_attribute("main a[aria-label='직접 해 보기']", "href")
    if not href or not href.startswith("/?go=ask"): fails.append(("직접 해 보기(아직 기존 화면)", href))
    await layout("기억")
    await tap("main button:has-text('확인 퀴즈 풀기')")
    # 퀴즈: 틀린 답 → 정답 초록·근거
    await tap("main button:has-text('카메라 앱')")
    if await pg.locator("[data-state=right]").count() != 1 or "설정 앱" not in await pg.inner_text("[data-state=right]"): fails.append(("정답 표시", ""))
    fb = await pg.inner_text("main [role=status]")
    if "정답은 초록색" not in fb or "설정" not in fb: fails.append(("근거 설명", fb[:60]))
    await pg.wait_for_timeout(500)   # 답하면 설명과 '다음'이 아래 메뉴에 가리지 않게 올라온다
    gap = await pg.evaluate("document.querySelector('nav').getBoundingClientRect().top - [...document.querySelectorAll('main button')].find(b=>b.textContent.includes('다음')).getBoundingClientRect().bottom")
    if gap < 0: fails.append(("퀴즈 다음 버튼이 메뉴에 가림", gap))
    await pg.screenshot(path=str(OUT / "react_lesson_quiz.png"))
    await layout("퀴즈")
    await tap("main button:has-text('다음')")
    body = await pg.inner_text("main")
    if "완료!" not in body or "별 1개" not in body: fails.append(("완료", body[:60]))
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), l:!!JSON.parse(localStorage.getItem('learn')).done.s_font, t:JSON.parse(localStorage.getItem('daily')).tasks.learn})")
    if d != {"s": 1, "l": True, "t": True}: fails.append(("기록·별·도장", d))
    if "다음 강의: 문자 보내기" not in body and "다음 강의:" not in body: fails.append(("다음 강의 버튼", body[:80]))
    await layout("완료")
    # 복습: 같은 강의를 다시 마쳐도 별은 그대로
    await pg.goto(BASE_URL + "/new/classroom/smart/s_font"); await pg.wait_for_timeout(900)
    for _ in range(6): await tap("main button:has-text('다음'), main button:has-text('확인 퀴즈 풀기')")
    await tap("main button:has-text('설정 앱')")
    if "맞아요!" not in await pg.inner_text("main [role=status]"): fails.append(("맞힌 답", ""))
    await tap("main button:has-text('다음')")
    if "복습까지" not in await pg.inner_text("main") or await pg.evaluate("+localStorage.getItem('stars')") != 1: fails.append(("복습은 별 그대로", ""))
    # 수료증: 다 마치기 전엔 안 줌 → 다 마치면 줌(공식 자격증 아님)
    await pg.goto(BASE_URL + "/new/classroom/smart/cert"); await pg.wait_for_timeout(900)
    if "아직 7강 남았어요" not in await pg.inner_text("main"): fails.append(("수료 전 수료증 막기", await pg.inner_text("main")))
    await pg.evaluate("localStorage.setItem('learn', JSON.stringify({done:Object.fromEntries(['s_call','s_font','s_sms','s_kakao','s_wifi','s_photo','s_app','s_lock'].map(k=>[k,'2026-11-25']))}))")
    await pg.goto(BASE_URL + "/new/classroom/smart"); await pg.wait_for_timeout(900)
    if await pg.locator("[aria-label='들은 강의']").count() != 8: fails.append(("들은 강의 표시", ""))
    await tap("main a:has-text('수료증 받기')"); await pg.wait_for_timeout(1500)
    w = await pg.evaluate("document.querySelector('[data-testid=cert-img]')?.naturalWidth")
    if w != 1350 or "공식 자격증이 아닙니다" not in await pg.inner_text("main"): fails.append(("수료증", w))
    await pg.screenshot(path=str(OUT / "react_cert.png"), full_page=True)
    await layout("수료증")
    await pg.goto(BASE_URL + "/new/classroom"); await pg.wait_for_timeout(900)
    if "8 / 35강" not in await pg.inner_text("[data-testid=learn-total]") or "수료" not in await pg.inner_text("main a:has-text('스마트폰 첫걸음')"): fails.append(("수료 배지·진도", ""))
    # 직접 해 보기: 옮긴 연습(안심 송금)은 새 화면으로
    await pg.goto(BASE_URL + "/new/classroom/life/l_bank"); await pg.wait_for_timeout(900)
    for _ in range(5): await tap("main button:has-text('다음')")
    href = await pg.get_attribute("main a[aria-label='직접 해 보기']", "href")
    if href != "/new/bank": fails.append(("직접 해 보기(새 화면)", href))
    # 기존 화면 바로가기(?go=lesson:…)는 안전망으로 남는다
    await pg.goto(BASE_URL + "/?go=lesson:l_bank&nosw=1"); await pg.wait_for_timeout(1500)
    if not await pg.locator("text=1 / ").count(): fails.append(("기존 화면 안전망", ""))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S48", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
