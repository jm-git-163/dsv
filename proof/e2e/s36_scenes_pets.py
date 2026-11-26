import pathlib as _pl, os as _os
OUT = _pl.Path(__file__).resolve().parents[2] / "tmp" / "e2e"; OUT.mkdir(parents=True, exist_ok=True)
BASE_URL = _os.getenv("DSV_E2E_BASE", "http://127.0.0.1:8077")
import asyncio, sys
from playwright.async_api import async_playwright
# v20: 새 3D 장면이 실제로 뜨고(깨진 그림 0), 대화 화면에서 SOS가 위 버튼을 가리지 않으며,
# 옛/깨진 반려동물 저장값으로도 화면이 죽지 않고 15종 모두 3D 그림이 나온다
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []; fails = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.route("**open-meteo.com/**", lambda r: r.fulfill(json={}))
    await pg.goto(BASE_URL + "/?audit=1"); await pg.evaluate("localStorage.clear();localStorage.setItem('onboarded','true');localStorage.setItem('voice','false');localStorage.setItem('use3d','false')"); await pg.reload(); await pg.wait_for_timeout(1000)
    loaded = "(async()=>{const im=[...document.querySelectorAll('img.scene')];await Promise.all(im.map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));return im.filter(i=>i.naturalWidth>0).map(i=>i.src.split('/').pop())})()"
    for fn, want in [("companion()", "companion.jpg"), ("classroom()", "classroom.jpg"), ("publicInfo()", "benefit.jpg"), ("health()", "health.jpg"), ("move()", "walk.jpg"), ("cookPlay('boreum',0)", "cook_boreum.jpg")]:
      await pg.evaluate("__dsv." + fn); await pg.wait_for_timeout(1500)
      got = await pg.evaluate(loaded)
      if want not in got: fails.append((fn, got))
    for fn in ["companion()", "ask()"]:
      await pg.evaluate("__dsv." + fn); await pg.wait_for_timeout(800)
      hit = await pg.evaluate("(()=>{const s=document.querySelector('#sosFab')?.getBoundingClientRect();if(!s)return false;return [...document.querySelectorAll('.devbar .pill')].some(e=>{const r=e.getBoundingClientRect();return !(r.right<=s.left||r.left>=s.right||r.bottom<=s.top||r.top>=s.bottom)})})()")
      if hit: fails.append((fn, "SOS가 버튼을 가림"))
    kinds = ["cream","maltese","jindo","poodle","beagle","cheese","tuxedo","bunny","hamster","budgie","cockatiel","goldfish","clown","betta","turtle"]
    for k in kinds:
      await pg.evaluate(f"__dsv.store.set('pet',{{kind:'{k}',name:'친구',hunger:'깨짐',days:null}});__dsv.pet()"); await pg.wait_for_timeout(500)
      ok = await pg.evaluate("(async()=>{const i=document.querySelector('img.petimg');if(!i)return false;if(!i.complete)await new Promise(r=>{i.onload=i.onerror=r});return i.naturalWidth>0})()")
      if not ok: fails.append(("pet", k))
    await pg.screenshot(path=str(OUT / "scenes_pets.png"))
    print("fails", fails, "errors", errs); sys.exit(0 if not fails and not errs else 1)
asyncio.run(main())
