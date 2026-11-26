import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v26: React 카페·병원 키오스크(AC-KC·AC-K1·AC-K2·AC-HK·AC-CN)
# ① 카페 차근차근: 9단계 끝까지, ICE 잘못 누름=1번, 수량·이전은 안내만(횟수 안 셈), 결제 방법 전 '주문 내역 확인 카드', 별·완료·도장·서버 기록
# ② 카페 실전: 뒤에 1명 → 14초 뒤 2명 → '먼저 하세요'로 1명, 20초 무응답 → '주문을 계속하시겠습니까?' 10초 → 계속하기면 그대로, 시간이 지나면 처음으로
# ③ 병원: 접수 전 '수납' → 이유 안내, 11단계 끝까지, 수납은 확인 카드(환자·진료·내실 돈 숫자+한글·내역), 처방전 건너뛰기 → 이유 안내
LAYOUT = """(()=>({ox:document.documentElement.scrollWidth-innerWidth,
  small:[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).map(e=>e.textContent.trim().slice(0,12))}))()"""
CARD = """(()=>{const c=document.querySelector('[data-testid=confirm-card]').getBoundingClientRect(),
  bs=[...document.querySelectorAll('[data-testid=confirm-card] button')], last=bs[bs.length-1].getBoundingClientRect(),
  hd=document.querySelector('header').getBoundingClientRect().bottom, nv=document.querySelector('nav').getBoundingClientRect().top;
  return {top:Math.round(c.top-hd), btm:Math.round(nv-last.bottom), toast:document.querySelectorAll('[data-testid=toast]').length}})()"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    async def page(w):
      pg = await b.new_page(viewport={"width": w, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
      # v28: 미션이 매번 바뀌므로 점검은 0번 미션(아메리카노 HOT 1잔 매장)으로 고정
      await pg.goto(BASE_URL + "/new/practice"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('mission','0')"); await pg.reload(); await pg.wait_for_timeout(900)
      return pg, errs
    async def tap(pg, sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(450)
    async def layout(pg, tag):
      v = await pg.evaluate(LAYOUT)
      if v["ox"] > 1 or v["small"]: fails.append(("넘침·작은 버튼", tag, v))
    async def card_ok(pg, tag, words, buttons):
      await pg.wait_for_timeout(700); text = await pg.inner_text("[data-testid=confirm-card]")
      for w in words:
        if w not in text: fails.append(("확인 카드 내용", tag, w))
      bt = [t.strip() for t in await pg.locator("[data-testid=confirm-card] button").all_inner_texts()]
      if bt != buttons: fails.append(("확인 카드 버튼", tag, bt))
      v = await pg.evaluate(CARD)
      if v["top"] < -2 or v["btm"] < 0 or v["toast"]: fails.append(("확인 카드가 한눈에 안 보임", tag, v))
    async def toast_has(pg, tag, word):
      t = await pg.inner_text("[data-testid=toast]") if await pg.locator("[data-testid=toast]").count() else ""
      if word not in t: fails.append(("안내", tag, word, t[:40]))

    # ① 카페 차근차근 (360px)
    pg, errs = await page(360); logs = []
    pg.on("response", lambda r: logs.append(r.status) if "/api/task/log" in r.url else None)
    await pg.click("main a:has-text('카페 키오스크')"); await pg.wait_for_timeout(900)
    if not pg.url.endswith("/new/kiosk"): fails.append(("카페 연결", pg.url))
    await layout(pg, "모드 고르기")
    await tap(pg, "text=차근차근 연습")
    seen = set()
    for n in range(30):
      if await pg.locator("text=키오스크 주문 성공").count(): break
      await layout(pg, n)
      sid = await pg.locator("[data-target='true']").first.get_attribute("data-id")
      if sid == "hot" and "ice" not in seen: seen.add("ice"); await tap(pg, "[data-id=ice]")
      if sid == "addcart" and "plus" not in seen:
        seen.add("plus"); await tap(pg, "[data-id=plus]"); await toast_has(pg, "수량", "1잔")
      if sid == "check":
        await card_ok(pg, "카페", ["아메리카노 1잔", "HOT", "매장에서 먹기", "3,000원", "삼천 원"], ["이전", "결제 방법 고르기"])
        await pg.screenshot(path=str(OUT / "react_kiosk_check.png"))
        await tap(pg, "[data-testid=confirm-card] [data-id=back]"); await toast_has(pg, "이전", "앞 화면")
      await tap(pg, "[data-target='true']")
    body = await pg.inner_text("main")
    if "키오스크 주문 성공" not in body or "1번" not in body: fails.append(("카페 결과(다시 누른 횟수 1)", body[:120]))
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), done:+localStorage.getItem('done_kiosk'), t:JSON.parse(localStorage.getItem('daily')).tasks.practice})")
    if d != {"s": 1, "done": 1, "t": True}: fails.append(("카페 보상", d))
    if logs != [200]: fails.append(("서버 연습 기록", logs))
    await pg.screenshot(path=str(OUT / "react_kiosk_done.png"), full_page=True)
    if errs: fails.append(("pageerror 카페", errs[:2]))
    await pg.close()

    # ② 카페 실전 (시계 빨리 돌리기)
    pg, errs = await page(390)
    await pg.clock.install()
    await pg.goto(BASE_URL + "/new/kiosk/play?real=1"); await pg.wait_for_timeout(900)
    q = lambda: pg.inner_text("[data-testid=kiosk-queue]")
    if "뒤에 1명" not in await q(): fails.append(("줄 처음", await q()))
    await tap(pg, "[data-id=start]")
    await pg.clock.run_for(14500); await pg.wait_for_timeout(300)
    if "뒤에 2명" not in await q(): fails.append(("14초 뒤 줄", await q()))
    await tap(pg, "text=먼저 하세요")
    if "뒤에 1명" not in await q(): fails.append(("양보", await q()))
    await pg.clock.run_for(20500); await pg.wait_for_timeout(300)
    if not await pg.locator("[role=alertdialog]").count(): fails.append(("20초 무응답 창", ""))
    else:
      await pg.wait_for_timeout(400)
      vis = await pg.evaluate("(()=>{const r=document.querySelector('[role=alertdialog] button:last-child').getBoundingClientRect();return r.top>0 && r.bottom<document.querySelector('nav').getBoundingClientRect().top})()")
      if not vis: fails.append(("무응답 창이 화면 밖", ""))
      await pg.screenshot(path=str(OUT / "react_kiosk_timeout.png"))
      await pg.clock.run_for(3000); await pg.wait_for_timeout(200)
      cd = await pg.inner_text("[data-testid=kiosk-countdown]")
      if cd not in ("7", "6"): fails.append(("카운트다운", cd))
      await tap(pg, "text=계속하기")
      if await pg.locator("[role=alertdialog]").count() or not await pg.locator("[data-id=dinein]").count(): fails.append(("계속하기면 그대로", ""))
      await pg.clock.run_for(20500); await pg.wait_for_timeout(200); await pg.clock.run_for(11000); await pg.wait_for_timeout(600)
      if not await pg.locator("[data-id=start]").count() or "1 / 10" not in await pg.inner_text("main"): fails.append(("시간 초과면 처음으로", ""))
      await toast_has(pg, "시간 초과", "처음 화면")
    if errs: fails.append(("pageerror 실전", errs[:2]))
    await pg.close()

    # ③ 병원 (360px)
    pg, errs = await page(360)
    await pg.click("main a:has-text('병원 키오스크')"); await pg.wait_for_timeout(900)   # 0번 미션(정형외과) — page()에서 고정
    if not pg.url.endswith("/new/hospital"): fails.append(("병원 연결", pg.url))
    await tap(pg, "[data-id=pay]"); await toast_has(pg, "접수 전 수납", "진료 전")
    seen = set()
    for n in range(30):
      if await pg.locator("text=병원 접수·수납 성공").count(): break
      await layout(pg, "병원" + str(n))
      sid = await pg.locator("[data-target='true']").first.get_attribute("data-id")
      if sid == "paycard":
        await card_ok(pg, "병원", ["김영희", "정형외과", "9,500원", "구천오백 원", "5,200원", "4,300원"], ["현금은 창구에서", "카드로 결제"])
        await pg.screenshot(path=str(OUT / "react_hospital_bill.png"))
      if sid == "rx" and "skip" not in seen: seen.add("skip"); await tap(pg, "[data-id=rx-skip]"); await toast_has(pg, "처방전 건너뛰기", "약국")
      await tap(pg, "[data-target='true']")
    body = await pg.inner_text("main")
    if "병원 접수·수납 성공" not in body or "2번" not in body: fails.append(("병원 결과(다시 누른 횟수 2)", body[:120]))
    if await pg.evaluate("+localStorage.getItem('done_hospital')") != 1: fails.append(("병원 완료 기록", ""))
    if errs: fails.append(("pageerror 병원", errs[:2]))
    # 기존 화면 바로가기는 안전망으로 남는다
    for go, sel in (("kiosk", "#kEasy"), ("hospital", "[data-id=reg]")):
      await pg.goto(BASE_URL + f"/?go={go}&nosw=1"); await pg.wait_for_timeout(1300)
      if not await pg.locator(sel).count(): fails.append(("기존 화면 안전망", go))
    await b.close()
    print("S47", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
