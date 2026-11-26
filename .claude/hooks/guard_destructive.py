"""PreToolUse hook: block destructive shell/SQL. exit 2 = block (stderr goes to the model); exit 0 = allow."""
import json, re, sys
cmd = json.load(sys.stdin).get("tool_input", {}).get("command", "")
BAD = re.compile(r"rm\s+-rf\s+/|\bDROP\s+TABLE\b|\bTRUNCATE\b|\bDELETE\s+FROM\b|az\s+group\s+delete|mkfs|:\(\)\{", re.I)
if BAD.search(cmd):
    print(f"blocked destructive command: {cmd[:80]}", file=sys.stderr)
    sys.exit(2)
sys.exit(0)
