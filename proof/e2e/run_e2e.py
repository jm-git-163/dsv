"""화면(E2E) 점검 실행기: 서버를 띄우고 proof/e2e/s*.py 를 차례로 돌려 tmp/e2e-results.json 에 기록한다.
캡처는 tmp/e2e/*.png. 필요: playwright + Chrome. 실행: python proof/e2e/run_e2e.py
판정: 스크립트가 0으로 끝나고, 출력에 페이지 오류(ERR/pageerror)가 없으면 PASS."""
import glob, json, os, pathlib, re, subprocess, sys, tempfile, time, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = os.getenv("DSV_E2E_PORT", "8077")
env = dict(os.environ, PYTHONPATH=str(ROOT), DSV_DB_PATH=str(pathlib.Path(tempfile.gettempdir()) / "dsv-e2e.db"),
           DSV_E2E_BASE=f"http://127.0.0.1:{PORT}", KAKAO_JS_KEY=os.getenv("KAKAO_JS_KEY", "e2e-test-key"),
           DSV_LLM="mock")   # 화면 점검은 정해진 문장으로(진짜 AI 호출 비용·결과 흔들림 없음)
srv = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--port", PORT], cwd=ROOT, env=env,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(40):
        try: urllib.request.urlopen(f"http://127.0.0.1:{PORT}/healthz", timeout=1); break
        except Exception: time.sleep(.5)
    res = {}
    only = set(sys.argv[1:])
    for f in sorted(glob.glob(str(ROOT / "proof" / "e2e" / "s*.py"))):
        if only and pathlib.Path(f).stem not in only: continue
        name = pathlib.Path(f).stem
        try:
            p = subprocess.run([sys.executable, f], cwd=ROOT, env=env, capture_output=True, text=True, timeout=180)
            out = (p.stdout + p.stderr)[-2000:]
            bad = p.returncode != 0 or re.search(r"\bERR\b|pageerror|errors \[['\"]", out)
            res[name] = {"pass": not bad, "tail": out[-300:]}
        except subprocess.TimeoutExpired:
            res[name] = {"pass": False, "tail": "timeout"}
        print(("PASS " if res[name]["pass"] else "FAIL ") + name, flush=True)
    (ROOT / "tmp").mkdir(exist_ok=True)
    json.dump(res, open(ROOT / "tmp" / "e2e-results.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("E2E", sum(v["pass"] for v in res.values()), "/", len(res))
    sys.exit(0 if all(v["pass"] for v in res.values()) else 1)
finally:
    srv.terminate()
    if os.name == "nt":   # 윈도우 가상환경 python 은 실제 서버를 자식 프로세스로 띄워 terminate 로는 남는다 → 다음 실행이 옛 서버를 점검하게 됨
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(srv.pid)], capture_output=True)
