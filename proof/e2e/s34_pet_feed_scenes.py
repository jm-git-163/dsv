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
    await pg.goto(BASE_URL + "/?audit=1"); await pg.evaluate(U.SEED); await pg.reload(); await pg.wait_for_timeout(700)
    await pg.evaluate("__dsv.home()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("document.querySelector('#pick').scrollIntoView()"); await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / "pick_img.png"))
    await pg.evaluate("__dsv.cook()"); await pg.wait_for_timeout(900); await pg.screenshot(path=str(OUT / "cook_img.png"))
    await pg.evaluate("__dsv.store.set('pet',{kind:'cream',name:'복실이',hunger:30,joy:60,energy:80,t:Date.now(),days:[]}); __dsv.pet('care')"); await pg.wait_for_timeout(900)
    await pg.screenshot(path=str(OUT / "pet0.png"))
    h0 = await pg.evaluate("__dsv.store.get('pet').hunger")
    await pg.click("#feed"); await pg.wait_for_timeout(1900); await pg.screenshot(path=str(OUT / "pet_eat.png"))
    await pg.wait_for_timeout(1700); await pg.screenshot(path=str(OUT / "pet_happy.png"))
    await pg.wait_for_timeout(1800)
    h1 = await pg.evaluate("__dsv.store.get('pet').hunger")
    imgs = await pg.evaluate("[...document.querySelectorAll('img.petimg')].map(i=>i.naturalWidth)")
    print("hunger", h0, "->", h1, "petimg", imgs, "errors", errs)
    sys.exit(0 if h1 > h0 and imgs and imgs[0] > 0 and not errs else 1)
asyncio.run(main())
