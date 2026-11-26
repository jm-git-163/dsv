import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        pg=await b.new_page(viewport={"width":430,"height":932},device_scale_factor=2)
        logs=[]; pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        # fake open-meteo (sandbox has no internet)
        async def fake(route):
            u=route.request.url
            if "air-quality" in u: await route.fulfill(json={"current":{"pm10":95,"pm2_5":40}})
            else: await route.fulfill(json={"current":{"temperature_2m":-3.2,"apparent_temperature":-8.1,"weather_code":2},"daily":{"apparent_temperature_max":[2],"temperature_2m_min":[-13],"temperature_2m_max":[3]}})
        await pg.route("**open-meteo.com/**", fake)
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false');localStorage.setItem('city','\"부산\"')"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT / "e0.png"))
        await pg.click("#tcBtn"); await pg.wait_for_timeout(1200); await pg.screenshot(path=str(OUT / "e1.png"), full_page=True)
        await pg.click("#hHome"); await pg.wait_for_timeout(500); await pg.click("[data-h=learn]"); await pg.wait_for_timeout(800); await pg.screenshot(path=str(OUT / "e2.png"), full_page=True)
        await pg.click("[data-c=smart]"); await pg.wait_for_timeout(500); await pg.click("[data-l=s_font]"); await pg.wait_for_timeout(500)
        await pg.click("#lNext"); await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / "e3.png"), full_page=True)
        for _ in range(4): await pg.click("#lNext"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / "e4.png"), full_page=True)
        await pg.click("#lNext"); await pg.wait_for_timeout(300); await pg.click(".qopt[data-i='1']"); await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / "e5.png"), full_page=True)
        await pg.click("#qn"); await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / "e6.png"))
        # all smart lessons done -> certificate
        await pg.evaluate("localStorage.setItem('learn', JSON.stringify({done:Object.fromEntries(['s_call','s_font','s_sms','s_kakao','s_wifi','s_photo','s_app','s_lock'].map(k=>[k,'2026-11-24']))}))")
        await pg.evaluate("document.querySelector('#lCo').click()"); await pg.wait_for_timeout(600); await pg.click("#cert"); await pg.wait_for_timeout(1500); await pg.screenshot(path=str(OUT / "e7.png"))
        await pg.goto(BASE_URL + "/"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('[data-h=learn]').click()"); await pg.wait_for_timeout(600); await pg.click("[data-c=scam]"); await pg.wait_for_timeout(400); await pg.click("[data-l=p_quiz]"); await pg.wait_for_timeout(400)
        await pg.click("#lNext"); await pg.wait_for_timeout(300); await pg.click("#lPrac"); await pg.wait_for_timeout(700); await pg.click(".sq[data-f='1']"); await pg.wait_for_timeout(400); await pg.screenshot(path=str(OUT / "e8.png"), full_page=True)
        print("\n".join(logs)); await b.close()
asyncio.run(main())
