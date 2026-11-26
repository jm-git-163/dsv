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
    await pg.goto(U.BASE+"/?audit=1");await pg.evaluate(U.SEED);await pg.reload();await pg.wait_for_timeout(1000)
    await pg.evaluate("__dsv.home()");await pg.wait_for_timeout(1000)
    h=await pg.evaluate("document.documentElement.scrollHeight");print("height",h, "tiles", await pg.evaluate("document.querySelectorAll('.htile').length"))
    await pg.screenshot(path=str(OUT / "homefull.png"),full_page=True)
asyncio.run(main())
