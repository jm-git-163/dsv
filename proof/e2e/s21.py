import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
FAKE = """window.Kakao={_k:null,init(k){this._k=k},isInitialized(){return !!this._k},Share:{async uploadImage(o){window.__up=o.file.length;return {infos:{original:{url:'https://k.kakaocdn.net/x.png'}}}},sendDefault(o){window.__sent=o}}};"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        pg=await b.new_page(viewport={"width":430,"height":932},device_scale_factor=2); logs=[]
        pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        await pg.add_init_script(FAKE)
        await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false');localStorage.setItem('alias','\"영희\"')"); await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.click("[data-h=brag]"); await pg.wait_for_timeout(3000)
        await pg.screenshot(path=str(OUT / "k_brag.png"), full_page=True)
        await pg.click("#bKakao"); await pg.wait_for_timeout(1000)
        print("uploaded:", await pg.evaluate("window.__up"), "sent:", await pg.evaluate("JSON.stringify(window.__sent?.content?.title)"))
        await pg.screenshot(path=str(OUT / "k_brag2.png"), full_page=True)
        print("\n".join(logs)); await b.close()
asyncio.run(main())
