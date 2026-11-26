import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v26: React 안심이 TV(AC-TVR·AC-T1) — 7편 목록·공식 영상은 유튜브 검색(새 창), 영상 재생(1920px·40초 이상), 48px 이상 큰 버튼,
# 천천히 0.85배·10초 뒤로·큰 자막, 끝까지 보면 처음만 별 1개·tv_seen·'배우기' 도장·직접 해 보기(옮긴 연습이면 새 화면), 영상이 없으면 그림 슬라이드
LAYOUT = """(()=>({ox:document.documentElement.scrollWidth-innerWidth,
  small:[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).map(e=>e.textContent.trim().slice(0,12))}))()"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"]); fails = []
    ctx = await b.new_context(viewport={"width": 360, "height": 800}); pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    async def layout(tag):
      v = await pg.evaluate(LAYOUT)
      if v["ox"] > 1 or v["small"]: fails.append(("넘침·작은 버튼", tag, v))
    async def to_end():
      await pg.evaluate("(()=>{const v=document.querySelector('[data-testid=tv-video]');v.currentTime=v.duration-0.3;v.play().catch(()=>{});})()"); await pg.wait_for_timeout(2500)
      if not await pg.locator("text=다 보셨어요").count():
        await pg.evaluate("document.querySelector('[data-testid=tv-video]')?.dispatchEvent(new Event('ended'))"); await pg.wait_for_timeout(600)
    await pg.goto(BASE_URL + "/new/learn"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.click("main a:has-text('안심이 TV')"); await pg.wait_for_timeout(900)
    if not pg.url.endswith("/new/tv"): fails.append(("TV 연결", pg.url))
    if await pg.locator("[data-ep]").count() != 5: fails.append(("v30: 목록 5편(사기 2편만)", await pg.locator("[data-ep]").count()))
    off = await pg.evaluate("[...document.querySelectorAll('[data-official]')].map(a=>[a.target,a.rel,a.href.startsWith('https://www.youtube.com/results?')])")
    if len(off) != 3 or any(t != "_blank" or "noopener" not in r or not y for t, r, y in off): fails.append(("공식 영상 연결", off))
    await layout("목록")
    # 영상 재생
    await pg.click("[data-ep=sms]"); await pg.wait_for_timeout(2000)
    st = await pg.evaluate("(()=>{const v=document.querySelector('[data-testid=tv-video]');return v&&{dur:v.duration,w:v.videoWidth,err:v.error&&v.error.code}})()")
    if not st or not st["dur"] or st["dur"] < 40 or st["w"] != 1920: fails.append(("영상 메타", st))
    for t in ("tv-back", "tv-toggle", "tv-slow"):
      bb = await pg.locator(f"[data-testid={t}]").bounding_box()
      if not bb or bb["height"] < 48: fails.append(("버튼 작음", t, bb))
    await pg.click("[data-testid=tv-slow]"); r = await pg.evaluate("document.querySelector('[data-testid=tv-video]').playbackRate")
    if abs(r - 0.85) > 0.01 or "보통 속도" not in await pg.inner_text("[data-testid=tv-slow]"): fails.append(("천천히", r))
    await pg.evaluate("document.querySelector('[data-testid=tv-video]').currentTime=30"); await pg.wait_for_timeout(300)
    await pg.click("[data-testid=tv-back]"); t = await pg.evaluate("document.querySelector('[data-testid=tv-video]').currentTime")
    if not (18 <= t <= 21): fails.append(("10초 뒤로", t))
    await pg.evaluate("(()=>{const v=document.querySelector('[data-testid=tv-video]');v.currentTime=12;v.play().catch(()=>{})})()"); await pg.wait_for_timeout(1200)
    cap = await pg.inner_text("[data-testid=tv-cap]")
    if len(cap.strip()) < 4: fails.append(("큰 자막", cap))
    if "출처:" not in await pg.inner_text("[data-testid=tv-source]"): fails.append(("출처", ""))
    await layout("재생"); await pg.screenshot(path=str(OUT / "react_tv_play.png"))
    await to_end()
    body = await pg.inner_text("main")
    if "다 보셨어요" not in body or "별 1개" not in body: fails.append(("끝 화면", body[:60]))
    d = await pg.evaluate("({seen:JSON.parse(localStorage.getItem('tv_seen')||'[]'), s:+localStorage.getItem('stars'), t:JSON.parse(localStorage.getItem('daily')).tasks.learn})")
    if d != {"seen": ["sms"], "s": 1, "t": True}: fails.append(("기록·별·도장", d))
    href = await pg.get_attribute("main a[aria-label='배운 대로 직접 해 보기']", "href")
    if href != "/new/smish": fails.append(("직접 해 보기", href))
    await layout("끝")
    # 다시 보기 → 끝까지 → 복습(별 그대로)
    await pg.click("main button:has-text('다시 보기')"); await pg.wait_for_timeout(1500); await to_end()
    if "복습 최고예요" not in await pg.inner_text("main") or await pg.evaluate("+localStorage.getItem('stars')") != 1: fails.append(("복습은 별 그대로", ""))
    await pg.click("main button:has-text('다른 영상')"); await pg.wait_for_timeout(700)
    if "봤어요" not in await pg.inner_text("[data-ep=sms]"): fails.append(("봤어요 표시", ""))
    # 영상을 못 불러오면 그림 슬라이드
    await ctx.route("**/static/video/**", lambda r: r.abort())
    await pg.click("[data-ep=script]"); await pg.wait_for_timeout(1500)
    if not await pg.locator("[data-testid=tv-slide]").count(): fails.append(("영상 실패 대체", ""))
    else:
      await layout("슬라이드"); await pg.screenshot(path=str(OUT / "react_tv_slides.png"))
      for _ in range(10):
        if await pg.locator("text=다 보셨어요").count(): break
        await pg.click("[data-testid=tv-next]"); await pg.wait_for_timeout(250)
      href = await pg.get_attribute("main a[aria-label='배운 대로 직접 해 보기']", "href")
      if href != "/new/scam/play?s=center": fails.append(("슬라이드 끝 → 직접 해 보기", href))
    # 기존 화면 바로가기는 안전망으로 남는다
    await ctx.unroute("**/static/video/**")
    await pg.goto(BASE_URL + "/?go=tv&nosw=1"); await pg.wait_for_timeout(1300)
    if not await pg.locator("[data-ep]").count(): fails.append(("기존 화면 안전망", ""))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S49", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
