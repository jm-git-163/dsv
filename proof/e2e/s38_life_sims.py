import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v22: 안심 송금(이체 + 가족 사칭 문자 끼어들기), 병원 키오스크(접수→수납→처방전·영수증), 내 돈 지킴이 체크 저장
async def follow(pg, name, maxn=40, shots=()):
    """도움 모드의 노란 테두리(.target)만 차례로 눌러 끝까지 간다. PIN 패드는 숫자 6번."""
    for k in range(maxn):
        if await pg.locator(".result").count(): return True
        if await pg.locator(".bkpin").count():
            for _ in range(6): await pg.click(".pk >> nth=0"); await pg.wait_for_timeout(60)
            await pg.wait_for_timeout(300); continue
        t = pg.locator("[data-id].target")
        if not await t.count(): await pg.wait_for_timeout(400); continue
        if k in shots: await pg.screenshot(path=str(OUT / f"{name}_{k}.png"))
        await t.first.click(); await pg.wait_for_timeout(350)
    return await pg.locator(".result").count() > 0
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []; fails = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
    await pg.goto(BASE_URL + "/?audit=1"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('guided','true')"); await pg.reload(); await pg.wait_for_timeout(900)
    # 홈에 새 타일 3개
    for h in ["bank", "hospital", "guard"]:
      if not await pg.locator(f"[data-h={h}]").count(): fails.append(("홈 타일 없음", h))
    # ① 송금: 50만 원 실수 → 경고 → 지우기 → 5만 원
    await pg.evaluate("__dsv.bank()"); await pg.wait_for_timeout(700)
    for _ in range(3):
      await pg.locator("[data-id].target").first.click(); await pg.wait_for_timeout(300)
      if await pg.locator(".bkpin").count():
        for _ in range(6): await pg.click(".pk >> nth=0"); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(300)
      if await pg.locator(".bkamt").count(): break
    if await pg.locator(".bkamt").count():
      await pg.click("[data-m='50']"); await pg.wait_for_timeout(300)
      ko = await pg.inner_text(".bkamt .ko"); await pg.screenshot(path=str(OUT / "bank_50man.png"))
      if "오십만" not in ko: fails.append(("한글 금액", ko))
      await pg.click("[data-id='amt-clear']"); await pg.wait_for_timeout(200)
    if not await follow(pg, "bank", shots=(3, 6, 8)): fails.append("송금 끝까지 못 감")
    if await pg.evaluate("localStorage.getItem('done_bank')") in (None, "0"): fails.append("송금 완료 기록 없음")
    # ② 병원
    await pg.evaluate("__dsv.hospital()"); await pg.wait_for_timeout(700)
    if not await follow(pg, "hospital", shots=(0, 7, 10)): fails.append("병원 끝까지 못 감")
    # ③ 지킴이
    await pg.evaluate("__dsv.guard()"); await pg.wait_for_timeout(500)
    await pg.click(".gitem >> nth=0"); await pg.click("[data-g='loan']"); await pg.wait_for_timeout(400)
    g = await pg.evaluate("JSON.parse(localStorage.getItem('guard')||'{}').loan")
    h2 = await pg.inner_text(".hero2 h2"); await pg.screenshot(path=str(OUT / "guard.png"))
    if not g or "1 / 8" not in h2: fails.append(("지킴이 저장", g, h2))
    print("fails", fails, "errors", errs); sys.exit(0 if not fails and not errs else 1)
asyncio.run(main())
