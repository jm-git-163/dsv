import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v24: 설치형 앱(PWA) — 매니페스트·아이콘·서비스워커, 인터넷이 끊겨도 다시 열림, 바로가기 주소(?go=…)
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = await b.new_context(viewport={"width": 390, "height": 844}); pg = await ctx.new_page(); errs = []; fails = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await ctx.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
    m = await (await pg.request.get(BASE_URL + "/manifest.webmanifest")).json()
    if m.get("display") != "standalone" or not any(i.get("purpose") == "maskable" for i in m.get("icons", [])): fails.append(("매니페스트", m.get("display")))
    for ic in m.get("icons", []):
      r = await pg.request.get(BASE_URL + ic["src"])
      if r.status != 200: fails.append(("아이콘", ic["src"], r.status))
    await pg.goto(BASE_URL + "/"); await pg.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false')")
    await pg.reload(); await pg.wait_for_timeout(1200)
    ok = await pg.evaluate("navigator.serviceWorker.ready.then(r=>!!r.active).catch(()=>false)")
    if not ok: fails.append(("서비스워커", ok))
    await pg.reload(); await pg.wait_for_timeout(1500)   # 서비스워커가 페이지를 맡은 뒤 한 번 더 열어 저장
    await ctx.set_offline(True)
    await pg.reload(); await pg.wait_for_timeout(1500)
    tiles = await pg.locator("[data-h]").count()
    if tiles < 5: fails.append(("오프라인 첫 화면", tiles))
    await pg.screenshot(path=str(OUT / "pwa_offline.png"))
    await ctx.set_offline(False)
    for go, sel in [("bank", "[data-id].target, .bk, .kscreen"), ("tv", "[data-ep]"), ("walk", "#wgC"), ("lesson:l_bank", "text=1 / ")]:
      p2 = await ctx.new_page(); p2.on("pageerror", lambda e: errs.append(str(e)))
      await p2.goto(BASE_URL + f"/?go={go}&nosw=1"); await p2.wait_for_timeout(1500)
      if not await p2.locator(sel).count(): fails.append(("바로가기", go)); await p2.screenshot(path=str(OUT / f"go_{go.replace(':','_')}.png"))
      await p2.close()
    if errs: fails.append(("pageerror", errs[:3]))
    await b.close()
    print("S41", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
