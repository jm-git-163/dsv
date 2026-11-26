import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v26: React 생활 화면 7개(AC-LF) — 안심 정보(공식 번호) · 내 돈 지킴이(AC-GD) · 몸 풀기(걷기 기록·스트레칭 타이머) · 절기 요리(마지막은 불 끄기)
# · 건강·날씨(AC-W1~W3·AC-G1: 위치는 서버로 안 감, 경고 카드) · 어르신 혜택(AC-P2: 나에게 해당 먼저, 출처·확인일) · 가족에게 자랑(AC-K3·K4: 카카오 성공·실패 안내·대체 수단)
LAYOUT = """(()=>({ox:document.documentElement.scrollWidth-innerWidth,
  small:[...document.querySelectorAll('main a, main button')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<44}).map(e=>e.textContent.trim().slice(0,12))}))()"""
KAKAO_OK = """window.Kakao={_k:null,init(k){this._k=k},isInitialized(){return !!this._k},Share:{async uploadImage(o){window.__up=o.file.length;return {infos:{original:{url:'https://k.kakaocdn.net/x.png'}}}},sendDefault(o){window.__sent=o}}};"""
KAKAO_4019 = """window.Kakao={_k:null,init(k){this._k=k},isInitialized(){return !!this._k},Share:{async uploadImage(o){throw {code:4019,msg:'domain mismatch'}},sendDefault(o){}}};"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); fails = []
    ctx = await b.new_context(viewport={"width": 360, "height": 800}, geolocation={"latitude": 35.158, "longitude": 129.06}, permissions=["geolocation"], accept_downloads=True)
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    wx_urls = []
    async def fake_wx(r):
      wx_urls.append(r.request.url)
      await r.fulfill(json={"current": {"temperature_2m": -9, "apparent_temperature": -14, "weather_code": 0, "pm10": 95, "pm2_5": 20}, "daily": {"apparent_temperature_max": [-2], "temperature_2m_min": [-13], "temperature_2m_max": [-1]}})
    await ctx.route("**open-meteo.com/**", fake_wx)
    api = []; pg.on("request", lambda r: api.append(r.url) if "/api/" in r.url else None)
    async def layout(tag):
      v = await pg.evaluate(LAYOUT)
      if v["ox"] > 1 or v["small"]: fails.append(("넘침·작은 버튼", tag, v))
    async def go(path): await pg.goto(BASE_URL + "/new" + path); await pg.wait_for_timeout(1200)
    await go("/learn"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(800)
    # ① 안심 정보
    await pg.click("main a:has-text('안심 정보')"); await pg.wait_for_timeout(900)
    tels = await pg.evaluate("[...document.querySelectorAll('[data-tel]')].map(a=>a.dataset.tel)")
    if tels != ["112", "1332", "118", "1394"] or "출처:" not in await pg.inner_text("main"): fails.append(("안심 정보", tels))
    await layout("안심 정보")
    # ② 내 돈 지킴이
    await go("/guard")
    await pg.click("[data-guard=loan] button[aria-expanded]"); await pg.wait_for_timeout(300)
    await pg.click("[data-g=loan]"); await pg.wait_for_timeout(400)
    d = await pg.evaluate("({g:JSON.parse(localStorage.getItem('guard')||'{}').loan, s:+localStorage.getItem('stars')})")
    if d != {"g": True, "s": 1} or "1 / 8" not in await pg.inner_text("[data-testid=guard-count]"): fails.append(("지킴이 저장", d))
    if any("guard" in u for u in api): fails.append(("지킴이가 서버로 보냄", ""))
    await layout("지킴이")
    # ③ 몸 풀기 — v30 만보기(캐시워크처럼): 처음 한 번 동의 → 버튼 없이 저절로 걸음을 센다. 손으로 기록하는 버튼·걷기 시작 버튼은 없어야 함
    walk_js = """async (k) => { const cyc = [9.8, 9.8, 11, 13, 13, 11, 9.8, 8.5, 8.5, 9.8];
      for (let s = 0; s < k; s++) for (const m of cyc) { window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: 0, y: 0, z: m }, interval: 50 })); await new Promise(r => setTimeout(r, 50)); } }"""
    today = lambda: pg.evaluate("Object.values(JSON.parse(localStorage.getItem('steps')||'{}')).reduce((a,b)=>a+b,0)")
    await go("/move")
    if await pg.locator("[data-m], [data-testid=walk-start]").count(): fails.append(("누르는 걷기 버튼이 남음", ""))
    await pg.click("[data-testid=steps-yes]"); await pg.wait_for_timeout(300)
    await pg.evaluate(walk_js, 12); await pg.wait_for_timeout(200)
    n = await today()
    if not 10 <= n <= 12 or f"{n}" not in await pg.inner_text("[data-testid=walk-today]"): fails.append(("동의 후 걸음 세기", n))
    await layout("만보기")
    # 다시 열면 아무것도 누르지 않아도 센다(동의는 한 번만)
    await go("/move")
    if await pg.locator("[data-testid=steps-consent]").count(): fails.append(("동의를 또 물음", ""))
    await pg.evaluate(walk_js, 8); await pg.wait_for_timeout(200)
    m = await today()
    if not m >= n + 6: fails.append(("다시 열었을 때 저절로 세기", n, m))
    await go("/")
    if f"{m:,}" not in await pg.inner_text("[data-testid=steps-card]"): fails.append(("홈에 오늘 걸음", m))
    await go("/move")
    await pg.click("text=스트레칭 5분 따라 하기"); await pg.wait_for_timeout(1700)
    sec = await pg.inner_text("[data-testid=stretch-timer]")
    if not any(str(n) in sec for n in (28, 29)): fails.append(("스트레칭 타이머", sec))
    await layout("스트레칭")
    for _ in range(5): await pg.click("main button:has-text('다음 동작'), main button:has-text('다 했어요')"); await pg.wait_for_timeout(350)
    if await pg.evaluate("JSON.parse(localStorage.getItem('move')).stretchDays.length") != 1 or not await pg.evaluate("JSON.parse(localStorage.getItem('daily')).tasks.practice"): fails.append(("스트레칭 완료 기록", ""))
    # ④ 절기 요리 — 틀리면 안내, 마지막은 불 끄기
    await go("/cook"); await pg.click("[data-cook=dongji]"); await pg.wait_for_timeout(700)
    await pg.click("[data-o='설탕 붓기']"); await pg.wait_for_timeout(300)
    if not await pg.locator("main [role=status]").count(): fails.append(("요리 틀림 안내", ""))
    for want in ("팥 씻기", "팥 삶아 으깨기", "새알심 빚기", "저으며 끓이기"):
      await pg.click(f"[data-o='{want}']"); await pg.wait_for_timeout(900)
    if "불을 켠 채" in await pg.inner_text("main"): fails.append(("불 끄기 단계 전 안내 잘못", ""))
    await pg.click("[data-o='불 켠 채 TV 보기']"); await pg.wait_for_timeout(300)
    if "불이 날 수 있어요" not in await pg.inner_text("main [role=status]"): fails.append(("불 끄기 안내", ""))
    await pg.click("[data-o='불 끄고 꺼졌는지 확인']"); await pg.wait_for_timeout(1000)
    if "팥죽 완성" not in await pg.inner_text("main") or not await pg.locator("[data-testid=cook-safety]").count() or await pg.evaluate("JSON.parse(localStorage.getItem('cooked')).dongji") != 1: fails.append(("요리 완성", ""))
    await layout("요리")
    # ⑤ 건강·날씨 — 위치로 → 날씨·경고(한파·미세먼지), 위치는 서버로 안 감
    await go("/health")
    await pg.click("[data-testid=geo-btn]"); await pg.wait_for_timeout(1800)
    box = await pg.inner_text("[data-testid=wx-box]")
    if "-9℃" not in box or "한파" not in box or "미세먼지 나쁨" not in box: fails.append(("날씨·경고(AC-W3)", box[:120]))
    if not wx_urls or "35.158" not in wx_urls[0]: fails.append(("위치로 날씨", wx_urls[:1]))
    if any("35.158" in u or "129.06" in u for u in api): fails.append(("위치가 서버로 감(AC-G1)", ""))
    if not await pg.locator("[data-testid=vaccines]").count(): fails.append(("접종 안내(AC-W2)", ""))
    await pg.click("[data-city=서울]"); await pg.wait_for_timeout(1200)
    if "서울" not in await pg.inner_text("[data-testid=wx-box]"): fails.append(("도시 고르기", ""))
    await layout("건강"); await pg.screenshot(path=str(OUT / "react_health.png"), full_page=True)
    # ⑥ 어르신 혜택 — 나에게 해당 먼저, 펼치면 출처·확인일·전화
    await go("/benefit")
    await pg.click("[data-f=age65]"); await pg.wait_for_timeout(400)
    first = await pg.locator("[data-testid=benefit-list] [data-item]").first.inner_text()
    if "나에게 해당할 수 있어요" not in first: fails.append(("나에게 해당 먼저", first[:60]))
    await pg.locator("[data-testid=benefit-list] [data-item] button[aria-expanded]").first.click(); await pg.wait_for_timeout(400)
    body = await pg.locator("[data-testid=benefit-list] [data-item]").first.inner_text()
    if "출처:" not in body or "확인 20" not in body: fails.append(("출처·확인일", body[-80:]))
    if await pg.evaluate("localStorage.getItem('pubf')") != '["age65"]': fails.append(("해당 기억", ""))
    await layout("혜택")
    # ⑦ 가족에게 자랑 — 키 있고 카카오 성공 / 4019 실패면 이유·고치는 순서·대체 수단
    await ctx.add_init_script(KAKAO_OK)
    p2 = await ctx.new_page(); p2.on("pageerror", lambda e: errs.append(str(e)))
    await p2.goto(BASE_URL + "/new/brag"); await p2.wait_for_timeout(3000)
    w = await p2.evaluate("document.querySelector('[data-testid=brag-img]')?.naturalWidth")
    if w != 1080: fails.append(("성적표 그림", w))
    if not await p2.locator("[data-act=kakao]").count(): fails.append(("카카오 버튼(AC-K3)", ""))
    else:
      await p2.click("[data-act=kakao]"); await p2.wait_for_timeout(900)
      sent = await p2.evaluate("({up:window.__up, t:window.__sent?.content?.title})")
      if sent.get("up") != 1 or "성적표" not in (sent.get("t") or "") or "카카오톡 창이 열렸어요" not in await p2.inner_text("[data-testid=brag-help]"): fails.append(("카카오 보내기", sent))
    await p2.close()
    ctx2 = await b.new_context(viewport={"width": 360, "height": 800}, accept_downloads=True); await ctx2.add_init_script(KAKAO_4019)
    p3 = await ctx2.new_page(); p3.on("pageerror", lambda e: errs.append(str(e)))
    await p3.goto(BASE_URL + "/new/brag"); await p3.wait_for_timeout(3000)
    await p3.click("[data-act=kakao]"); await p3.wait_for_timeout(900)
    h = await p3.inner_text("[data-testid=brag-help]")
    if "등록되지 않았어요" not in h or "JavaScript SDK 도메인" not in h or not await p3.locator("[data-act=save]").count(): fails.append(("카카오 실패 안내(AC-K4)", h[:80]))
    async with p3.expect_download() as dl: await p3.click("[data-act=save]")
    if not (await dl.value).suggested_filename.endswith(".png"): fails.append(("사진 저장", ""))
    if "저장했어요" not in await p3.inner_text("[data-testid=brag-help]"): fails.append(("저장 뒤 보내는 법", ""))
    await p3.wait_for_timeout(700)   # 보내는 법이 화면 안(아래 메뉴 위)에 보인다
    top = await p3.evaluate("(()=>{const h=document.querySelector('[data-testid=brag-help]').getBoundingClientRect();return Math.round(document.querySelector('nav').getBoundingClientRect().top-h.top)})()")
    if top < 40: fails.append(("보내는 법이 화면 밖", top))
    await p3.screenshot(path=str(OUT / "react_brag.png"), full_page=True)
    v = await p3.evaluate(LAYOUT)
    if v["ox"] > 1 or v["small"]: fails.append(("자랑 넘침·작은 버튼", v))
    await ctx2.close()
    # 기존 화면 바로가기는 안전망으로 남는다
    for g, sel in (("guard", ".gitem"), ("health", "#geoBtn"), ("benefit", ".pitem"), ("brag", ".bragwrap")):
      await pg.goto(BASE_URL + f"/?go={g}&nosw=1"); await pg.wait_for_timeout(1300)
      if not await pg.locator(sel).count(): fails.append(("기존 화면 안전망", g))
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
    print("S53", "PASS" if not fails else "FAIL", fails)
    return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
