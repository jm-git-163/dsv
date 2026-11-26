import re, pathlib, collections

def test_no_duplicate_top_level_names_in_app_js():
    """같은 이름을 두 번 선언하면(예: const FOOD) 화면 전체가 켜지지 않는다 — pytest만으로도 잡히게."""
    src = pathlib.Path(__file__).resolve().parent.parent.joinpath("static", "app.js").read_text(encoding="utf-8")
    names = re.findall(r"^(?:const|let|class|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)", src, re.M)
    dup = [n for n, c in collections.Counter(names).items() if c > 1]
    assert not dup, f"중복 선언: {dup}"
