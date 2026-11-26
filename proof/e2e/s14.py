import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
        ctx=await b.new_context(viewport={"width":430,"height":932},device_scale_factor=2,accept_downloads=True)
        await ctx.grant_permissions(["clipboard-read","clipboard-write"],origin=BASE_URL + "")
        pg=await ctx.new_page(); logs=[]; pg.on("pageerror",lambda e: logs.append("ERR "+str(e)))
        await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false')"); await pg.reload(); await pg.wait_for_timeout(700)
        await pg.click("[data-h=brag]"); await pg.wait_for_timeout(2500)
        await pg.click("#bCopy"); await pg.wait_for_timeout(600)
        t=await pg.evaluate("navigator.clipboard.read().then(i=>i[0].types.join(','))"); print("clipboard:",t)
        async with pg.expect_download() as d: await pg.click("#bSave")
        print("download:", (await d.value).suggested_filename)
        await pg.wait_for_timeout(500); await pg.screenshot(path=str(OUT / "b2.png"), full_page=True)
        print("\n".join(logs)); await b.close()
asyncio.run(main())
