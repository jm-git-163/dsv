import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v25: 새 React 앱(/new) — 하단 탭 5개 이동, 화면 넘침 없음, 별·이름 공유. v26: 메뉴는 모두 React 화면(기존 앱 /?go=… 는 안전망)
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    fails = []
    for vw in (360, 390, 430):
      pg = await b.new_page(viewport={"width": vw, "height": 800}); errs = []
      pg.on("pageerror", lambda e: errs.append(str(e)))
      await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
      await pg.goto(BASE_URL + "/new/"); await pg.evaluate("localStorage.setItem('voice','false');localStorage.setItem('alias',JSON.stringify('영희'));localStorage.setItem('stars','12')"); await pg.reload(); await pg.wait_for_timeout(1200)
      if "영희님" not in await pg.inner_text("main"): fails.append(("이름 공유", vw))
      for tab, want in [("연습", "실전처럼 연습"), ("배우기", "배움 교실"), ("AI 비서", "무엇을 도와드릴까요"), ("내 정보", "글자 크기"), ("홈", "오늘의 3가지")]:
        await pg.click(f"nav >> text={tab}"); await pg.wait_for_timeout(700)
        if want not in await pg.inner_text("main"): fails.append(("탭", vw, tab))
        ox = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
        if ox > 1: fails.append(("가로 넘침", vw, tab, ox))
        small = await pg.evaluate("[...document.querySelectorAll('main a, main button, nav a')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).length")
        if small: fails.append(("누르기 작은 버튼", vw, tab, small))
      if vw == 390: await pg.screenshot(path=str(OUT / "react_home.png"))
      # v26: 모든 화면을 React로 옮김 → 홈·연습·배우기·내 정보 메뉴에 기존 앱 바로가기(/?go=)가 없어야 한다(기존 앱은 주소로만 여는 안전망)
      for tab in ("홈", "연습", "배우기", "내 정보"):
        await pg.click(f"nav >> text={tab}"); await pg.wait_for_timeout(600)
        old = await pg.evaluate("[...document.querySelectorAll('main a[href^=\"/?go=\"]')].map(a=>a.getAttribute('href'))")
        if old: fails.append(("메뉴에 기존 화면 연결", vw, tab, old))
      await pg.click("nav >> text=내 정보"); await pg.wait_for_timeout(600); await pg.click("text=아주 크게"); await pg.wait_for_timeout(200)
      z = await pg.evaluate("localStorage.getItem('zoom')")
      if z != "1.3": fails.append(("글자 크기 저장", z))
      if errs: fails.append(("pageerror", vw, errs[:2]))
      await pg.close()
    # 기존 앱의 AI 비서 바로가기(질문 넣어 열기)
    pg = await b.new_page(viewport={"width": 390, "height": 844})
    await pg.goto(BASE_URL + "/?go=" + "ask:카톡 글씨가 작아요" + "&nosw=1"); await pg.wait_for_timeout(1500)
    if "카톡 글씨가 작아요" not in await pg.inner_text("#app"): fails.append(("질문 바로가기", ""))
    # 직접 쓴 질문은 주소에 싣지 않고 넘긴다(AC-PV): 새 대화 화면 주소에는 질문이 없고, 질문은 화면에 보이며 본문(POST)으로 간다
    sent = []; pg.on("request", lambda r: sent.append((r.method, r.url, r.post_data or "")) if "/api/helper/ask" in r.url else None)
    await pg.goto(BASE_URL + "/new/assistant"); await pg.evaluate("localStorage.setItem('voice','false')"); await pg.wait_for_timeout(900)
    await pg.fill("main input[aria-label='질문 입력']", "통화 녹음하고 싶어요"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(3000)
    if not pg.url.endswith("/new/assistant/chat") or "%ED%86%B5" in pg.url: fails.append(("질문이 화면 주소에 실림", pg.url))
    if "통화 녹음하고 싶어요" not in await pg.inner_text("[data-testid=chat]"): fails.append(("질문 넘기기", ""))
    if not sent or any(m != "POST" or "?" in u or "통화 녹음" not in d for m, u, d in sent): fails.append(("질문 전송 방식", [(m, u) for m, u, _ in sent]))
    await b.close()
    print("S42", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
