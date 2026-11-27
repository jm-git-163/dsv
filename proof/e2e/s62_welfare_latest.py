import asyncio, sys, json, pathlib, os as _os
from playwright.async_api import async_playwright
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
OUT = pathlib.Path(__file__).resolve().parents[1] / "e2e_out"; OUT.mkdir(exist_ok=True)
# v30: 혜택 화면 '복지로 최신 목록'(공공데이터 자동 수집 완성본) — 목록이 있으면 5개 + 더 보기, 링크는 복지로 새 창, 출처·확인 시각 표시,
#      목록이 없으면(인증키 없음) 칸 자체가 없음. 서버 응답은 가짜(진짜 공공데이터포털 호출 금지)
ITEMS = [{"id": f"WLF{i:08d}", "name": f"테스트 복지 {i}", "summary": "요약", "link": f"https://www.bokjiro.go.kr/x?id={i}", "ministry": "보건복지부",
          "contact": "129", "cycle": "월", "kind": "현금지급", "online": i % 2 == 0} for i in range(1, 8)]
FULL = {"source": "공공데이터포털 · 한국사회보장정보원 중앙부처복지서비스(복지로)", "fetched_at": "2026-11-26T09:00:00", "count": 7, "items": ITEMS}
EMPTY = {"source": None, "fetched_at": None, "count": 0, "items": []}
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    # 서비스워커가 요청을 가로채면 가짜 응답(route)이 안 먹으므로 이 점검에서는 막는다
    ctx = await b.new_context(viewport={"width": 360, "height": 800}, service_workers="block")
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    body = {"v": EMPTY}
    await pg.route("**/api/welfare/latest*", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(body["v"], ensure_ascii=False)))
    await pg.goto(BASE_URL + "/new/"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')")
    await pg.goto(BASE_URL + "/new/benefit"); await pg.wait_for_timeout(1200)
    if await pg.locator("[data-testid=welfare-latest]").count(): fails.append(("목록 없을 때 칸이 보임", ""))
    body["v"] = FULL
    await pg.reload(); await pg.wait_for_timeout(1200)
    if await pg.locator("[data-welfare]").count() != 5: fails.append(("처음 5개", await pg.locator("[data-welfare]").count()))
    await pg.click("text=2개 더 보기"); await pg.wait_for_timeout(300)
    if await pg.locator("[data-welfare]").count() != 7: fails.append(("더 보기", ""))
    a = pg.locator("[data-welfare]").first
    if await a.get_attribute("target") != "_blank" or not (await a.get_attribute("href")).startswith("https://www.bokjiro.go.kr/"): fails.append(("복지로 새 창", ""))
    txt = await pg.inner_text("[data-testid=welfare-latest]")
    if "공공데이터포털" not in txt or "2026-11-26 09:00" not in txt: fails.append(("출처·확인 시각", txt[-80:]))
    ox = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    if ox > 1: fails.append(("가로 넘침", ox))
    await pg.locator("[data-testid=welfare-latest]").screenshot(path=str(OUT / "welfare_latest.png"))
    if await pg.locator("[data-testid=welfare-conflicts]").count(): fails.append(("상충 없는데 안내 상자", ""))
    # 상충 정보(#80): 서버가 보낸 양쪽 값·출처·날짜 문장을 그대로 보여 준다(하나만 고르지 않음)
    msg = "'기초연금' 금액이 자료마다 달라요: 349,700원(보건복지부, 2026-11-24) / 340,000원(공공데이터포털, 2026-12-01). 정확한 값은 보건복지상담 129에 확인하세요."
    body["v"] = dict(FULL, conflicts=[{"name": "기초연금", "label": "금액이", "message": msg}])
    await pg.reload(); await pg.wait_for_timeout(1200)
    ctext = await pg.inner_text("[data-testid=welfare-conflicts]") if await pg.locator("[data-testid=welfare-conflicts]").count() else ""
    if "349,700원" not in ctext or "340,000원" not in ctext or "2026-12-01" not in ctext: fails.append(("상충 안내 상자", ctext[:80]))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S62", "PASS" if not fails else "FAIL", fails); sys.exit(1 if fails else 0)
asyncio.run(main())
