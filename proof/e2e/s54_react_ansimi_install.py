import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, json, sys, urllib.request
from playwright.async_api import async_playwright
# v27: 안심이 캐릭터(AC-CH) · 앱으로 설치(AC-IN)
# ① 안심이: Rive 파일(static/rive/ansimi.riv)이 없으면 그림으로 — 깨진 그림·빈 칸 없이 같은 자리에 보이고, 단계가 넘어가면 폴짝(ansimi-hop),
#    결과 화면은 놀람 표정. Rive 런타임(약 2MB)은 파일이 있을 때만 받는다.
# ② 설치: /new 전용 설명서(시작 /new/, 범위 /new/), 내 정보에 '아이콘 만들기' 안내(알림창 없음), 서비스워커가 /new 첫 화면을 따로 저장.
async def main():
  fails = []
  m = json.load(urllib.request.urlopen(BASE_URL + "/new/manifest.webmanifest"))
  if m.get("scope") != "/new/" or not m.get("start_url", "").startswith("/new/") or m.get("display") != "standalone" \
     or not any(i.get("purpose") == "maskable" for i in m.get("icons", [])) or any(not s["url"].startswith("/new/") for s in m.get("shortcuts", [])):
    fails.append(("설치 설명서", m))
  riv = _pl.Path(__file__).resolve().parents[2] / "static" / "rive" / "ansimi.riv"
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = await b.new_context(viewport={"width": 360, "height": 800})
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    dialogs = []; pg.on("dialog", lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.dismiss())))
    reqs = []; pg.on("request", lambda r: reqs.append(r.url))
    await pg.goto(BASE_URL + "/new/"); await pg.evaluate("localStorage.clear();localStorage.setItem('voice','false')"); await pg.reload(); await pg.wait_for_timeout(1500)
    href = await pg.evaluate("document.querySelector('link[rel=manifest]').getAttribute('href')")
    if href != "/new/manifest.webmanifest": fails.append(("설명서 연결", href))
    want = "rive" if riv.exists() else "png"
    a = await pg.evaluate("[...document.querySelectorAll('[data-ansimi]')].map(e=>({k:e.dataset.ansimi,w:e.getBoundingClientRect().width,ok:e.tagName==='CANVAS'||e.querySelector('img').naturalWidth>0}))")
    if not a or any(x["k"] != want or x["w"] < 40 or not x["ok"] for x in a): fails.append(("홈 안심이", want, a))
    if want == "png" and any("rive" in u and (u.endswith(".wasm") or "/assets/rive-" in u) for u in reqs): fails.append(("Rive 파일이 없는데 런타임을 받음", [u for u in reqs if "rive" in u]))
    # 단계 연습: 맞게 누르면 안심이가 폴짝
    await pg.goto(BASE_URL + "/new/bank"); await pg.wait_for_timeout(1200)
    head = "[role=note] [data-ansimi]"
    if await pg.locator(head).count() != 1: fails.append(("지금 할 일 안심이", await pg.locator(head).count()))
    elif want == "png":
      if await pg.locator(head + " .ansimi-hop").count(): fails.append(("처음부터 폴짝", ""))
      # 틀리면 잠깐 '생각'(흠) → 1.6초 뒤 다시 웃음(계속 시무룩하지 않게) — 첫 번째 실수부터 반응
      await pg.locator("[data-id]:not([data-target='true'])").first.click(); await pg.wait_for_timeout(300)
      m1 = await pg.locator(head).get_attribute("data-mood")
      await pg.wait_for_timeout(1700)
      m2 = await pg.locator(head).get_attribute("data-mood")
      if (m1, m2) != ("think", "smile"): fails.append(("틀린 뒤 표정(잠깐 생각 → 웃음)", m1, m2))
      await pg.locator("[data-target='true']").first.click(); await pg.wait_for_timeout(300)
      if not await pg.locator(head + " .ansimi-hop").count(): fails.append(("맞게 누르면 폴짝", ""))
      w = await pg.locator(head).evaluate("e=>e.getBoundingClientRect().width")
      if w < 60: fails.append(("지금 할 일 안심이 크기(64px)", w))
    # 움직임 줄이기: 그림 그대로, 애니메이션 사실상 없음
    ctx2 = await b.new_context(viewport={"width": 360, "height": 800}, reduced_motion="reduce")
    p2 = await ctx2.new_page(); r2 = []; p2.on("request", lambda r: r2.append(r.url))
    await p2.goto(BASE_URL + "/new/"); await p2.wait_for_timeout(1500)
    k = await p2.evaluate("[...document.querySelectorAll('[data-ansimi]')].map(e=>e.dataset.ansimi)")
    if not k or set(k) != {"png"} or any(u.endswith(".wasm") for u in r2): fails.append(("움직임 줄이기", k))
    await ctx2.close()
    # 내 정보: 아이콘 만들기 안내 — 설치 창을 못 띄우는 환경이면 글로 안내(알림창 X)
    await pg.goto(BASE_URL + "/new/me"); await pg.wait_for_timeout(1200)
    card = pg.locator("[data-testid=install-card]")
    if not await card.count(): fails.append(("설치 안내 카드", ""))
    else:
      t = await card.inner_text()
      if "첫 화면" not in t or not await card.locator("[data-testid=install-how] li").count(): fails.append(("설치 안내 문구·번호 단계", t[:80]))
      btn = card.locator("button:has-text('단추 만들기')")
      if await btn.count(): await btn.click(); await pg.wait_for_timeout(500)
      if dialogs: fails.append(("알림창으로 안내", dialogs))
    # 브라우저별 안내: 카카오톡 안 창은 '다른 브라우저로 열기'부터, 삼성 인터넷은 아래 ≡ → '현재 페이지 추가'
    for ua, want_b, must in (
        ("Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 KAKAOTALK 10.8.0", "kakao", "다른 브라우저로 열기"),
        ("Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36", "samsung", "현재 페이지 추가")):
      c3 = await b.new_context(viewport={"width": 360, "height": 800}, user_agent=ua); p3 = await c3.new_page()
      await p3.goto(BASE_URL + "/new/me"); await p3.wait_for_timeout(1200)
      cd = p3.locator("[data-testid=install-card]")
      got = await cd.get_attribute("data-browser") if await cd.count() else None
      txt = await cd.inner_text() if await cd.count() else ""
      if got != want_b or must not in txt: fails.append(("브라우저별 설치 안내", want_b, got, txt[:60]))
      await c3.close()
    # 홈 화면 작은 안내: 설치 창을 띄울 수 없는 환경(헤드리스·데스크톱)에서는 보이지 않는다
    await pg.goto(BASE_URL + "/new/"); await pg.wait_for_timeout(1000)
    if await pg.locator("[data-testid=install-card]").count(): fails.append(("홈에 쓸모없는 설치 안내", ""))
    # 서비스워커: /new 첫 화면을 '/new/' 자리에, 기존 화면은 '/' 자리에 따로 저장
    await pg.evaluate("navigator.serviceWorker.ready"); await pg.reload(); await pg.wait_for_timeout(1500)
    keys = await pg.evaluate("caches.keys().then(ks=>Promise.all(ks.map(k=>caches.open(k).then(c=>c.keys())))).then(a=>a.flat().map(r=>new URL(r.url).pathname))")
    if "/new/" not in keys: fails.append(("오프라인 /new 저장", [k for k in keys if not k.startswith("/static")][:8]))
    cached = await pg.evaluate("caches.match('/new/').then(r=>r&&r.text()).then(t=>t&&t.includes('/new/manifest.webmanifest'))")
    if not cached: fails.append(("저장된 /new/ 가 React 화면이 아님", cached))
    root = await pg.evaluate("caches.match('/').then(r=>r?r.text():'').then(t=>t.includes('/new/manifest.webmanifest'))")
    if root: fails.append(("기존 첫 화면 자리에 React 화면이 저장됨", ""))
    await ctx.close()
    if errs: fails.append(("pageerror", errs[:2]))
    await b.close()
  print("S54", "PASS" if not fails else "FAIL", fails)
  return 0 if not fails else 1
if __name__ == "__main__":
  sys.exit(asyncio.run(main()))
