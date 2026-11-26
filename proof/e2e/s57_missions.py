import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v28(AC-MS): 생활 연습은 할 때마다 미션이 바뀐다 — 카페 6가지·송금 3가지·택시 4가지 미션을 하나씩 고정해
# 노란 테두리(눌러야 할 곳)만 따라 끝까지 갈 수 있는지, 미션 문장이 화면 위에 그대로 보이는지 확인한다.
ALL = [("kiosk/play", "키오스크 주문 성공", ["아메리카노 1잔", "카페라떼 2잔", "유자차 1잔", "소금빵 2개", "레몬에이드 1잔", "디카페인 아메리카노 2잔"]),
       ("hospital", "병원 접수·수납 성공", ["정형외과", "내과", "안과"]),
       ("bank", "안심 송금 성공", ["오만 원", "십만 원", "삼만 원"]),
       ("taxi", "택시 부르기 성공", ["시민병원", "중앙시장", "기차역", "행복동 주민센터"])]
# 실행기 한 장면 180초 제한 때문에 나눠 돈다: s57 = 카페·병원, s58 = 송금·택시(같은 코드를 PART 로 고름)
PART = _os.getenv("S57_PART") or ("b" if _pl.Path(__file__).stem.startswith("s58") else "a")
CASES = ALL[:2] if PART == "a" else ALL[2:]


async def main():
  fails = []
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for path, done_word, heads in CASES:
      for i, want in enumerate(heads):
        pg = await (await b.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")).new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE_URL + "/new/practice")
        await pg.evaluate(f"localStorage.clear();localStorage.setItem('voice','false');localStorage.setItem('mission','{i}')")
        await pg.goto(BASE_URL + "/new/" + path); await pg.wait_for_timeout(1000)
        head = await pg.inner_text("main")
        if want not in head: fails.append((path, i, "미션 문장", want))
        for _ in range(40):
          if await pg.locator(f"text={done_word}").count(): break
          if await pg.locator("[data-testid=pinpad]").count() and await pg.locator("[data-testid=pinpad] button").count():
            t = pg.locator("[data-target='true']")
            if not await t.count():
              for _ in range(6): await pg.locator("[data-testid=pinpad] button").first.click()
              await pg.wait_for_timeout(500); continue
          t = pg.locator("[data-target='true']").first
          if not await t.count(): await pg.wait_for_timeout(1200); continue
          await t.click(); await pg.wait_for_timeout(450)
        if not await pg.locator(f"text={done_word}").count(): fails.append((path, i, "끝까지 못 감"))
        if errs: fails.append((path, i, "pageerror", errs[:1]))
        await pg.context.close()
    await b.close()
  print("S57" if PART == "a" else "S58", "PASS" if not fails else "FAIL", fails[:10])
  return 0 if not fails else 1

if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
