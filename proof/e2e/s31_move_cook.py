import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio,sys,json
sys.path.insert(0, str(_pl.Path(__file__).resolve().parent)); import _audit_consts as U
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    ctx=await b.new_context(viewport={"width":390,"height":844});pg=await ctx.new_page()
    errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    await pg.goto(U.BASE+"/?audit=1");await pg.evaluate(U.SEED);await pg.reload();await pg.wait_for_timeout(800)
    await pg.evaluate("__dsv.move()");await pg.wait_for_timeout(600);await pg.click("[data-m='20']");await pg.wait_for_timeout(700);await pg.screenshot(path=str(OUT / "move.png"),full_page=True)
    await pg.evaluate("__dsv.stretchPlay(0)");await pg.wait_for_timeout(3200);await pg.screenshot(path=str(OUT / "stretch.png"))
    await pg.evaluate("__dsv.cookPlay('dongji',4)");await pg.wait_for_timeout(500)
    await pg.click("text=불 켠 채 TV 보기");await pg.wait_for_timeout(400);await pg.screenshot(path=str(OUT / "cook.png"))
    await pg.click("text=불 끄고 꺼졌는지 확인");await pg.wait_for_timeout(1200);await pg.screenshot(path=str(OUT / "cookdone.png"))
    print("errors",errs)
asyncio.run(main())
