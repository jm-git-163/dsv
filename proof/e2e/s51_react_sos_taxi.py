import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v26: React '혹시 당했어요?'(AC-E1·AC-SC)와 택시 부르기(AC-T2)
# ① 모든 화면 위쪽 '도와줘요' → 상황 4가지 · 112 · 장면 그림은 행동 버튼보다 아래 → 상황별 할 일(공식 번호 전화, '했어요' 체크, 남은 일, 경과 시간)
# ② 택시: 13~14단계(GPS 틀림이면 출발지 고치기), 블루·번호 다른 차는 안내, 끝까지 가면 별·기록·서버 기록, 차량 번호는 매번 바뀜
LAYOUT = """(()=>({ox:document.documentElement.scrollWidth-innerWidth,
  small:[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).map(e=>e.textContent.trim().slice(0,12))}))()"""
OFFICIAL = {"112", "1332", "118", "1394"}
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    pg = await b.new_page(viewport={"width": 360, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    async def layout(tag):
      v = await pg.evaluate(LAYOUT)
      if v["ox"] > 1 or v["small"]: fails.append(("넘침·작은 버튼", tag, v))
    await pg.goto(BASE_URL + "/new/learn"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(900)
    # ① SOS — 어느 화면에서나 위쪽 버튼으로
    await pg.click("header a[aria-label^='혹시 사기를 당했어요']"); await pg.wait_for_timeout(900)
    if not pg.url.endswith("/new/sos"): fails.append(("도와줘요 연결", pg.url))
    if await pg.locator("[data-sos]").count() != 4: fails.append(("상황 4가지", ""))
    if await pg.get_attribute("main a:has-text('지금 112')", "href") != "tel:112": fails.append(("112", ""))
    order = await pg.evaluate("(()=>{const img=document.querySelector('[data-testid=sos-calm]').getBoundingClientRect().top, b=document.querySelector('main a[href=\"tel:112\"]').getBoundingClientRect().bottom;return img>b})()")
    if not order: fails.append(("장면 그림이 행동 버튼보다 아래", ""))
    if await pg.locator("header a[aria-label^='혹시 사기를 당했어요']").count(): fails.append(("SOS 안에서는 위쪽 버튼 숨김", ""))
    await layout("SOS 고르기")
    await pg.click("[data-sos=money]"); await pg.wait_for_timeout(2300)
    tels = await pg.evaluate("[...document.querySelectorAll('main a[href^=\"tel:\"]')].map(a=>a.getAttribute('href').slice(4))")
    if not tels or any(t not in OFFICIAL for t in tels): fails.append(("공식 번호만", tels))
    if "남은 일 4개" not in await pg.inner_text("[data-testid=sos-left]"): fails.append(("남은 일", ""))
    clk = await pg.inner_text("[data-testid=sos-clock]")
    if clk in ("0:00", ""): fails.append(("경과 시간", clk))
    await pg.click("[data-done='0']"); await pg.wait_for_timeout(300)
    if "남은 일 3개" not in await pg.inner_text("[data-testid=sos-left]") or await pg.get_attribute("[data-done='0']", "aria-pressed") != "true": fails.append(("했어요 체크", ""))
    if "출처:" not in await pg.inner_text("main"): fails.append(("출처", ""))
    await layout("SOS 할 일"); await pg.screenshot(path=str(OUT / "react_sos.png"), full_page=True)
    # ② 택시
    await pg.goto(BASE_URL + "/new/practice"); await pg.wait_for_timeout(800)
    await pg.click("main a:has-text('택시 부르기')"); await pg.wait_for_timeout(1000)
    if not pg.url.endswith("/new/taxi"): fails.append(("택시 연결", pg.url))
    plates = set(); seen = set(); fixed = None
    for n in range(40):
      if await pg.locator("text=택시 부르기 성공").count(): break
      await layout("택시" + str(n))
      t = pg.locator("[data-target='true']")
      if not await t.count(): await pg.wait_for_timeout(700); continue
      sid = await t.first.get_attribute("data-id")
      if sid in ("start-fix", "start-ok"): fixed = sid
      if sid == "normal" and "blue" not in seen: seen.add("blue"); await pg.click("[data-id=blue]"); await pg.wait_for_timeout(300)
      if sid == "share": plates.add(await pg.inner_text("[data-testid=taxi-plate]"))
      if sid == "plate-ok" and "x" not in seen:
        seen.add("x"); await pg.screenshot(path=str(OUT / "react_taxi_plate.png"))
        await pg.locator("[data-id^=plate-x]").first.click(); await pg.wait_for_timeout(300)
        tt = await pg.inner_text("[data-testid=toast]") if await pg.locator("[data-testid=toast]").count() else ""
        if "번호가 달라요" not in tt: fails.append(("다른 차 안내", tt[:30]))
      await t.first.click(); await pg.wait_for_timeout(500)
    body = await pg.inner_text("main")
    if "택시 부르기 성공" not in body or "2번" not in body: fails.append(("택시 결과(블루·다른 차 = 2번)", body[:100], fixed))
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), done:+localStorage.getItem('done_taxi'), t:JSON.parse(localStorage.getItem('daily')).tasks.practice})")
    if d != {"s": 1, "done": 1, "t": True}: fails.append(("택시 보상", d))
    # 한 번 더 → 번호가 바뀐다
    await pg.click("text=한 번 더"); await pg.wait_for_timeout(600)
    for _ in range(40):   # 지금 눌러야 할 곳(data-target)을 따라간다 — GPS 틀림(출발지 고치기)도 절반 확률로 나오므로 이름으로 고르지 않음
      if await pg.locator("[data-testid=taxi-plate]").count(): plates.add(await pg.inner_text("[data-testid=taxi-plate]")); break
      t = pg.locator("[data-target='true']")
      if not await t.count(): await pg.wait_for_timeout(700); continue
      await t.first.click(); await pg.wait_for_timeout(500)
    if len(plates) < 2: fails.append(("차량 번호가 매번 바뀜", plates))
    # 기존 화면 바로가기는 안전망으로 남는다
    for go, sel in (("sos", ".sos-pick"), ("taxi", "[data-id=app]")):
      await pg.goto(BASE_URL + f"/?go={go}&nosw=1"); await pg.wait_for_timeout(1300)
      if not await pg.locator(sel).count(): fails.append(("기존 화면 안전망", go))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S51", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
