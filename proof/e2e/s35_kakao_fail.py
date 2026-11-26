import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# 카카오가 4019(도메인 미등록)로 거절할 때: 이유와 고치는 방법·대체 수단이 보여야 한다
FAKE = """window.Kakao={_k:null,init(k){this._k=k},isInitialized(){return !!this._k},Share:{async uploadImage(o){throw {code:4019,msg:'domain mismatch'}},sendDefault(o){}}};"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script(FAKE); await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
    await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('drill','false');localStorage.setItem('alias','\"영희\"')"); await pg.reload(); await pg.wait_for_timeout(1200)
    await pg.click("[data-h=brag]"); await pg.wait_for_timeout(3000)
    await pg.click("#bKakao"); await pg.wait_for_timeout(900)
    txt = await pg.inner_text("#bHelp")
    await pg.evaluate("document.querySelector('#bHelp').scrollIntoView()"); await pg.screenshot(path=str(OUT / "kakao_fail.png"))
    ok = "등록되지 않았어요" in txt and "JavaScript SDK 도메인" in txt and await pg.locator("#bCopy, #bSave").count() > 0
    print("help ok", ok, "errors", errs); sys.exit(0 if ok and not errs else 1)
asyncio.run(main())
