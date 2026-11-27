"""사기 전화 역할극 — '에이전트 단계' 펼친 화면(덱 시연 ② 용)."""
import asyncio, sys, pathlib
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8001"
OUT = pathlib.Path(__file__).parent / "shots"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe")
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, service_workers="block")
        pg = await ctx.new_page()
        await pg.goto(BASE + "/new/")
        await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('onboarded_v30','true');localStorage.setItem('steps_ok','false');localStorage.setItem('alias','\"영희\"')")
        await pg.goto(BASE + "/new/scam"); await pg.wait_for_timeout(1500)
        for t in ["main button:has-text('카드 배송')", "text=보호나라·공식 번호로 확인", "text=받기 >> nth=-1"]:
            try: await pg.locator(t).first.click(timeout=4000)
            except Exception: pass
            await pg.wait_for_timeout(2500)
        await pg.locator("details summary").last.click(); await pg.wait_for_timeout(600)
        await pg.mouse.wheel(0, 2000); await pg.wait_for_timeout(800)
        await pg.screenshot(path=str(pathlib.Path(sys.argv[2]) / "prod_scam_trace.png"))
        await ctx.close(); await b.close()
asyncio.run(main())
