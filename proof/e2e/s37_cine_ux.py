import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v21 영상 기법 적용: ① 같은 단계에서 두 번 헤매면 정답 버튼만 또렷(랙 포커스+셀렉티브 컬러), 맞히면 해제
# ② 사기 문자 정답 뒤 수상한 부분 형광 표시 ③ 화면 전환 디졸브 ④ 장면 그림 달리 인 ⑤ 움직임 줄이기면 모두 꺼짐
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []; fails = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
    await pg.goto(BASE_URL + "/?audit=1"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false');localStorage.setItem('guided','true')"); await pg.reload(); await pg.wait_for_timeout(900)
    # ① 키오스크: 정답이 아닌 버튼 두 번 → 스포트라이트
    await pg.evaluate("__dsv.kiosk(false)"); await pg.wait_for_timeout(1200)
    await pg.evaluate("document.querySelector('[data-id].target')?.click()"); await pg.wait_for_timeout(900)
    tgt = await pg.evaluate("document.querySelector('[data-id].target')?.dataset.id")
    wrong = await pg.evaluate("[...document.querySelectorAll('[data-id]')].filter(b=>!b.classList.contains('target')&&b.offsetParent).map(b=>b.dataset.id)")
    if not tgt or not wrong: fails.append(("kiosk 대상 없음", tgt, wrong[:3]))
    else:
      for _ in range(2):
        await pg.evaluate(f"document.querySelector('[data-id=\"{wrong[0]}\"]').click()"); await pg.wait_for_timeout(250)
      st = await pg.evaluate("({on:document.body.classList.contains('spot-on'), spot:[...document.querySelectorAll('.spot')].map(b=>b.dataset.id), dim:getComputedStyle(document.querySelector('[data-id]:not(.spot)')).filter})")
      await pg.screenshot(path=str(OUT / "spotlight.png"))
      if not st["on"] or tgt not in st["spot"] or "grayscale" not in st["dim"]: fails.append(("spotlight", st))
      await pg.evaluate(f"document.querySelector('[data-id=\"{tgt}\"]').click()"); await pg.wait_for_timeout(400)
      if await pg.evaluate("document.body.classList.contains('spot-on')"): fails.append("spotlight 해제 안 됨")
    # 다른 화면으로 가면 스포트라이트 흔적 없음
    await pg.evaluate("__dsv.home()"); await pg.wait_for_timeout(500)
    if await pg.evaluate("document.body.classList.contains('spot-on')"): fails.append("홈에 spot-on 남음")
    if not await pg.evaluate("document.querySelector('#app').classList.contains('dz')"): fails.append("디졸브 없음")
    # ② 문자 퀴즈: 사기 문자 정답 뒤 형광
    await pg.evaluate("__dsv.smishQuiz()"); await pg.wait_for_timeout(1200); seen_fake = False
    for _ in range(10):
      await pg.click(".sq[data-f='1']"); await pg.wait_for_timeout(300)
      fb = await pg.inner_text("#sf")
      if "사기 문자예요" in fb:
        n = await pg.evaluate("document.querySelectorAll('.bubble.flagged mark.flag').length"); seen_fake = True
        if n < 1: fails.append(("형광 없음", await pg.inner_text('.sms .bubble')))
        await pg.screenshot(path=str(OUT / "smish_flag.png")); break
      await pg.click("#sn"); await pg.wait_for_timeout(300)
    if not seen_fake: fails.append("사기 문자를 못 만남")
    # ④ 장면 그림 달리 인
    await pg.evaluate("__dsv.classroom()"); await pg.wait_for_timeout(1500)
    an = await pg.evaluate("getComputedStyle(document.querySelector('img.scene')).animationName")
    if an != "dolly": fails.append(("dolly", an))
    # ⑤ 움직임 줄이기
    ctx = await b.new_context(reduced_motion="reduce", viewport={"width": 390, "height": 844}); p2 = await ctx.new_page()
    await p2.goto(BASE_URL + "/?audit=1"); await p2.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false')"); await p2.reload(); await p2.wait_for_timeout(800)
    await p2.evaluate("__dsv.classroom()"); await p2.wait_for_timeout(1200)
    an2 = await p2.evaluate("getComputedStyle(document.querySelector('img.scene')).animationName")
    if an2 not in ("none", ""): fails.append(("reduce 무시", an2))
    print("fails", fails, "errors", errs); sys.exit(0 if not fails and not errs else 1)
asyncio.run(main())
