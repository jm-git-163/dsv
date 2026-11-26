import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
A=["--no-sandbox"]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=A)
        pg=await b.new_page(viewport={"width":430,"height":932},device_scale_factor=2)
        logs=[]; pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false')"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.click("[data-h=kiosk]"); await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / "k1.png"), full_page=True)
        await pg.click("#kReal"); await pg.wait_for_timeout(500); await pg.click("[data-id=start]"); await pg.wait_for_timeout(500)
        await pg.click("[data-id=dinein]"); await pg.wait_for_timeout(29500)
        await pg.screenshot(path=str(OUT / "k2.png"), full_page=True)
        await pg.click("#ktoGo"); await pg.wait_for_timeout(300); await pg.click("#yield"); await pg.wait_for_timeout(400)
        for i in ["americano","hot","addcart","pay","card","insert"]:
            await pg.click(f"[data-id={i}]"); await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(800); await pg.screenshot(path=str(OUT / "k3.png"))
        print("\n".join(logs)); await b.close()
asyncio.run(main())
