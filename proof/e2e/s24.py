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
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('mig_v15_3d','true');localStorage.setItem('drill','false')"); await pg.reload(); await pg.wait_for_timeout(1000)
        await pg.click("[data-h=tv]"); await pg.wait_for_timeout(600); await pg.screenshot(path=str(OUT / "tv0.png"), full_page=True)
        await pg.route("**/static/video/**", lambda r: r.abort())  # v24: 영상이 생겨 그림 슬라이드는 대체 경로 — 영상 실패 시 대체 경로를 그대로 검증
        await pg.click("[data-ep='0']"); await pg.wait_for_timeout(1200); await pg.click("#tvNext"); await pg.wait_for_timeout(900); await pg.screenshot(path=str(OUT / "tv1.png"))
        await pg.click("#tvNext"); await pg.wait_for_timeout(900); await pg.screenshot(path=str(OUT / "tv2.png"))
        for _ in range(5): await pg.click("#tvNext"); await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(800); await pg.screenshot(path=str(OUT / "tv3.png"))
        print(await pg.evaluate("localStorage.getItem('tv_seen')"), await pg.evaluate("JSON.parse(localStorage.getItem('daily')).tasks"))
        print("\n".join(logs)); await b.close()
asyncio.run(main())
