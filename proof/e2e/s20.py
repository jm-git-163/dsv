import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        ctx=await b.new_context(viewport={"width":430,"height":932},device_scale_factor=2,geolocation={"latitude":35.158,"longitude":129.06},permissions=["geolocation"])
        pg=await ctx.new_page(); logs=[]; pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        urls=[]
        async def fake(r):
            urls.append(r.request.url.split("?")[1][:40])
            await r.fulfill(json={"current":{"temperature_2m":6,"apparent_temperature":3,"weather_code":0,"pm10":20,"pm2_5":9},"daily":{"apparent_temperature_max":[10],"temperature_2m_min":[1],"temperature_2m_max":[11]}})
        await pg.route("**open-meteo.com/**", fake)
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false')"); await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=str(OUT / "h0.png"))
        await pg.click("#tcBtn"); await pg.wait_for_timeout(600); await pg.click("#geoBtn"); await pg.wait_for_timeout(1500); await pg.screenshot(path=str(OUT / "h1.png"))
        print(urls)
        await pg.click("#hHome"); await pg.wait_for_timeout(800)
        # daily: complete pet + smish quickly via markDaily path: pet feed
        await pg.click("[data-m=pet]"); await pg.wait_for_timeout(600)
        if await pg.query_selector(".petcard"):
            await pg.click(".petcard[data-k=cream]"); await pg.wait_for_timeout(300); await pg.click("#ppOk"); await pg.wait_for_timeout(800)
        await pg.click("#feed"); await pg.wait_for_timeout(1500)
        await pg.click("#homeBtn"); await pg.wait_for_timeout(1000); await pg.screenshot(path=str(OUT / "h2.png"), full_page=True)
        print("\n".join(logs)); await b.close()
asyncio.run(main())
