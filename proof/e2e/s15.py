import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        pg=await b.new_page(viewport={"width":430,"height":932},device_scale_factor=2)
        logs=[]; pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('use3d','false');localStorage.setItem('drill','false')"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.screenshot(path=str(OUT / "w0.png"))
        await pg.fill("#obName","영희"); await pg.click("#obGo"); await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / "w1.png"))
        await pg.click(".ob-size[data-z='1.15']"); await pg.wait_for_timeout(700); await pg.screenshot(path=str(OUT / "w2.png"))
        await pg.click("#obNo"); await pg.wait_for_timeout(600); await pg.screenshot(path=str(OUT / "w3.png"))
        await pg.click("#obHome"); await pg.wait_for_timeout(700); await pg.screenshot(path=str(OUT / "w4.png"))
        print(await pg.evaluate("localStorage.getItem('zoom')+' '+localStorage.getItem('alias')+' '+localStorage.getItem('voice')"))
        print("\n".join(logs)); await b.close()
asyncio.run(main())
