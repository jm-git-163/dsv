import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v24: 안심이 TV 영상 에피소드 — 재생·멈춤·10초 뒤로·천천히, 끝나면 '직접 해 보기', 영상이 없으면 그림 슬라이드로 대체
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
    pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []; fails = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
    await pg.goto(BASE_URL + "/?audit=1"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false')"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.evaluate("__dsv.tv()"); await pg.wait_for_timeout(400)
    sms = await pg.evaluate("[...document.querySelectorAll('[data-ep]')].findIndex(b=>b.innerText.includes('누르면 안 돼요'))")
    if sms < 0: fails.append(("목록에 문자 에피소드 없음", sms))
    await pg.click(f"[data-ep='{sms}']"); await pg.wait_for_timeout(1500)
    if not await pg.locator("video#tvV").count(): fails.append(("영상 플레이어 없음", ""))
    st = await pg.evaluate("(()=>{const v=document.querySelector('#tvV');return {ready:v.readyState,dur:v.duration,w:v.videoWidth,err:v.error&&v.error.code}})()")
    if not st["dur"] or st["dur"] < 40 or st["w"] != 1920: fails.append(("영상 메타", st))
    # 큰 버튼 크기(어르신 기준 48px 이상)
    for sel in ["#tvBack", "#tvPause", "#tvSlow"]:
      bb = await pg.locator(sel).bounding_box()
      if not bb or bb["height"] < 48: fails.append(("버튼 작음", sel, bb))
    await pg.click("#tvSlow"); r = await pg.evaluate("document.querySelector('#tvV').playbackRate")
    if abs(r - .85) > .01: fails.append(("천천히", r))
    await pg.evaluate("(()=>{const v=document.querySelector('#tvV');v.currentTime=30})()"); await pg.wait_for_timeout(300)
    await pg.click("#tvBack"); t = await pg.evaluate("document.querySelector('#tvV').currentTime")
    if not (18 <= t <= 21): fails.append(("10초 뒤로", t))
    await pg.evaluate("(()=>{const v=document.querySelector('#tvV');v.currentTime=12})()"); await pg.wait_for_timeout(900)
    cap = await pg.inner_text("#tvCap")
    if len(cap.strip()) < 4: fails.append(("큰 자막", cap))
    await pg.screenshot(path=str(OUT / "tv_video.png"))
    # 끝까지 → 결과 화면
    await pg.evaluate("(()=>{const v=document.querySelector('#tvV');v.currentTime=v.duration-0.3;v.play().catch(()=>{});})()"); await pg.wait_for_timeout(2500)
    if not await pg.locator(".result").count():
      await pg.evaluate("document.querySelector('#tvV').dispatchEvent(new Event('ended'))"); await pg.wait_for_timeout(500)
    if not await pg.locator("#tvGo").count(): fails.append(("끝 화면 없음", ""))
    seen = await pg.evaluate("JSON.parse(localStorage.getItem('tv_seen')||'[]')")
    if "sms" not in seen: fails.append(("봤어요 저장", seen))
    # 영상 실패 시 슬라이드로 대체
    await pg.route("**/static/video/**", lambda r: r.abort())
    await pg.evaluate("__dsv.tv()"); await pg.wait_for_timeout(300); await pg.click(f"[data-ep='{sms}']"); await pg.wait_for_timeout(1500)
    if not await pg.locator("#tvArt").count(): fails.append(("영상 실패 대체", ""))
    if errs: fails.append(("pageerror", errs[:3]))
    await b.close()
    print("S39", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
