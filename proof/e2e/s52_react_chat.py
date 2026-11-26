import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, json, re, sys
from playwright.async_api import async_playwright
# v26: React AI 비서 대화·말벗·내 폰 앱(AC-H1·H3·H4·H5·H6·AC-R2·AC-PV)
# 질문은 본문(POST)으로만·주소에 없음, 사용법 답변은 단계·출처·날짜, 기기 모르면 갤럭시/아이폰 먼저 물음 → 고르면 기억, 사기 문자는 위험도·신호·112/118,
# 위기 신호는 109 먼저, 모르면 '모른다'+1800-0096, 답 아래 버튼은 정해진 부품만(배움 교실로 이어짐), 말벗은 companion 모드, 내 폰 앱 저장
LAYOUT = """(()=>({ox:document.documentElement.scrollWidth-innerWidth,
  small:[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).map(e=>e.textContent.trim().slice(0,12))}))()"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    pg = await b.new_page(viewport={"width": 360, "height": 800}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    sent = []; pg.on("request", lambda r: sent.append((r.method, r.url, r.post_data or "")) if "/api/helper/ask" in r.url else None)
    async def layout(tag):
      v = await pg.evaluate(LAYOUT)
      if v["ox"] > 1 or v["small"]: fails.append(("넘침·작은 버튼", tag, v))
    async def ask(q, wait=3500):
      await pg.fill("main input[aria-label='질문 입력']", q); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(wait)
    chat = lambda: pg.inner_text("[data-testid=chat]")
    await pg.goto(BASE_URL + "/new/assistant"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(900)
    # 예시 카드 → 대화 화면(질문은 state 로) → 바로 답과 '배움 교실로 이어서'
    await pg.click("main a[aria-label='카톡 글씨 크게 하기']"); await pg.wait_for_timeout(3500)
    if not pg.url.endswith("/new/assistant/chat"): fails.append(("예시 → 대화", pg.url))
    if "카톡 글씨가 작아요" not in await chat() or not await pg.locator("[data-testid=guide-card]").count(): fails.append(("예시 질문 답", (await chat())[-120:]))
    # 기기마다 다른 질문은 기기를 먼저 묻고(AC-H3), 고르면 기억
    await ask("글씨를 크게 하고 싶어")
    if not await pg.locator("[data-testid=chat] button:has-text('아이폰')").count(): fails.append(("기기 먼저 묻기(AC-H3)", (await chat())[-120:]))
    else: await pg.locator("[data-testid=chat] button:has-text('아이폰')").last.click(); await pg.wait_for_timeout(3500)
    if await pg.evaluate("localStorage.getItem('device')") != '"iphone"' or "아이폰" not in await pg.inner_text("[data-testid=dev-pill]"): fails.append(("기기 기억", ""))
    g = pg.locator("[data-testid=guide-card]").last
    if not await g.count(): fails.append(("사용법 카드", (await chat())[-150:]))
    else:
      gt = await g.inner_text()
      if "출처:" not in gt or not re.search(r"20\d\d", gt) or await g.locator("ol li").count() < 2: fails.append(("단계·출처·날짜(AC-H4)", gt[:80]))
    await layout("사용법"); await pg.screenshot(path=str(OUT / "react_chat_guide.png"), full_page=True)
    # 사기 문자 → 위험도·신호·112/118
    await ask("[과태료] 쓰레기 무단투기 과태료 부과. 오늘까지 http://a.ly/x 에서 납부")
    sc = pg.locator("[data-testid=scam-card]").last
    if not await sc.count(): fails.append(("사기 문자 판정(AC-H6)", (await chat())[-120:]))
    else:
      st = await sc.inner_text()
      if "사기 위험" not in st or not await sc.locator("a[href='tel:112']").count(): fails.append(("위험도·112", st[:60]))
    # 위기 신호 → 109 먼저
    await ask("너무 힘들어서 죽고 싶어")
    if not await pg.locator("[data-testid=chat] a[href='tel:109']").count(): fails.append(("위기 109(AC-H1)", (await chat())[-100:]))
    # 근거를 못 찾은 답(guide found=false)은 '모른다' + 1800-0096 으로 그린다 — 서버 판정은 tests/test_helper.py·evals 가 지키고, 여기서는 화면 그리기만 본다
    sse = "".join("data: " + json.dumps(e, ensure_ascii=False) + "\n\n" for e in [
      {"type": "step", "agent": "guard", "text": "개인정보 가리기 (없음)"},
      {"type": "result", "agent": "guide", "ok": True, "card": {"found": False, "message": "확인된 공식 자료가 없어서 정확히 말씀드리기 어려워요. 모르는 건 모른다고 말씀드릴게요."}, "ui": [{"type": "script", "label": "나쁜 버튼"}]},
      {"type": "final", "kind": "answer", "text": "확인된 자료가 없어요.", "coverage": None}])
    await pg.route("**/api/helper/ask", lambda r: r.fulfill(status=200, content_type="text/event-stream", body=sse.encode("utf-8")))
    await ask("아무도 모르는 질문", 1500)
    if not await pg.locator("[data-testid=chat] a[href='tel:1800-0096']").count() or "모른다고" not in await chat(): fails.append(("모른다(AC-H5)", (await chat())[-120:]))
    if "나쁜 버튼" in await chat(): fails.append(("정해지지 않은 부품을 그림(AC-R2)", ""))
    await pg.unroute("**/api/helper/ask")
    # 답 아래 버튼은 정해진 부품만, 배움 교실로 이어짐
    await ask("은행 앱으로 송금하는 법 알려줘")
    parts = await pg.evaluate("[...document.querySelectorAll('[data-testid=ui-parts] a')].map(a=>[a.dataset.part,a.getAttribute('href')])")
    if any(pt not in ("lesson", "benefit") for pt, _ in parts): fails.append(("정해진 부품만(AC-R2)", parts))
    lesson = [h for pt, h in parts if pt == "lesson"]
    if lesson and not lesson[0].startswith("/new/classroom/"): fails.append(("배움 교실 연결", lesson))
    tels = await pg.evaluate("[...document.querySelectorAll('[data-testid=chat] a[href^=\"tel:\"]')].map(a=>a.getAttribute('href').slice(4))")
    if any(not re.fullmatch(r"[0-9-]{3,13}", t) for t in tels): fails.append(("전화번호 모양", tels))
    # 질문은 모두 본문(POST)으로, 주소에는 없음
    if not sent or any(m != "POST" or "?" in u for m, u, _ in sent): fails.append(("질문 전송 방식(AC-PV)", [(m, u) for m, u, _ in sent][:3]))
    if not any("카톡 글씨가 작아요" in json.loads(d or "{}").get("q", "") for _, _, d in sent): fails.append(("예시 질문 전송", ""))
    await layout("대화")
    # 말벗
    await pg.goto(BASE_URL + "/new/assistant"); await pg.wait_for_timeout(700)
    await pg.click("main a:has-text('말벗 안심이')"); await pg.wait_for_timeout(1000)
    if not pg.url.endswith("/new/talk"): fails.append(("말벗 연결", pg.url))
    n0 = len(sent); await pg.click("[data-testid=chips] button:has-text('심심해')"); await pg.wait_for_timeout(3500)
    if len(sent) <= n0 or json.loads(sent[-1][2] or "{}").get("mode") != "companion": fails.append(("말벗 모드", sent[-1:]))
    if await pg.locator("[data-testid=chat] [data-msg=ai]").count() < 2: fails.append(("말벗 대답", (await chat())[-80:]))
    await pg.wait_for_timeout(600)   # 새 대답이 아래 입력창에 가리지 않는다
    gap = await pg.evaluate("(()=>{const m=[...document.querySelectorAll('[data-testid=chat] [data-msg]')].pop().getBoundingClientRect();const c=document.querySelector('[data-testid=chips]').getBoundingClientRect();return Math.round(c.top-m.bottom)})()")
    if gap < 0: fails.append(("새 대답이 입력창에 가림", gap))
    await layout("말벗"); await pg.screenshot(path=str(OUT / "react_talk.png"))
    # 내 폰 앱
    await pg.goto(BASE_URL + "/new/assistant/apps"); await pg.wait_for_timeout(1200)
    if await pg.locator("[data-testid=app-grid] button").count() < 10: fails.append(("앱 목록", ""))
    await pg.click("[data-testid=app-grid] button:has-text('카카오톡')"); await pg.click("text=저장하고 물어보러 가기"); await pg.wait_for_timeout(900)
    if await pg.evaluate("localStorage.getItem('myapps')") != '["카카오톡"]' or "1개" not in await pg.inner_text("main"): fails.append(("내 폰 앱 저장", ""))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S52", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
