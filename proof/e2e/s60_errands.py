import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v29(AC-ER) 심부름 1단계: 카페 미션 6~13 — 결제 5종(IC 꽂기·카드 대기·휴대폰 바코드·교환권·현금→직원 호출)과
# 돌발 5종(품절·사이즈 업 권유·잘못 담음·포인트 적립·오류). 노란 테두리만 따라 끝까지 가고, 틀린 버튼을 한 번 눌러 이유가 나오는지,
# 개인정보 입력 칸이 없는지, 결과에 '오늘 배운 것'이 나오는지 본다.
CASES = {  # 미션 번호: (심부름 카드에 꼭 있는 말, 한 번 눌러 볼 틀린 버튼, 그때 안내에 있어야 할 말, 지나가야 할 화면 표시)
  6: ("카드를 단말기에 대서", "upsell-yes", "아니요", "사이즈를 크게"),
  7: ("없으면", "citron", "품절", "품절"),
  8: ("교환권", "points-join", "개인정보", "포인트를 적립"),
  9: ("현금으로", "card", "현금으로", "현금을 받지 않아요"),
  10: ("카드를 꽂아서", None, None, "또 담긴 것"),
  11: ("카드를 단말기에 대서", "error-retry", "카운터", "결제 오류"),
  12: ("휴대폰 바코드로", "insert", None, "비밀번호는 내 휴대폰에서만"),
  13: ("교환권", None, None, "또 담긴 것"),
}


async def main():
  fails = []
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for i, (card, wrong, why, screen) in CASES.items():
      pg = await (await b.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")).new_page()
      errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
      await pg.goto(BASE_URL + "/new/practice")
      await pg.evaluate(f"localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('mission','{i}')")
      await pg.goto(BASE_URL + "/new/kiosk/play"); await pg.wait_for_timeout(900)
      if card not in await pg.inner_text("[data-testid=errand-card]"): fails.append((i, "심부름 카드", card))
      seen_screen, tried = False, False
      for _ in range(40):
        if await pg.locator("text=키오스크 주문 성공").count(): break
        body = await pg.inner_text("[data-testid=cafe-kiosk]")
        if screen in body: seen_screen = True
        if wrong and not tried and await pg.locator(f"[data-id='{wrong}']").count():
          tried = True; await pg.locator(f"[data-id='{wrong}']").first.click(); await pg.wait_for_timeout(350)
          if why:
            t = await pg.inner_text("[data-testid=toast]") if await pg.locator("[data-testid=toast]").count() else ""
            if why not in t: fails.append((i, "틀렸을 때 이유", wrong, t[:50]))
        t = pg.locator("[data-target='true']").first
        if not await t.count(): fails.append((i, "누를 곳 없음")); break
        await t.click(); await pg.wait_for_timeout(420)
      if not await pg.locator("text=키오스크 주문 성공").count(): fails.append((i, "끝까지 못 감"))
      if not seen_screen: fails.append((i, "돌발·결제 화면", screen))
      if "오늘 배운 것" not in await pg.inner_text("main"): fails.append((i, "오늘 배운 것"))
      if await pg.locator("input[type=tel], input[inputmode=numeric]").count(): fails.append((i, "번호 입력 칸이 있음"))
      if i == 10: await pg.screenshot(path=str(OUT / "errand_done.png"), full_page=True)
      if errs: fails.append((i, "pageerror", errs[:1]))
      await pg.context.close()
    # 아무 때나 '직원 호출' = 칭찬(벌점 없음)
    pg = await (await b.new_context(viewport={"width": 390, "height": 844})).new_page()
    await pg.goto(BASE_URL + "/new/practice"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('mission','0')")
    await pg.goto(BASE_URL + "/new/kiosk/play"); await pg.wait_for_timeout(800)
    await pg.click("[data-testid=staff-call]"); await pg.wait_for_timeout(300)
    if "물어봐도 돼요" not in await pg.inner_text("[data-testid=toast]"): fails.append(("카운터에 묻기 칭찬", ""))
    # 결과의 경계 문장(가게 결제 vs 남이 시킨 결제) — 심부름 미션 하나 끝까지
    await pg.evaluate("localStorage.setItem('mission','8')"); await pg.goto(BASE_URL + "/new/kiosk/play"); await pg.wait_for_timeout(800)
    for _ in range(30):
      if await pg.locator("text=키오스크 주문 성공").count(): break
      await pg.locator("[data-target='true']").first.click(); await pg.wait_for_timeout(400)
    if "남이 시킨 결제" not in await pg.inner_text("main"): fails.append(("경계 문장", ""))
    await b.close()
  print("S60", "PASS" if not fails else "FAIL", fails[:12])
  return 0 if not fails else 1

if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
