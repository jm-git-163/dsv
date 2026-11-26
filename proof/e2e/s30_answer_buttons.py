import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio,sys
sys.path.insert(0, str(_pl.Path(__file__).resolve().parent)); import _audit_consts as U
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    ctx=await b.new_context(viewport={"width":390,"height":844});pg=await ctx.new_page()
    errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.goto(U.BASE+"/?audit=1");await pg.evaluate(U.SEED);await pg.reload();await pg.wait_for_timeout(800)
    await pg.evaluate("__dsv.ask('난방비 지원 받을 수 있나요')");await pg.wait_for_timeout(3500)
    await pg.evaluate("document.querySelector('.uiparts')?.scrollIntoView({block:'center'})");await pg.wait_for_timeout(400)
    await pg.screenshot(path=str(OUT / "ask.png"))
    await pg.click(".uip[data-benefit]");await pg.wait_for_timeout(1500);await pg.screenshot(path=str(OUT / "benefit.png"))
    await pg.evaluate("__dsv.publicInfo()");await pg.wait_for_timeout(900);await pg.screenshot(path=str(OUT / "pub.png"))
    print("errors",errs)
asyncio.run(main())
