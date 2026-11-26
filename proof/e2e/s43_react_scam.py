import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v25: React 사기 전화 막기 — 문자(링크 누르지 않기) → 모르는 전화(받지 않기 / 받고 끊기) → AI 통화(SSE) → 결과·보상(AC-04·06과 같은 규칙)
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE_URL + "/new/practice"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.click("text=사기 전화 막기"); await pg.wait_for_timeout(1200)
    if await pg.locator("main button:has-text('단계')").count() < 4: fails.append(("시나리오 목록", ""))
    # ① 받지 않기 경로
    await pg.click("text=AI 감독에게 맡기기"); await pg.wait_for_timeout(1500)
    await pg.click("text=지우기"); await pg.wait_for_timeout(1000)
    await pg.click("text=받지 않기"); await pg.wait_for_timeout(600)
    if not await pg.locator("text=받지 않아도 괜찮아요").count(): fails.append(("받지 않기 칭찬", ""))
    await pg.click("text=잘 알겠어요"); await pg.wait_for_timeout(800)
    s1 = await pg.evaluate("+localStorage.getItem('stars')")
    if s1 != 1: fails.append(("받지 않기 별", s1))
    # ② 받고 끊기 경로(SSE)
    await pg.click("main button:has-text('카드 배송')"); await pg.wait_for_timeout(1500)
    await pg.click("text=보호나라·공식 번호로 확인"); await pg.wait_for_timeout(1000)
    await pg.click("text=받기 >> nth=-1"); await pg.wait_for_timeout(2500)
    if not await pg.locator("text=단계 · 수법").count(): fails.append(("AI 통화 대사", ""))
    # v28: 끊기 버튼과 'AI 가상 대화' 표시는 스크롤해도 화면 안(아래 메뉴 위)에 있다
    await pg.evaluate("window.scrollTo(0, 0)"); await pg.wait_for_timeout(300)
    hv = await pg.evaluate("(()=>{const h=document.querySelector('[data-testid=hangup]').getBoundingClientRect(), n=document.querySelector('nav').getBoundingClientRect().top; return [h.top>=0, h.bottom<=n+1]})()")
    if hv != [True, True] or not await pg.locator("[data-testid=call-ai-notice]").count(): fails.append(("끊기·AI 표시 항상 보임", hv))
    for _ in range(6):
      if await pg.locator("text=다시 연습하기").count(): break
      await pg.click("text=끊고 직접 확인하기"); await pg.wait_for_timeout(2000)
    if not await pg.locator("text=사기를 막아 냈어요").count(): fails.append(("끊으면 통과", ""))
    await pg.screenshot(path=str(OUT / "react_scam_done.png"), full_page=True)
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), done:+localStorage.getItem('done_scam'), t:JSON.parse(localStorage.getItem('daily')).tasks.practice})")
    if d != {"s": 3, "done": 1, "t": True}: fails.append(("보상", d))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S43", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
