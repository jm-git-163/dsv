import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
sys.path.insert(0, str(_pl.Path(__file__).resolve().parent)); import _audit_consts as U
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = await (await b.new_context(viewport={"width": 390, "height": 844})).new_page()
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE_URL + "/?audit=1"); await pg.evaluate(U.SEED + "localStorage.setItem('guided','true');"); await pg.reload(); await pg.wait_for_timeout(700)
    await pg.evaluate("__dsv.taxi()"); await pg.wait_for_timeout(500)
    # 틀린 선택 1번(블루) → 안내가 떠야 함
    await pg.evaluate("document.querySelector('[data-id=app]').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.querySelector('[data-id=svc]').click()"); await pg.wait_for_timeout(300)
    shots = 0
    for i in range(30):
      if await pg.locator(".result").count(): break
      tgt = pg.locator(".target")
      if await tgt.count() == 0: await pg.wait_for_timeout(800); continue
      if await pg.locator("[data-id=blue]").count() and i < 20:
        await pg.click("[data-id=blue]"); await pg.wait_for_timeout(300)
      await pg.screenshot(path=str(OUT / f"tx{shots:02d}.png")); shots += 1
      await tgt.first.click(); await pg.wait_for_timeout(450)
    ok = await pg.locator(".result").count() > 0
    await pg.screenshot(path=str(OUT / "tx_done.png"))
    print("done", ok, "shots", shots, "errors", errs)
    sys.exit(0 if ok and not errs else 1)
asyncio.run(main())
