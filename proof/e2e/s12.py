import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        pg=await b.new_page(viewport={"width":430,"height":932},device_scale_factor=2)
        logs=[]; pg.on("pageerror",lambda e: logs.append("ERR "+str(e))); pg.on("console",lambda m: m.type=="error" and logs.append("CON "+m.text))
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false');localStorage.setItem('alias','\"영희\"');localStorage.setItem('stars','12');localStorage.setItem('done_kiosk','3');localStorage.setItem('done_taxi','2');localStorage.setItem('done_scam','1');localStorage.setItem('drill_best','4')"); await pg.reload(); await pg.wait_for_timeout(800)
        await pg.click("[data-h=brag]"); await pg.wait_for_timeout(2500); await pg.screenshot(path=str(OUT / "b1.png"), full_page=True)
        src=await pg.get_attribute(".bragimg","src")
        import base64; open(str(OUT / "b_card.png"),"wb").write(base64.b64decode(src.split(",")[1]))
        print("\n".join(logs)); await b.close()
asyncio.run(main())
