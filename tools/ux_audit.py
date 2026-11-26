"""자동 UX 검수: 모든 화면 × 휴대폰 3종 × 글자 2단계.
기준: 본문 ≥18px(서울디지털재단 고령층 접근성 표준 '14pt 이상' ≈ 18.7px, 18px부터 통과·16~18px은 보조 글씨 허용),
보조 글씨 하한 16px, 누르는 곳 ≥48px, 가로 넘침 0, 글자 대비 ≥4.5:1(KWCAG 2.2), 콘솔 오류 0.
사용: 서버 실행 후 python tools/ux_audit.py [base_url] → tmp/ux/report.json, 스크린샷"""
import asyncio, json, pathlib, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8077"
OUT = pathlib.Path("tmp/ux"); OUT.mkdir(parents=True, exist_ok=True)
VIEWS = [("small", 360, 740), ("iphone", 390, 844), ("large", 430, 932)]
ZOOMS = [1, 1.3]
SEED = "localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('sfx','false');localStorage.setItem('use3d','false');localStorage.setItem('mig_v15_3d','true');localStorage.setItem('drill','false');localStorage.setItem('alias','\"영희\"');localStorage.setItem('stars','20');"
# (이름, 준비 JS) — 준비 JS는 window.__dsv 로 화면을 연다
SCREENS = [
  ("home", "__dsv.home()"), ("onboard0", "__dsv.onboard(0)"), ("onboard1", "__dsv.onboard(1)"), ("onboard3", "__dsv.onboard(3)"),
  ("settings", "__dsv.home(); __dsv.settings()"),
  ("kioskMode", "__dsv.kioskMode()"), ("kioskSplash", "__dsv.kiosk(false)"),
  ("kioskMenu", "__dsv.kiosk(false); setTimeout(()=>{document.querySelector('[data-id=start]').click(); setTimeout(()=>{document.querySelector('[data-id=dinein]').click()},200)},200)"),
  ("kioskReal", "__dsv.kiosk(true); setTimeout(()=>document.querySelector('[data-id=start]').click(),200)"),
  ("taxi", "__dsv.taxi()"), ("scamList", "__dsv.scam()"), ("scamSms", "__dsv.view('사기 전화 막기'); __dsv.startScam('center')"),
  ("scamCall", "__dsv.view('사기 전화 막기'); __dsv.startScam('center').then(()=>setTimeout(()=>{document.querySelector('#del').click(); setTimeout(()=>document.querySelector('#ring').click(),400)},300))"),
  ("smish", "__dsv.smishQuiz()"), ("sos", "__dsv.sos()"), ("sosMoney", "__dsv.sos('money')"),
  ("tvList", "__dsv.tv()"), ("tvPlay", "__dsv.tvPlay(0)"),
  ("classroom", "__dsv.classroom()"), ("course", "__dsv.course('scam')"), ("lessonStep", "__dsv.lessonView('smart','s_font',1)"),
  ("lessonSafety", "__dsv.lessonView('smart','s_font',5)"), ("lessonQuiz", "__dsv.lessonView('smart','s_font',6)"),
  ("benefit", "__dsv.publicInfo(); setTimeout(()=>document.querySelector('details.pitem').open=true,500)"),
  ("health", "__dsv.health()"),
  ("petPick", "__dsv.petPick(true)"),
  ("petCare", "__dsv.store.set('pet',{kind:'cheese',name:'나비',hunger:70,joy:70,energy:80,t:Date.now(),days:[]}); __dsv.pet('care')"),
  ("petCloset", "__dsv.store.set('pet',{kind:'cheese',name:'나비',hunger:70,joy:70,energy:80,t:Date.now(),days:[]}); __dsv.pet('closet')"),
  ("brag", "__dsv.brag()"), ("ask", "__dsv.ask('카톡 글씨가 작아요')"), ("companion", "__dsv.companion()"),
  ("myApps", "__dsv.myApps()"), ("info", "__dsv.info()"), ("drill", "__dsv.home(); __dsv.incoming()"),
]
MEASURE = r"""() => {
 const W = innerWidth, res = {font: [], tap: [], clip: [], contrast: [], overflowX: document.documentElement.scrollWidth - W};
 const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0 && !el.closest('[aria-hidden=true]') && !el.closest('svg'); };
 const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r,g,b] = m.slice(0,3).map(v => { v = v/255; return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }); return .2126*r+.7152*g+.0722*b; };
 const bgOf = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const m = cs.backgroundColor.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > .9)) return cs.backgroundColor; } return 'rgb(255,255,255)'; };
 const label = el => (el.innerText || el.getAttribute('aria-label') || el.className || el.tagName).toString().trim().replace(/\s+/g,' ').slice(0,40);
 document.querySelectorAll('body *').forEach(el => {
   if (!vis(el)) return;
   const direct = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
   if (direct) {
     const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
     if (fs < 16) res.font.push([fs, label(el)]);
     const bg = bgOf(el), L1 = lum(cs.color), L2 = bg && lum(bg);
     if (L1 != null && L2 != null) { const cr = (Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05); if (cr < 4.5) res.contrast.push([+cr.toFixed(2), label(el)]); }
     if (el.scrollWidth > el.clientWidth + 2 && ['hidden','clip'].includes(cs.overflowX)) res.clip.push(label(el));
   }
   if (el.matches('button, a[href], input, select, summary, [role=button], [role=tab]')) {
     const r = el.getBoundingClientRect(); if (r.height < 47.5 || r.width < 47.5) res.tap.push([Math.round(r.width), Math.round(r.height), label(el)]);
   }
 });
 const rect = el => el.getBoundingClientRect();
 return res;
}"""
async def main():
  report = {}
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for vn, w, h in VIEWS:
      for z in ZOOMS:
        ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={"current":{"temperature_2m":4,"apparent_temperature":1,"weather_code":1,"pm10":30,"pm2_5":12},"daily":{"apparent_temperature_max":[8],"temperature_2m_min":[-1],"temperature_2m_max":[9]}}))
        await pg.goto(BASE + "/?audit=1"); await pg.evaluate(SEED + f"localStorage.setItem('zoom','{z}');"); await pg.reload(); await pg.wait_for_timeout(700)
        for name, js in SCREENS:
          errs.clear()
          try:
            await pg.evaluate("document.querySelectorAll('.incoming,.scrim,.sheet2').forEach(e=>e.remove())")
            await pg.evaluate(js); await pg.wait_for_timeout(1300)
            m = await pg.evaluate(MEASURE)
          except Exception as e:
            m = {"error": str(e)[:200]}
          m["errors"] = list(errs)
          report[f"{vn}@{z}/{name}"] = m
          if z == 1 and vn == "small": await pg.screenshot(path=str(OUT / f"{name}.png"), full_page=True)
        await ctx.close()
    await b.close()
  (OUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
  agg = {"screens": len(report), "font<16": 0, "tap<48": 0, "clip": 0, "contrast<4.5": 0, "overflowX": 0, "errors": 0}
  for k, m in report.items():
    agg["font<16"] += len(m.get("font", [])); agg["tap<48"] += len(m.get("tap", [])); agg["clip"] += len(m.get("clip", []))
    agg["contrast<4.5"] += len(m.get("contrast", [])); agg["overflowX"] += int(m.get("overflowX", 0) > 1); agg["errors"] += len(m.get("errors", [])) + int("error" in m)
  print(json.dumps(agg, ensure_ascii=False))
asyncio.run(main())
