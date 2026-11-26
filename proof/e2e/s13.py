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
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false')"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.screenshot(path=str(OUT / "o0.png"))
        await pg.click("#sosInline"); await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / "o1.png"), full_page=True)
        await pg.click(".sos-pick[data-k=money]"); await pg.wait_for_timeout(2300); await pg.click(".sos-done[data-i='0']"); await pg.wait_for_timeout(300); await pg.screenshot(path=str(OUT / "o2.png"), full_page=True)
        print("\n".join(logs)); await b.close()
asyncio.run(main())
