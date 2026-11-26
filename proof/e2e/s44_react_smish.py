import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, re, sys
from playwright.async_api import async_playwright
# v26: React 진짜? 가짜? 문자 — 5문제(v30), 사기 문자에 답하면 수상한 부분 형광(AC-FL), 결과에 '링크 안 누르기 → 가족에게 확인 → 112'와
# 가족에게 보낼 말 복사, 별(8개 이상 2개·아니면 1개)·오늘의 연습 도장은 기존 앱과 같은 규칙. 다시 하기로 새 판이 시작된다.
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    ctx = await b.new_context(viewport={"width": 360, "height": 800}, permissions=["clipboard-read", "clipboard-write"])
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE_URL + "/new/practice"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.click("text=진짜? 가짜? 문자"); await pg.wait_for_timeout(1200)
    if not pg.url.endswith("/new/smish"): fails.append(("React 화면으로 연결", pg.url))
    if "1 / 5" not in await pg.inner_text("main"): fails.append(("진행 표시", ""))
    score = 0; flagged = 0
    for n in range(5):
      if await pg.locator("[data-testid=sms-bubble] mark").count(): fails.append(("답하기 전 형광", n))
      ox = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
      small = await pg.evaluate("[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).length")
      if ox > 1 or small: fails.append(("넘침·작은 버튼", n, ox, small))
      await pg.click("text=사기 같아요"); await pg.wait_for_timeout(350)
      fb = await pg.inner_text("main [role=status]")
      if "사기 문자예요" in fb:
        score += 1
        if await pg.locator("[data-testid=sms-bubble] mark").count() < 1: fails.append(("형광 없음", await pg.inner_text("[data-testid=sms-bubble]")))
        elif not flagged: flagged = 1; await pg.screenshot(path=str(OUT / "react_smish_flag.png"))
      elif "안내 문자예요" not in fb: fails.append(("피드백", fb[:40]))
      elif await pg.locator("[data-testid=sms-bubble] mark").count(): fails.append(("괜찮은 문자에 형광", n))
      if await pg.locator("text=사기 같아요").count(): fails.append(("답한 뒤 다시 고르기", n))
      await pg.wait_for_timeout(500)  # 설명·다음 버튼이 아래 메뉴에 가리지 않게 화면이 올라온다
      gap = await pg.evaluate("document.querySelector('nav').getBoundingClientRect().top - [...document.querySelectorAll('main button')].find(b=>b.textContent.includes('다음')).getBoundingClientRect().bottom")
      if gap < 0: fails.append(("다음 버튼이 메뉴에 가림", n, gap))
      await pg.click("main button:has-text('다음')"); await pg.wait_for_timeout(450)
    if not flagged: fails.append(("사기 문자를 못 만남", ""))
    body = await pg.inner_text("main")
    if f"5개 중 {score}개 맞혔어요" not in body: fails.append(("점수", score, body[:40]))
    for want in ("링크는 누르지 않아요", "가족에게", "112"):
      if want not in body: fails.append(("결과 안내", want))
    if not (body.index("링크는 누르지 않아요") < body.index("이거 진짜야") < body.index("112")): fails.append(("안내 순서", ""))
    stars = 2 if score >= 4 else 1
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), t:JSON.parse(localStorage.getItem('daily')).tasks.practice})")
    if d != {"s": stars, "t": True}: fails.append(("보상", d, score))
    await pg.click("text=가족에게 보낼 말 복사하기"); await pg.wait_for_timeout(400)
    clip = await pg.evaluate("navigator.clipboard.readText().catch(()=>'')")
    if "링크는 안 눌렀어" not in clip or "복사했어요" not in await pg.inner_text("main"): fails.append(("가족에게 보낼 말 복사", clip[:30]))
    ox = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    small = await pg.evaluate("[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).length")
    if ox > 1 or small: fails.append(("결과 넘침·작은 버튼", ox, small))
    await pg.screenshot(path=str(OUT / "react_smish_done.png"), full_page=True)
    # 다시 하기 → 새 판(1번부터), 별은 판이 끝날 때만 쌓인다
    await pg.click("text=다시 하기"); await pg.wait_for_timeout(600)
    if "1 / 5" not in await pg.inner_text("main") or await pg.evaluate("+localStorage.getItem('stars')") != stars: fails.append(("다시 하기", ""))
    # v30: 홈에는 문자 퀴즈가 없고(사기 연습은 연습 탭 '사기 예방' 한 곳), 연습 탭에서는 React 화면으로. 기존 화면 바로가기(/?go=smish)는 안전망으로 남는다
    await pg.goto(BASE_URL + "/new/"); await pg.wait_for_timeout(900)
    hrefs = await pg.evaluate("[...document.querySelectorAll('main a')].map(a=>a.getAttribute('href')).filter(h=>/smish|scam/.test(h||''))")
    if hrefs: fails.append(("v30: 홈에 사기 연습이 남음", hrefs))
    await pg.goto(BASE_URL + "/new/practice"); await pg.wait_for_timeout(900)
    hrefs = await pg.evaluate("[...document.querySelectorAll('main a')].map(a=>a.getAttribute('href')).filter(h=>/smish/.test(h||''))")
    if not hrefs or any(not re.fullmatch(r"/new/smish", h) for h in hrefs): fails.append(("연습 탭 연결", hrefs))
    await pg.goto(BASE_URL + "/?go=smish&nosw=1"); await pg.wait_for_timeout(1500)
    if not await pg.locator(".sq").count(): fails.append(("기존 화면 안전망", ""))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S44", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
