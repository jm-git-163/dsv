"""상용 게임앱 수준 검수(자동) — 결과: sdd/04_verify/commercial_qa.md
각 항목은 PASS/FAIL 로 판정하고, 하나라도 FAIL 이면 종료 코드 1.
전제: tmp/e2e-results.json(./lab.sh e2e), tmp/ux/report.json(./lab.sh ux) 이 최신이어야 한다."""
import os, tempfile, time, pathlib, json, pathlib, re, subprocess, sys, datetime
R = pathlib.Path(__file__).resolve().parent.parent
rows = []
def chk(area, name, ok, detail=""): rows.append((area, name, bool(ok), detail))

# 1) 기능·안정성
t = subprocess.run([sys.executable, "-m", "pytest", "-q", "tests"], cwd=R, capture_output=True, text=True)
m = re.search(r"(\d+) passed", t.stdout); f = re.search(r"(\d+) failed", t.stdout)
chk("안정성", "단위·수용 테스트 전부 통과", t.returncode == 0, f"{m.group(1) if m else 0}개 통과, {f.group(1) if f else 0}개 실패")
_code_t = max(f.stat().st_mtime for f in (R / "static").glob("*.[jc]s*"))
def _fresh(rel): f = R / rel; return f.exists() and f.stat().st_mtime >= _code_t
e2e = json.loads((R / "tmp/e2e-results.json").read_text()) if (R / "tmp/e2e-results.json").exists() else {}
_all = len(list((R / "proof/e2e").glob("s*.py")))
chk("안정성", "화면 E2E 전부 통과 · 페이지 오류 0 (모든 시나리오·최신 코드)", e2e and len(e2e) == _all and _fresh("tmp/e2e-results.json") and all(v["pass"] for v in e2e.values()), f"{sum(v['pass'] for v in e2e.values())}/{len(e2e)} (시나리오 {_all}개)" + ("" if _fresh("tmp/e2e-results.json") else " · 결과가 코드보다 오래됨"))
# 2) UI·접근성
ux = json.loads((R / "tmp/ux/report.json").read_text()) if (R / "tmp/ux/report.json").exists() else {}
tot = {k: sum(len(v.get(k, [])) if isinstance(v.get(k), list) else 0 for v in ux.values()) for k in ("font", "contrast", "tap", "clip")}
ovx = sum(1 for v in ux.values() if v.get("overflowX", 0) > 1)
chk("UI·UX", f"접근성 위반 0 (글자16px·대비4.5·터치48px·잘림·넘침, {len(ux)}조합)", ux and _fresh("tmp/ux/report.json") and not any(tot.values()) and not ovx, f"{tot} 넘침 {ovx}" + ("" if _fresh("tmp/ux/report.json") else " · 결과가 코드보다 오래됨 → ./lab.sh ux 다시"))
css = (R / "static/app.css").read_text(encoding="utf-8"); js = (R / "static/app.js").read_text(encoding="utf-8")
chk("UI·UX", "누르는 느낌(눌림·탄성 전환) + 진동 + 움직임 줄이기 존중", ":active" in css and "navigator.vibrate" in js and "prefers-reduced-motion" in css)
chk("UI·UX", "첫 실행 안내(온보딩)·설정(글자 크기)", "function onboard" in js and '"zoom"' in js)
# 3) 음성·음향
chk("음성", "일레븐랩스 사용 + 실패 이유 진단 + 대체 음성(한국어 자연 음성 우선)", "/api/tts/status" in js and "bestKoVoice" in js)
chk("음향", "배경음악 2곡 이상(구역별) + 음성 중 덕킹", len(list((R / "static/audio").glob("bgm_*.mp3"))) >= 2 and "duck(" in js)
chk("음향", "음량 3종 따로 조절(목소리·효과음·음악) — 꿈결 스텝과 같은 수준", all(k in js for k in ("vol_voice", "vol_sfx", "vol_music")))
def lufs(p):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(p), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", out); return float(m[-1]) if m else None
sfx = {p.name: lufs(p) for p in list((R / "static/audio").glob("*.mp3")) if not p.name.startswith("bgm")}
spread = (max(sfx.values()) - min(sfx.values())) if sfx else 99
chk("음향", "효과음 크기 고르기(편차 6LU 이내)", spread <= 6, f"편차 {spread:.1f} LU")
# 4) 그림·콘텐츠
from importlib import util
art = (R / "static/art.js").read_text(encoding="utf-8"); blk = art[art.index("export const PETS"):art.index("export const SPECIES_NAME")]
pets = re.findall(r"^\s+([a-z]+):\s*\{ name:", blk, re.M)
have = [k for k in pets if all((R / f"static/pets/{k}_{p}.jpg").exists() for p in ("sit", "eat", "happy", "sleep"))]
chk("그림", f"반려동물 3D 그림 4포즈 × {len(pets)}종", len(have) == len(pets), f"{len(have)}/{len(pets)} 완료")
man = json.loads((R / "static/scenes/manifest.json").read_text(encoding="utf-8"))["scenes"]
used = set(re.findall(r'SCENE\("([a-z_]+)"\)|img: "([a-z_]+)"', js)); used = {a or b for a, b in used}
missing = [u for u in used if not (R / f"static/scenes/{u}.jpg").exists()]
chk("그림", "화면에서 쓰는 장면 그림 빠짐 0", not missing, f"없음: {missing}" if missing else "")
# 5) 권리·안전
chk("권리", "소리·그림 출처/라이선스 기록", (R / "static/audio/LICENSE.md").exists() and any((R / "static/sfx").glob("LICENSE*")) and all("license" in v for v in man.values()))
chk("안전", "모르는 번호 '받지 않기' 정답 · 실제 결제·호출 없음 표시", "받지 않기" in js and "실제 결제·호출은 일어나지 않아요" in js)
# 6) 성능(용량)
def first_screen_mb():
    """3D 마을을 끈 상태로 홈을 열었을 때 실제 받은 용량(MB). 서버는 8079 에 떠 있어야 한다."""
    code = r'''
import asyncio, json
from playwright.async_api import async_playwright
async def m():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); pg = await b.new_page(viewport={"width":390,"height":844})
    await pg.goto("http://127.0.0.1:8079/"); await pg.evaluate("localStorage.setItem('onboarded','true');localStorage.setItem('use3d','false')"); await pg.reload(); await pg.wait_for_timeout(2500)
    n = await pg.evaluate("performance.getEntriesByType('resource').reduce((a,e)=>a+(e.encodedBodySize||0),0)+(performance.getEntriesByType('navigation')[0].encodedBodySize||0)")
    print(json.dumps(n))
asyncio.run(m())'''
    env = dict(os.environ, PYTHONPATH=str(R), DSV_DB_PATH=str(pathlib.Path(tempfile.gettempdir()) / "dsv-qa.db"))
    srv = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--port", "8079"], cwd=R, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(3)
    try:
        out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=90).stdout.strip().splitlines()
        return float(out[-1]) / 1e6
    except Exception:
        return None
    finally:
        srv.terminate()
mb = first_screen_mb()
chk("성능", "첫 화면 전송량(3D 끔) 4MB 이하 · 3D 엔진·배경음악은 필요할 때만", mb is not None and mb <= 4, f"{mb:.2f}MB" if mb is not None else "측정 실패")
ok = all(r[2] for r in rows)
md = [f"# 상용 게임앱 수준 검수 (자동, {datetime.date.today()}) — {'통과' if ok else '미통과'}", "", "| 영역 | 기준 | 결과 | 근거 |", "|---|---|---|---|"]
md += [f"| {a} | {n} | {'✅' if o else '❌'} | {d} |" for a, n, o, d in rows]
md += ["", "실행: `./lab.sh e2e && ./lab.sh ux && python tools/qa_commercial.py`. 자동 검사가 못 보는 것(실제 어르신의 이해도·재미)은 사용자 시험으로 따로 확인한다."]
(R / "sdd/04_verify/commercial_qa.md").write_text("\n".join(md), encoding="utf-8"); print("\n".join(md)); sys.exit(0 if ok else 1)
