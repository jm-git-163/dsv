"""static/art.js mascot() 로 안심이 그림 3종을 256×256 투명 PNG로 다시 그린다(앱 대체 그림 = Rive 원본과 같은 얼굴)."""
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8001"
OUT = sys.argv[2] if len(sys.argv) > 2 else r"C:\dsv\static\icons"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe")
        pg = await b.new_page(viewport={"width": 256, "height": 256})
        await pg.goto(BASE + "/healthz?nosw=1")
        for mood in ("smile", "wow", "think"):
            await pg.evaluate("document.body.innerHTML = \"<div id=m></div>\"; document.body.style.margin = 0; document.documentElement.style.background = \"transparent\"")
            await pg.evaluate("""async (mood) => { const m = await import('%s/static/art.js?v=' + Date.now());
                document.getElementById('m').innerHTML = m.mascot(mood, 256); }""" % BASE, mood)
            await pg.locator("#m svg").screenshot(path=fr"{OUT}\mascot_{mood}.png", omit_background=True)
            print("ok", mood)
        await b.close()
asyncio.run(main())
