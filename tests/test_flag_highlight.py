"""AC-FL: 가짜 문자는 답한 뒤 수상한 부분이 하나 이상 형광으로 보여야 한다 → 모든 가짜 문자가 FLAG_RE 에 걸리는지(화면과 같은 규칙)."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = (ROOT / "web" / "src" / "pages" / "smish" / "SmishQuiz.tsx").read_text(encoding="utf-8")
pat = re.search(r"const FLAG_RE = /(.+)/g;", SRC).group(1).replace("\\/", "/")
FLAG = re.compile(pat)


def test_every_fake_message_has_a_highlight():
    D = json.loads((ROOT / "data" / "lessons.json").read_text(encoding="utf-8"))
    missing = [m["text"][:30] for m in D["smish"] if m["fake"] and not FLAG.search(m["text"])]
    assert missing == []
