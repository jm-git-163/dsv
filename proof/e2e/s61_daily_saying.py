import asyncio, sys, pathlib, re, os as _os
from playwright.async_api import async_playwright
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
OUT = pathlib.Path(__file__).resolve().parents[1] / "e2e_out"; OUT.mkdir(exist_ok=True)
# v30: 홈 '오늘의 한마디' — 매일 하나(같은 날 같은 글) · [카톡으로 보내기]가 그림 파일(PNG)만 공유 창에 넘김(링크·주소 없음) ·
#      하루 처음 보내면 별 +1(두 번째는 없음) · 공유를 못 하는 기기는 그림 저장 · '다른 글' · 360px 넘침 없음 · 첫 실행 3문항 → 끝나면 카드가 보임
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    ctx = await b.new_context(viewport={"width": 360, "height": 800}, accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.goto(BASE_URL + "/new/"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(1000)
    # 첫 실행 3문항 → 시작하기
    if not await pg.locator("[data-testid=onboard]").count(): fails.append(("첫 실행 3문항", ""))
    if await pg.locator("[data-testid=saying]").count(): fails.append(("첫 실행 전에 카드가 보임", ""))
    await pg.fill("input[aria-label='부르실 이름']", "영희")
    for _ in range(3): await pg.click("[data-testid=onboard-next]"); await pg.wait_for_timeout(300)
    if await pg.evaluate("localStorage.getItem('alias')") != '"영희"' or not await pg.locator("[data-testid=saying]").count(): fails.append(("3문항 저장·카드", await pg.evaluate("localStorage.getItem('alias')")))
    t1 = await pg.inner_text("[data-testid=saying-text]")
    await pg.reload(); await pg.wait_for_timeout(900)
    if await pg.inner_text("[data-testid=saying-text]") != t1: fails.append(("같은 날 같은 글", ""))
    # 공유: navigator.share 가로채서 넘긴 내용 확인
    await pg.evaluate("""() => { window.__shared=[]; navigator.canShare=()=>true; navigator.share=async (d)=>{ window.__shared.push({title:d.title||'', text:d.text||'', url:d.url||'', files:(d.files||[]).map(f=>({name:f.name,type:f.type,size:f.size}))}); }; }""")
    await pg.evaluate("localStorage.setItem('stars','0')")
    await pg.click("[data-testid=saying-share]"); await pg.wait_for_timeout(1800)
    sh = await pg.evaluate("window.__shared")
    if len(sh) != 1 or not sh[0]["files"] or sh[0]["files"][0]["type"] != "image/png" or sh[0]["files"][0]["size"] < 50000: fails.append(("그림 공유", sh))
    elif sh[0]["url"] or re.search(r"https?://|www\.", sh[0]["text"] + sh[0]["title"]): fails.append(("링크가 실림", sh[0]))
    if await pg.evaluate("+localStorage.getItem('stars')") != 1: fails.append(("첫 공유 별 +1", await pg.evaluate("localStorage.getItem('stars')")))
    await pg.click("[data-testid=saying-share]"); await pg.wait_for_timeout(1500)
    if await pg.evaluate("+localStorage.getItem('stars')") != 1: fails.append(("두 번째는 별 없음", ""))
    # 다른 글
    await pg.click("[data-testid=saying-next]"); await pg.wait_for_timeout(300)
    if await pg.inner_text("[data-testid=saying-text]") == t1: fails.append(("다른 글", ""))
    # 그림 저장(공유 못 하는 기기)
    async with pg.expect_download() as d: await pg.click("[data-testid=saying-save]")
    dl = await d.value
    if not dl.suggested_filename.endswith(".png"): fails.append(("그림 저장", dl.suggested_filename))
    else: await dl.save_as(str(OUT / "daily_saying.png"))
    ox = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    small = await pg.evaluate("[...document.querySelectorAll('[data-testid=saying] button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).length")
    if ox > 1 or small: fails.append(("넘침·작은 버튼", ox, small))
    await pg.locator("[data-testid=saying]").screenshot(path=str(OUT / "daily_saying_card.png"))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S61", "PASS" if not fails else "FAIL", fails); sys.exit(1 if fails else 0)
asyncio.run(main())
