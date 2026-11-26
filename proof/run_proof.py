"""proof: build -> AC tests -> eval -> data gate. Writes tmp/proof-results.json (AC별 PASS/FAIL)."""
import json, os, pathlib, re, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
os.chdir(ROOT)
env = dict(os.environ, PYTHONPATH=str(ROOT), DSV_DB_PATH=str(pathlib.Path(tempfile.mkdtemp()) / "proof.db"))
steps = {}
def run(name, cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, env=env)
    steps[name] = {"ok": r.returncode == 0, "tail": (r.stdout + r.stderr)[-600:]}
    return r
run("build", [sys.executable, "-m", "app.pipeline"])
run("data_gate", [sys.executable, "tools/data_gate.py"])
t = run("tests", [sys.executable, "-m", "pytest", "-q", "-rA", "tests"])
acs = {m.group(2): m.group(1) for m in re.finditer(r"^(PASSED|FAILED|ERROR) tests/\S+::(test_\S+)", t.stdout, re.M)}
run("eval", [sys.executable, "-m", "evals.run_eval"])
out = {"ok": all(s["ok"] for s in steps.values()), "steps": {k: v["ok"] for k, v in steps.items()}, "ac": acs}
(ROOT / "tmp").mkdir(exist_ok=True)
(ROOT / "tmp" / "proof-results.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("PROOF", "PASS" if out["ok"] else "FAIL", json.dumps(out["steps"]))
sys.exit(0 if out["ok"] else 1)
