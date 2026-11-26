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
        await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={"current":{"temperature_2m":4,"apparent_temperature":1,"weather_code":1,"pm10":30,"pm2_5":12},"daily":{"apparent_temperature_max":[8],"temperature_2m_min":[-1],"temperature_2m_max":[9]}}))
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false');localStorage.setItem('city','\"서울\"');localStorage.setItem('alias','\"영희\"');localStorage.setItem('pet',JSON.stringify({kind:'cheese',name:'나비',hunger:70,joy:70,energy:80,t:Date.now(),days:[],wear:{head:'ribbon'}}))"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT / "g1.png"), full_page=True)
        await pg.evaluate("voiceNavTest = null")
        print(await pg.evaluate("[...document.querySelectorAll('.htile b')].map(x=>x.textContent).join(',')"))
        await pg.click("[data-h=pet]"); await pg.wait_for_timeout(600); print(await pg.title())
        await pg.click("#homeBtn"); await pg.wait_for_timeout(500); await pg.click("[data-h=set]"); await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / "g2.png"))
        print("\n".join(logs)); await b.close()
asyncio.run(main())
