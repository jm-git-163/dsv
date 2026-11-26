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
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false');localStorage.setItem('stars','20')"); await pg.reload(); await pg.wait_for_timeout(700)
        await pg.click("[data-h=pet]"); await pg.wait_for_timeout(600); await pg.screenshot(path=str(OUT / "pq1.png"), full_page=True)
        await pg.click(".petcard[data-k=budgie]"); await pg.wait_for_timeout(400); await pg.click("#ppOk"); await pg.wait_for_timeout(900)
        await pg.click("[data-tab=closet]"); await pg.wait_for_timeout(500); await pg.click("[data-o=crown]"); await pg.wait_for_timeout(500); await pg.click("[data-o=glasses]"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=str(OUT / "pq2.png"), full_page=True)
        await pg.click("[data-tab=trick]"); await pg.wait_for_timeout(400); await pg.click("[data-t='1']"); await pg.wait_for_timeout(400); await pg.click("#twOk"); await pg.wait_for_timeout(900); await pg.screenshot(path=str(OUT / "pq3.png"))
        await pg.click("[data-tab=snack]"); await pg.wait_for_timeout(400); await pg.click("[data-s='3']"); await pg.wait_for_timeout(500)
        async with pg.expect_download() as d: await pg.click("#ppPhoto")
        dl=await d.value; await dl.save_as(str(OUT / "pet_photo.png")); print("photo ok")
        print("\n".join(logs)); await b.close()
asyncio.run(main())
