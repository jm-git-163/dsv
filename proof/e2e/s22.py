import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        pg=await b.new_page(viewport={"width":430,"height":932},device_scale_factor=2); logs=[]
        pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false')"); await pg.reload(); await pg.wait_for_timeout(1000)
        await pg.click("[data-h=benefit]"); await pg.wait_for_timeout(700)
        await pg.click("[data-f=age65]"); await pg.wait_for_timeout(400); await pg.click("[data-f=alone]"); await pg.wait_for_timeout(400)
        await pg.click("details.pitem >> nth=0"); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(OUT / "pub1.png"), full_page=True)
        print("\n".join(logs)); await b.close()
asyncio.run(main())
