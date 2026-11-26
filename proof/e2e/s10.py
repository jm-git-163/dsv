import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
A=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=A)
        pg=await b.new_page(viewport={"width":430,"height":932},device_scale_factor=2)
        logs=[]; pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        await pg.goto(BASE_URL + "/?drill=1"); await pg.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('alias','\"영희\"')"); await pg.reload(); await pg.wait_for_timeout(2600)
        await pg.screenshot(path=str(OUT / "d1.png"))
        await pg.wait_for_timeout(2000); await pg.click("#inDec"); await pg.wait_for_timeout(900); await pg.screenshot(path=str(OUT / "d2.png"))
        await pg.click("#inTry"); await pg.wait_for_timeout(2500); await pg.screenshot(path=str(OUT / "d3.png"), full_page=True)
        print("\n".join(logs)); await b.close()
asyncio.run(main())
