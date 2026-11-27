"""하네스 훅 동작 테스트(대조표 #110·#192) — 훅 파일은 바꾸지 않고, 같은 입력(JSON stdin)을 넣어 exit 코드만 본다.
exit 2 = 막음(PreToolUse), exit 0 = 통과. 위험한 명령 문자열은 조각을 이어 붙여 만든다(이 파일을 다루는 셸 명령이 훅에 걸리지 않게)."""
import json, pathlib, subprocess, sys
import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
HOOK = ROOT / ".claude" / "hooks" / "guard_destructive.py"
J = " ".join


def run_hook(cmd: str) -> int:
    r = subprocess.run([sys.executable, str(HOOK)], input=json.dumps({"tool_input": {"command": cmd}}),
                       capture_output=True, text=True, cwd=ROOT)
    return r.returncode


@pytest.mark.parametrize("cmd", [
    J(["rm", "-rf", "/"]),
    "sqlite3 app.db '" + J(["DROP", "TABLE", "sessions"]) + "'",
    "sqlite3 app.db \"" + J(["delete", "from", "logs"]) + "\"",
    "psql -c '" + J(["TRUNCATE", "events"]) + "'",
    J(["az", "group", "delete", "-n", "rg-x", "--yes"]),
])
def test_destructive_commands_are_blocked(cmd):
    assert run_hook(cmd) == 2


@pytest.mark.parametrize("cmd", [
    "python -m pytest -q tests",
    "git status",
    "sqlite3 app.db 'SELECT count(*) FROM sessions'",
    "az webapp show -g rg-dsv20733 -n app-dsv20733",
])
def test_normal_commands_pass(cmd):
    assert run_hook(cmd) == 0


def test_hooks_are_registered_in_settings():
    s = json.loads((ROOT / ".claude" / "settings.json").read_text(encoding="utf-8"))
    cmds = [h["command"] for m in s["hooks"]["PreToolUse"] for h in m["hooks"]]
    assert any("guard_destructive.py" in c for c in cmds)
    assert any("pre_commit_secret_scan.py" in c for c in cmds)
    deny = s["permissions"]["deny"]
    assert "Read(./.env*)" in deny and "Bash(az group delete*)" in deny
    assert "mcp__dsv-docs__write_file" in deny                 # 문서 MCP 는 읽기 전용(대조표 #102)
