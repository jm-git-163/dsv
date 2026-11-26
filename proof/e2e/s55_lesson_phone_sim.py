import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v27-3: 배움 교실 '휴대폰 따라 하기'(AC-PS) — 스마트폰 기초 10강의 모든 단계를 갤럭시·아이폰으로 실제처럼 눌러(탭·숫자판·막대·밀기·쓸어내리기·길게 누르기) 끝까지 간다.
# - 매 장면: 반짝이는 곳이 화면 안(앱 아래 메뉴에 안 가림), 손가락으로 누를 만한 크기
# - 가르치는 오답: 가짜 은행 앱·1234 비밀번호·기관과 다른 QR 주소를 누르면 그 이유를 말해 주고 넘어가지 않는다
DEVS = ("galaxy",)   # 아이폰 화면은 s56(같은 점검)
LESSONS = ["s_call", "s_font", "s_sms", "s_kakao", "s_wifi", "s_photo", "s_app", "s_lock", "l_qr", "l_map"]
async def act(pg, t):
  g = await t.get_attribute("data-gesture")
  if not g: await t.click(); return
  b = await t.bounding_box(); x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
  await pg.mouse.move(x, y); await pg.mouse.down()
  if g == "long": await pg.wait_for_timeout(800)
  else:
    dx, dy = {"swipe-right": (90, 0), "swipe-up": (0, -90), "swipe-any": (70, -60), "pull-down": (0, 90)}[g]
    for k in range(1, 9): await pg.mouse.move(x + dx * k / 8, y + dy * k / 8); await pg.wait_for_timeout(16)
  await pg.mouse.up()
async def main():
  fails = []
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for dev in DEVS:
      # 움직임 줄이기: 스크롤이 즉시 끝나 기다림이 짧다(실행기 한 장면 180초 제한)
      ctx = await b.new_context(viewport={"width": 375, "height": 812}, reduced_motion="reduce")
      pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
      await pg.goto(BASE_URL + "/new/classroom")
      await pg.evaluate(f"localStorage.clear(); localStorage.setItem('voice','false'); localStorage.setItem('device', JSON.stringify('{dev}'))")
      d = await pg.evaluate("fetch('/api/learn').then(r=>r.json())")
      for lid in LESSONS:
        cid = next(c["id"] for c in d["courses"] if lid in c["lessons"]); n = len(d["lessons"][lid]["steps"])
        await pg.goto(f"{BASE_URL}/new/classroom/{cid}/{lid}"); await pg.wait_for_timeout(1000)
        for st in range(n):
          sim = pg.locator("[data-testid=phone-sim]")
          if not await sim.count(): fails.append((dev, lid, st + 1, "휴대폰 화면 없음"))
          else:
            k = 0; last = None
            while k < 40 and not await pg.locator("[data-testid=phone-sim][data-done]").count():
              sc_now = await sim.get_attribute("data-scene")
              await pg.wait_for_timeout(850 if sc_now != last else 220); last = sc_now   # 장면이 바뀌었을 때만 자리 잡기를 기다림(숫자판은 짧게)
              if await pg.locator("[data-testid=sim-slider]").count():
                await pg.locator("[data-testid=sim-slider]").focus()
                for _ in range(5): await pg.keyboard.press("ArrowRight")
                k += 1; continue
              t = pg.locator("[data-testid=phone-sim] [data-target]").first
              if not await t.count(): fails.append((dev, lid, st + 1, "누를 곳 없음")); break
              v = await t.evaluate("e=>{const r=e.getBoundingClientRect(), nv=document.querySelector('nav').getBoundingClientRect().top; return [r.top, r.bottom, nv, r.width, r.height]}")
              if v[0] < 0 or v[1] > v[2]: fails.append((dev, lid, st + 1, "누를 곳이 가려짐", await t.get_attribute("data-sim")))
              if v[3] < 34 or v[4] < 30: fails.append((dev, lid, st + 1, "누를 곳이 작음", await t.get_attribute("data-sim")))
              # 가르치는 오답(한 번씩): 누르면 이유를 말하고(붉은 안내) 같은 장면에 머문다
              #   (그 화면에서만: 사진 칸도 p1 같은 이름을 쓰므로 화면 글자로 확인)
              for bad, must, where in (("fake", "개발자", "검색 결과"), ("p1", "1234", "새 PIN 고르기"), ("open", "주소가 달라요", "과태료")):
                lb = pg.locator(f"[data-testid=phone-sim] [data-sim={bad}]:not([data-target])")
                if dev == "galaxy" and await lb.count() and where in await sim.inner_text():
                  sc = await sim.get_attribute("data-scene"); await lb.click(); await pg.wait_for_timeout(300)
                  h = await pg.inner_text("[data-testid=sim-hint]")
                  if must not in h or await sim.get_attribute("data-scene") != sc: fails.append((lid, "오답 설명", bad, h[:50]))
              await act(pg, t); k += 1
            if not await pg.locator("[data-testid=phone-sim][data-done]").count(): fails.append((dev, lid, st + 1, "끝까지 못 감"))
          await pg.get_by_role("button", name="다음", exact=True).click(); await pg.wait_for_timeout(650)
      if errs: fails.append((dev, "pageerror", errs[:2]))
      await ctx.close()
    await b.close()
  print("S55", "PASS" if not fails else "FAIL", fails[:12])
  return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
