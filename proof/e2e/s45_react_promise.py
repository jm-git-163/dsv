import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v26: 안심 약속(AC-TR) — 걱정 5가지를 질문 그대로 적고 첫 마디로 답한다. 답은 처음부터 펼쳐져 있고(누르지 않아도 읽힘),
# 내 정보·AI 비서에서 한 번에 간다. 화면 넘침 0·누르기 44px 이상. 약속하지 않기로 한 말("질문은 저장되지 않아요" 류)은 없어야 한다.
WANT = {"money": ("진짜 돈이 나가나요", "아니요.", "연습"), "pii": ("주민번호나 비밀번호", "아니요.", "가리"), "unknown": ("아는 척", "아니요.", "1800-0096"),
        "caller": ("진짜 사람인가요", "아니요.", "가상 대화"), "record": ("어디에 남나요", "두 곳이에요.", "서버")}
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    for vw in (360, 430):
      pg = await b.new_page(viewport={"width": vw, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
      await pg.goto(BASE_URL + "/new/me"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(900)
      await pg.click("main a:has-text('안심 약속')"); await pg.wait_for_timeout(900)
      if not pg.url.endswith("/new/promise"): fails.append(("내 정보에서 연결", vw, pg.url))
      for k, (q, first, key) in WANT.items():
        t = await pg.inner_text(f"[data-testid=promise-{k}]") if await pg.locator(f"[data-testid=promise-{k}]").count() else ""
        if q not in t or key not in t: fails.append(("약속 내용", vw, k))
        elif first not in t or not t.index(q) < t.index(first) < t.index(key): fails.append(("첫 마디 순서", vw, k))
        elif not await pg.locator(f"[data-testid=promise-{k}]").is_visible(): fails.append(("펼쳐져 있지 않음", vw, k))
      body = await pg.inner_text("main")
      for banned in ("질문은 저장", "대화는 저장", "절대 안전"):
        if banned in body: fails.append(("약속하지 않기로 한 말", banned))
      ox = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
      small = await pg.evaluate("[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).length")
      if ox > 1 or small: fails.append(("넘침·작은 버튼", vw, ox, small))
      if "내 정보" not in await pg.inner_text("nav a:has(.text-coral)"): fails.append(("탭 표시", vw))
      if vw == 360: await pg.screenshot(path=str(OUT / "react_promise.png"), full_page=True)
      # AI 비서에서도 한 번에
      await pg.click("nav >> text=AI 비서"); await pg.wait_for_timeout(700)
      small = await pg.evaluate("[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).length")
      if small: fails.append(("AI 비서 작은 버튼", vw, small))
      await pg.click("main a[aria-label='안심 약속 5가지 보기']"); await pg.wait_for_timeout(800)
      if not pg.url.endswith("/new/promise"): fails.append(("AI 비서에서 연결", vw, pg.url))
      if errs: fails.append(("pageerror", vw, errs[:2]))
      await pg.close()
    await b.close()
    print("S45", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
