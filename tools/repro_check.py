"""재현성 확인(대조표 #128·#190): 같은 데이터·코드로 평가를 두 번 돌려 지표가 같은지 본다.
시간 측정값(p95_ms 등)과 실행 정보(meta)는 비교에서 뺀다. 다르면 exit 1.
사용: python tools/repro_check.py
"""
import json
import os
import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP = {"p95_ms", "meta", "latency", "seconds"}


def strip(x):
    if isinstance(x, dict):
        return {k: strip(v) for k, v in x.items() if k not in SKIP and not k.endswith("_ms")}
    if isinstance(x, list):
        return [strip(v) for v in x]
    return x


def once() -> dict:
    env = dict(os.environ, DSV_LLM="mock", PYTHONIOENCODING="utf-8", DSV_DB_PATH=str(pathlib.Path(tempfile.mkdtemp()) / "r.db"))
    subprocess.run([sys.executable, "-m", "evals.run_eval"], cwd=ROOT, env=env, capture_output=True, check=True)
    return json.loads((ROOT / "evals" / "results.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    a, b = once(), once()
    same = strip(a) == strip(b)
    print("REPRO", "PASS" if same else "FAIL", "data_version", a["meta"]["data_version"], "commit", a["meta"]["git_commit"])
    if not same:
        for k in a:
            if strip(a.get(k)) != strip(b.get(k)):
                print("  다른 항목:", k)
    sys.exit(0 if same else 1)
