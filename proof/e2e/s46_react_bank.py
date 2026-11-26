import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, json, sys
from playwright.async_api import async_playwright
# v26: React 안심 송금(AC-BK·AC-CF) — 10단계 끝까지, 이름 비슷한 사람·50만 원 실수는 한글 금액으로 경고하고 '다음'을 막음,
# 돈 나가기 직전 확인 카드(받는 분·금액 숫자+한글·수수료, 취소/보내기), 가족 사칭 문자에서 '바로 보내기' → 보내기 버튼 없는 경고 카드,
# 비밀번호 칸은 숫자를 저장·전송하지 않음, 두 번 헤매면 정답만 또렷(AC-CN), 별·완료·도장은 기존 앱과 같은 키·규칙.
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    pg = await b.new_page(viewport={"width": 360, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    reqs = []; pg.on("request", lambda r: reqs.append(r.url))
    # v28: 미션이 매번 바뀌므로 점검은 0번 미션(손녀 김하늘 5만 원)으로 고정
    await pg.goto(BASE_URL + "/new/practice"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('mission','0')"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.click("main a:has-text('안심 송금 연습')"); await pg.wait_for_timeout(1000)
    if not pg.url.endswith("/new/bank"): fails.append(("React 화면으로 연결", pg.url))
    step = lambda: pg.locator("[data-target='true']").first.get_attribute("data-id")
    async def tap(sel): await pg.locator(sel).first.click(); await pg.wait_for_timeout(450)
    async def check_layout(tag):
      ox = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
      small = await pg.evaluate("[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).length")
      if ox > 1 or small: fails.append(("넘침·작은 버튼", tag, ox, small))
    async def card_readable(tag):   # 확인 카드: 안내 상자에 가리지 않고, 카드 맨 위(받는 분)와 마지막 버튼이 한 화면에 보인다
      await pg.wait_for_timeout(700)
      v = await pg.evaluate("""(()=>{const c=document.querySelector('[data-testid=confirm-card]').getBoundingClientRect(),
        bs=[...document.querySelectorAll('[data-testid=confirm-card] button')], last=bs[bs.length-1].getBoundingClientRect(),
        hd=document.querySelector('header').getBoundingClientRect().bottom, nv=document.querySelector('nav').getBoundingClientRect().top;
        return {top:Math.round(c.top-hd), btm:Math.round(nv-last.bottom), toast:document.querySelectorAll('[data-testid=toast]').length}})()""")
      if v["top"] < -2 or v["btm"] < 0 or v["toast"]: fails.append(("확인 카드가 한눈에 안 보임", tag, v))
    seen = set()
    for n in range(30):
      if await pg.locator("text=안심 송금 성공").count(): break
      await check_layout(n)
      if await pg.locator("[data-testid=pinpad]").count():
        before = await pg.evaluate("JSON.stringify(Object.entries(localStorage).sort())+JSON.stringify(Object.entries(sessionStorage).sort())"); r0 = len(reqs)
        for _ in range(6): await pg.click("[aria-label='숫자 7']"); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(400)
        after = await pg.evaluate("JSON.stringify(Object.entries(localStorage).sort())+JSON.stringify(Object.entries(sessionStorage).sort())")
        if before != after or any("/api/" in u for u in reqs[r0:]): fails.append(("비밀번호를 저장·전송함", reqs[r0:]))
        continue
      sid = await step()
      if sid == "send" and "spot" not in seen:      # 두 번 헤매면 정답만 또렷
        seen.add("spot"); await tap("[data-id=history]"); await tap("[data-id=history]")
        st = await pg.evaluate("({h:getComputedStyle(document.querySelector('[data-id=history]')).filter, s:getComputedStyle(document.querySelector('[data-id=send]')).filter})")
        if "grayscale" not in st["h"] or "grayscale" in st["s"]: fails.append(("정답만 또렷", st))
      if sid == "recent" and "who" not in seen:     # 이름 비슷한 사람
        seen.add("who"); await tap("[data-id=who-x]")
        if "김하늘" not in await pg.inner_text("[data-testid=toast]"): fails.append(("비슷한 이름 경고", ""))
      if sid == "amt" and "amt" not in seen:       # 50만 원 실수 → 한글 금액 경고 · 다음 막힘 → 지우기
        seen.add("amt"); await tap("[data-m='50']")
        ko = await pg.inner_text("[data-testid=amount-ko]")
        if "오십만" not in ko: fails.append(("한글 금액", ko))
        await tap("[data-id=next]")
        if not await pg.locator("[data-testid=amount]").count(): fails.append(("50만 원인데 다음으로 넘어감", ""))
        await pg.screenshot(path=str(OUT / "react_bank_50man.png"))
        await tap("[data-id=amt-clear]")
      if sid == "confirm":                          # 확인 카드
        card = await pg.inner_text("[data-testid=confirm-card]")
        for w in ("받는 분", "김하늘", "50,000원", "오만 원", "수수료", "0원"):
          if w not in card: fails.append(("확인 카드 내용", w))
        btns = await pg.locator("[data-testid=confirm-card] button").all_inner_texts()
        if [t.strip() for t in btns] != ["취소", "보내기"]: fails.append(("확인 카드 버튼", btns))
        await card_readable("송금"); await pg.screenshot(path=str(OUT / "react_bank_confirm.png"))
      if sid == "verify" and "scam" not in seen:    # 가족 사칭 문자 → 바로 보내기 → 경고 카드
        seen.add("scam"); await tap("[data-id=pay-scam]")
        card = await pg.inner_text("[data-testid=confirm-card]")
        for w in ("(주)안전상사", "2,000,000원", "이백만 원", "단골 말"):
          if w not in card: fails.append(("경고 카드 내용", w))
        btns = [t.strip() for t in await pg.locator("[data-testid=confirm-card] button").all_inner_texts()]
        if len(btns) != 1 or "원래 번호" not in btns[0]: fails.append(("경고 카드에 보내기 버튼", btns))
        await card_readable("사칭"); await pg.screenshot(path=str(OUT / "react_bank_scam.png"))
      await tap("[data-target='true']")
    body = await pg.inner_text("main")
    if "안심 송금 성공" not in body: fails.append(("끝까지 못 감", body[:60]))
    if "5번" not in body: fails.append(("다시 누른 횟수(거래내역 2·김하은·50만 원 다음·바로 보내기 = 5)", body[:200]))
    await check_layout("결과")
    await pg.screenshot(path=str(OUT / "react_bank_done.png"), full_page=True)
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), done:+localStorage.getItem('done_bank'), t:JSON.parse(localStorage.getItem('daily')).tasks.practice})")
    if d != {"s": 1, "done": 1, "t": True}: fails.append(("보상(도움 받기 별 1)", d))
    # 한 번 더 → 혼자 해보기(노란 테두리 없음), 1단계부터
    await tap("text=한 번 더")
    g = await pg.evaluate("localStorage.getItem('guided')")
    ring = await pg.evaluate("[...document.querySelectorAll('[data-target=true]')].map(e=>getComputedStyle(e).boxShadow).join('')")
    if g != "false" or "1 / 10" not in await pg.inner_text("main") or "rgb(244, 183, 64)" in ring: fails.append(("혼자 해보기로 다시", g, ring[:60]))
    # 기존 화면 바로가기(/?go=bank)는 안전망으로 남는다
    await pg.goto(BASE_URL + "/?go=bank&nosw=1"); await pg.wait_for_timeout(1500)
    if not await pg.locator("[data-id=app]").count(): fails.append(("기존 화면 안전망", ""))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S46", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
