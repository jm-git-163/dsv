"""PreToolUse hook on `git commit`: scan staged diff for secrets. exit 2 blocks the commit."""
import json, re, subprocess, sys
cmd = json.load(sys.stdin).get("tool_input", {}).get("command", "")
if "git commit" not in cmd:
    sys.exit(0)
diff = subprocess.run(["git", "diff", "--cached"], capture_output=True, text=True).stdout
PAT = re.compile(r"(AZURE_OPENAI_API_KEY\s*=\s*\S{8,}|AccountKey=|-----BEGIN (RSA )?PRIVATE KEY|sk-[A-Za-z0-9]{20,}|InstrumentationKey=)")
if PAT.search(diff):
    print("secret-like value in staged diff; use Key Vault / env vars", file=sys.stderr)
    sys.exit(2)
sys.exit(0)
