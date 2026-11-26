import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v24: 꿈결 산책 — 자동 걷기·한 번 눌러 점프·부딪혀도 실패 없음·쉼터 3곳(O/X, 제자리 걷기 10번, 건강 한마디)·완주 보상
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []; fails = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
    await pg.goto(BASE_URL + "/?audit=1"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('pet',JSON.stringify({kind:'bunny',name:'토순이'}))"); await pg.reload(); await pg.wait_for_timeout(900)
    if not await pg.locator("[data-h=walk]").count(): fails.append(("홈 타일 없음", "walk"))
    await pg.evaluate("__dsv.walkGame()"); await pg.wait_for_timeout(1500)
    if not await pg.locator("#wgC").count(): fails.append(("캔버스 없음", ""))
    # 빨리 감기: 보통 속도 + 자주 점프
    await pg.click("#wgSlow"); stops = 0
    for k in range(400):
      if await pg.locator(".result").count(): break
      card = pg.locator("#wgCard:not([hidden])")
      if await card.count():
        if k < 400 and stops == 0: await pg.screenshot(path=str(OUT / "walk_stop.png"))
        if await pg.locator("#wgCard [data-a]").count(): await pg.click("#wgCard [data-a] >> nth=0"); stops += 1
        elif await pg.locator("#wgStep").count():
          for _ in range(10): await pg.click("#wgStep"); await pg.wait_for_timeout(30)
          stops += 1
        elif await pg.locator("#wgRead").count(): await pg.click("#wgRead"); stops += 1
        await pg.wait_for_timeout(200)
        if await pg.locator("#wgGo").count(): await pg.click("#wgGo")
        continue
      if k == 6: await pg.screenshot(path=str(OUT / "walk_play.png"))
      await pg.click("#wgJ"); await pg.wait_for_timeout(450)
    if stops != 3: fails.append(("쉼터 수", stops))
    if not await pg.locator(".result").count(): fails.append(("완주 화면 없음", ""))
    await pg.screenshot(path=str(OUT / "walk_done.png"))
    d = await pg.evaluate("({stars:+localStorage.getItem('stars'), move:JSON.parse(localStorage.getItem('move')||'{}').walk, daily:JSON.parse(localStorage.getItem('daily')||'{}').tasks})")
    if not d["stars"] or d["stars"] < 2 or d["move"] != 5 or not (d["daily"] or {}).get("pet"): fails.append(("보상", d))
    if errs: fails.append(("pageerror", errs[:3]))
    await b.close()
    print("S40", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
