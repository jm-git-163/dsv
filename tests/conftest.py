import os, sys, pathlib, tempfile
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("DSV_DB_PATH", str(pathlib.Path(tempfile.mkdtemp()) / "test.db"))
for k in ("AZURE_OPENAI_ENDPOINT", "AZURE_OPENAI_DEPLOYMENT", "CLAUDE_EFFORT", "CLAUDE_MODEL", "LLM_DAILY_CAP"):
    os.environ.pop(k, None)   # tests run in deterministic mock mode
os.environ["DSV_LLM"] = "mock"   # .env 에 ANTHROPIC_API_KEY 가 있어도 테스트는 진짜 AI를 부르지 않는다(비용·결과 고정)
