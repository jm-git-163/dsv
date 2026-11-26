import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v28(AC-GM): 꿈결 스텝(3D 게임) 꿈결 안심 마을판 — ?dsv=1 이면 한국 판·안내·'앱으로'·폴짝/건너뛰기,
# 자동 산책으로 꿈길 1을 끝까지: 고리마다 문제(문자→전화→휴대폰)가 나오고 답하면 이어지며, 끝나면 앱 별 +2·'쉬어 가기' 도장.
# 어르신 안전: 시계·목숨 표시 없음(서두르게 하지 않기), 별명 칸에 '실명·전화번호는 쓰지 마세요'.
async def main():
  fails = []
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    pg = await (await b.new_context(viewport={"width": 390, "height": 844})).new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE_URL + "/new/"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('onboarded','1')")
    await pg.goto(BASE_URL + "/static/dreamstep/index.html?dsv=1"); await pg.wait_for_timeout(5000)
    if "꿈결 안심 마을판" not in await pg.inner_text("#dsvBanner"): fails.append(("안내 띠", ""))
    if "실명" not in (await pg.get_attribute("#nick", "placeholder") or ""): fails.append(("별명 칸 안내", ""))
    if await pg.get_attribute("#dsvBack", "href") != "/new/": fails.append(("앱으로", ""))
    await pg.click("button:has-text('꿈길로 들어가기')"); await pg.wait_for_timeout(2500)
    await pg.locator("button:has-text('자동 산책')").first.click(); await pg.wait_for_timeout(2000)
    kinds = []
    for _ in range(80):
      if await pg.locator("[data-testid=dsv-done]").count(): break
      if await pg.locator("#dsvQ.on").count():
        kinds.append((await pg.inner_text("#dsvQ .kind")).strip())
        btn = pg.locator("#dsvQ .ans button").first; await btn.click(); await pg.wait_for_timeout(400)
        if not await pg.locator("#dsvQ .fb").count(): fails.append(("답한 뒤 설명", kinds[-1]))
        await pg.click("#dsvQ .go"); await pg.wait_for_timeout(300)
        if await pg.evaluate("window.__game.state") != "play": fails.append(("이어 가기", kinds[-1]))
      await pg.wait_for_timeout(1500)
    if len(kinds) < 2: fails.append(("고리 문제", kinds))
    elif any(w in k for k in kinds for w in ("문자", "전화", "사기")): fails.append(("v30: 놀이 중 사기 문제가 나옴", kinds))
    if not await pg.locator("[data-testid=dsv-done]").count(): fails.append(("완주 보상 안내", ""))
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), pet:JSON.parse(localStorage.getItem('daily')||'{}').tasks?.pet})")
    # v30: 길에서 주운 별 2개마다 앱 별 +1(최대 +5) → 2~7
    g = await pg.evaluate("window.__game.starsGot()")
    if not (d["pet"] is True and d["s"] == 2 + min(5, g["got"] // 2)): fails.append(("앱 별·도장", d, g))
    vis = await pg.evaluate("[...document.querySelectorAll('#hearts, #time')].some(e => e.offsetParent !== null)")
    if vis: fails.append(("시계·목숨이 보임", ""))
    await pg.screenshot(path=str(OUT / "dreamstep_done.png"))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
  print("S59", "PASS" if not fails else "FAIL", fails)
  return 0 if not fails else 1

if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
