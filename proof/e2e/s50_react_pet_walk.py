import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, json, sys
from playwright.async_api import async_playwright
# v26: React 반려동물·꿈결 산책(AC-PR·AC-P1·AC-PF·AC-PA)
# ① 처음이면 고르기(15종·7묶음, 360px 넘침 0) → 이름 짓기 → 밥 주기 연출(먹는 그림 → 배부름 +30, 약 4초) → (v30 옷장 없음) → 재롱(처음만 별 1개, 앵무새 말 따라하기)
#    → 간식(위험 음식 없음, 별 차감) → 사진 저장 → '돌보기' 도장. 옛/깨진 저장값으로도 오류 없이 열림
# ② 산책: 기존 게임 그대로(쉼터 3곳) → 완주 보상(별 2+α·'돌보기'(v30: 게임은 실제 걷기 분에 안 더함)·반려동물 기분 +15)
LAYOUT = """(()=>({ox:document.documentElement.scrollWidth-innerWidth,
  small:[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).map(e=>e.textContent.trim().slice(0,12))}))()"""
DANGER = ("포도", "초콜릿", "양파", "아보카도", "백합")
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    ctx = await b.new_context(viewport={"width": 360, "height": 800}, accept_downloads=True); pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    async def layout(tag):
      v = await pg.evaluate(LAYOUT)
      if v["ox"] > 1 or v["small"]: fails.append(("넘침·작은 버튼", tag, v))
    pet = lambda: pg.evaluate("JSON.parse(localStorage.getItem('pet'))")
    stars = lambda: pg.evaluate("+localStorage.getItem('stars')")
    await pg.goto(BASE_URL + "/new/practice"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('stars','20')"); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.click("main a:has-text('반려동물 친구')"); await pg.wait_for_timeout(1500)
    if "/new/pet/pick" not in pg.url: fails.append(("처음이면 고르기", pg.url))
    if await pg.locator("[data-pet]").count() != 15 or await pg.locator("main h2").count() != 7: fails.append(("15종·7묶음", await pg.locator("[data-pet]").count()))
    await layout("고르기"); await pg.screenshot(path=str(OUT / "react_pet_pick.png"), full_page=True)
    await pg.click("[data-pet=budgie]"); await pg.wait_for_timeout(500)
    await pg.fill("input[aria-label='반려동물 이름']", "초롱이"); await pg.click("text=이 친구로 할래요"); await pg.wait_for_timeout(1200)
    if not pg.url.endswith("/new/pet") or (await pet())["kind"] != "budgie" or "초롱이" not in await pg.inner_text("main"): fails.append(("이름 짓기", pg.url))
    await layout("돌보기")
    # 밥 주기 연출
    h0 = (await pet())["hunger"]
    await pg.click("[data-act=feed]"); await pg.wait_for_timeout(500)
    if not await pg.locator("[data-testid=pet-bowl]").count(): fails.append(("밥그릇", ""))
    await pg.wait_for_timeout(1300)
    eat = await pg.evaluate("[...document.querySelectorAll('[data-testid=pet-stage] img')].some(i=>/_eat\\./.test(i.src))")
    if not eat: fails.append(("먹는 그림", ""))
    await pg.screenshot(path=str(OUT / "react_pet_feed.png"))
    await pg.wait_for_timeout(3000)
    h1 = (await pet())["hunger"]
    if not (min(100, h0 + 30) - 1 <= h1 <= min(100, h0 + 30) + 0.5): fails.append(("배부름 +30", h0, h1))
    if "배불러요" not in await pg.inner_text("[data-testid=pet-line]"): fails.append(("밥 먹고 한마디", ""))
    # v30 옷장: 옷 입은 3D 그림 한 벌로 통째로 바꿔 끼운다(코드 그림 SVG 없음). 한복 조끼 별 3개 → 입기 → 벗기 → 다시 입기(무료)
    await pg.evaluate("localStorage.setItem('stars','18')")
    await pg.click("[data-tab=closet]"); await pg.wait_for_timeout(400)
    await pg.click("[data-outfit=hanbok]"); await pg.wait_for_timeout(600)
    src = await pg.evaluate("document.querySelector('[data-testid=pet-stage] img')?.getAttribute('src') || ''")
    if await stars() != 15 or (await pet()).get("outfit") != "hanbok" or "budgie-hanbok_" not in src: fails.append(("옷장 한복", await stars(), src))
    if await pg.locator("[data-testid=pet-stage] svg.puppy").count(): fails.append(("코드 그림(SVG)이 보임", ""))
    await layout("옷장"); await pg.screenshot(path=str(OUT / "react_pet_closet.png"))
    await pg.click("[data-outfit=hanbok]"); await pg.wait_for_timeout(400); await pg.click("[data-outfit=hanbok]"); await pg.wait_for_timeout(400)
    if await stars() != 15 or (await pet()).get("outfit") != "hanbok": fails.append(("다시 입기는 무료", await stars()))
    # 재롱: 말 따라하기(처음 별 1개)
    await pg.click("[data-tab=trick]"); await pg.wait_for_timeout(400); await pg.click("[data-trick='1']"); await pg.wait_for_timeout(500)
    await pg.fill("input[aria-label='가르칠 말']", "영희님 사랑해요"); await pg.click("text=따라 해 봐!"); await pg.wait_for_timeout(900)
    if "영희님 사랑해요" not in await pg.inner_text("[data-testid=pet-line]") or await stars() != 14: fails.append(("말 따라하기", await stars()))
    await pg.click("[data-trick='0']"); await pg.wait_for_timeout(400); await pg.click("[data-trick='0']"); await pg.wait_for_timeout(400)
    learned = (await pet())["learned"]
    if await stars() != 13 or sorted(learned) != ["bird0", "bird1"]: fails.append(("재롱은 처음만 별", await stars(), learned))
    # 간식: 위험 음식 없음, 별 차감
    await pg.click("[data-tab=snack]"); await pg.wait_for_timeout(400)
    names = await pg.locator("[data-snack]").all_inner_texts()
    if any(d in " ".join(names) for d in DANGER): fails.append(("위험 음식", names))
    await pg.click("[data-snack='3']"); await pg.wait_for_timeout(500)
    if await stars() != 11: fails.append(("간식 별", await stars()))
    await layout("간식")
    # 사진
    async with pg.expect_download() as d: await pg.click("text=사진 찍기")
    dl = await d.value
    if not dl.suggested_filename.endswith(".png"): fails.append(("사진", dl.suggested_filename))
    if not await pg.evaluate("JSON.parse(localStorage.getItem('daily')).tasks.pet"): fails.append(("돌보기 도장", ""))
    # 옛/깨진 저장값
    for bad in ['"garbage"', '{"kind":"cream","hunger":"abc","days":"x","wear":null}', '{"kind":"nope","name":7}']:
      await pg.evaluate(f"localStorage.setItem('pet', {json.dumps(bad)})"); await pg.goto(BASE_URL + "/new/pet"); await pg.wait_for_timeout(1000)
      ok = await pg.locator("[data-meter=hunger] [data-value]").count() or "/pet/pick" in pg.url
      if not ok: fails.append(("깨진 저장값", bad))
    # ② 산책 게임
    await pg.evaluate("localStorage.setItem('pet',JSON.stringify({kind:'bunny',name:'토순이',joy:40}));localStorage.setItem('stars','0')")
    await pg.goto(BASE_URL + "/new/practice"); await pg.wait_for_timeout(800)
    await pg.click("main a:has-text('꿈결 산책 게임')"); await pg.wait_for_timeout(1500)
    if not pg.url.endswith("/new/walk") or not await pg.locator("#wgC").count(): fails.append(("산책 게임 열기", pg.url))
    await layout("산책")
    await pg.click("#wgSlow"); stops = 0
    for k in range(420):
      if await pg.locator("text=산책 완주").count(): break
      if await pg.locator("#wgCard:not([hidden])").count():
        if stops == 0: await pg.screenshot(path=str(OUT / "react_walk_stop.png"))
        if await pg.locator("#wgCard [data-a]").count(): await pg.click("#wgCard [data-a] >> nth=0"); stops += 1
        elif await pg.locator("#wgStep").count():
          for _ in range(10): await pg.click("#wgStep"); await pg.wait_for_timeout(30)
          stops += 1
        elif await pg.locator("#wgRead").count(): await pg.click("#wgRead"); stops += 1
        await pg.wait_for_timeout(200)
        if await pg.locator("#wgGo").count(): await pg.click("#wgGo")
        continue
      if k == 6: await pg.screenshot(path=str(OUT / "react_walk_play.png"))
      try: await pg.click("#wgJ", timeout=1500)   # 쉼터 카드가 막 떠서 '폴짝' 버튼이 숨겨졌으면 다음 바퀴에 카드를 처리한다
      except Exception: pass
      await pg.wait_for_timeout(450)
    if stops != 3: fails.append(("쉼터 수", stops))
    if not await pg.locator("text=산책 완주").count(): fails.append(("완주 화면", ""))
    d = await pg.evaluate("({s:+localStorage.getItem('stars'), m:JSON.parse(localStorage.getItem('move')||'{}').walk, t:JSON.parse(localStorage.getItem('daily')).tasks.pet, j:JSON.parse(localStorage.getItem('pet')).joy})")
    if d["s"] < 2 or d["m"] not in (None, 0) or not d["t"] or d["j"] < 55: fails.append(("산책 보상", d))
    if "토순이가 아주 신났어요" not in await pg.inner_text("main"): fails.append(("반려동물 한마디", ""))
    await layout("완주"); await pg.screenshot(path=str(OUT / "react_walk_done.png"))
    # 기존 화면 바로가기는 안전망으로 남는다
    for go, sel in (("pet", ".petstage, .petcard"), ("walk", "#wgC")):
      await pg.goto(BASE_URL + f"/?go={go}&nosw=1"); await pg.wait_for_timeout(1500)
      if not await pg.locator(sel).count(): fails.append(("기존 화면 안전망", go))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S50", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
