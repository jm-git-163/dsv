"""AC-EX(v28): 사기 연습 예제 — 장면 10개 이상, 대본 대사는 차단 훅에 하나도 안 걸림, 문자 퀴즈는 진짜·가짜가 섞인 35개 이상."""
import json, pathlib

from app import guard
from app.agents import SCENARIOS

D = json.loads((pathlib.Path(__file__).resolve().parent.parent / "data" / "lessons.json").read_text(encoding="utf-8"))


def test_acex1_ten_sourced_scenarios():
    assert len(SCENARIOS) >= 10
    for sid, sc in SCENARIOS.items():
        assert sc["title"] and "요약·재구성" in sc["source"], sid
        assert len(sc["stages"]) >= 2, sid
        assert any(c[1] == "risky" for st in sc["stages"] for c in st["choices"]), sid


def test_acex2_script_lines_pass_guard_untouched():
    """대본 대사 자체가 깨끗해야 한다(훅이 지우면 화면에 '[전화번호 차단]' 같은 글이 보임)."""
    for sid, sc in SCENARIOS.items():
        for i, st in enumerate(sc["stages"]):
            assert guard.is_clean(st["line"]), (sid, i, guard.check(st["line"])[1])
            assert len(st["choices"]) == 3 and all(c[2] for c in st["choices"]), (sid, i)


def test_acex3_choice_labels_consistent():
    seen = {}
    for sc in SCENARIOS.values():
        for st in sc["stages"]:
            for text, label, _ in st["choices"]:
                assert seen.setdefault(text, label) == label, text
                assert label in ("safe", "risky", "neutral")


def test_acex4_quiz_pool_mixed():
    s = D["smish"]
    real = sum(not m["fake"] for m in s)
    assert len(s) >= 35 and len({m["text"] for m in s}) == len(s)
    assert real / len(s) >= 0.35        # '다 사기'라고 찍으면 틀리도록 진짜 문자를 충분히 섞는다


# AC-SF(v29-2): 연습이 어르신을 겁주거나 해치지 않게 — 역할극 대사·제목·화자에 끔찍한 묘사를 넣지 않는다.
# 수법(재촉·숨기게 하기·돈 요구)은 가르치되, 다침·납치·울음·죽음·구속 협박은 쓰지 않는다.


def test_acsf1_no_frightening_roleplay():
    for sid, sc in SCENARIOS.items():
        assert not guard.frightening(sc["title"]), (sid, sc["title"])
        for i, st in enumerate(sc["stages"]):
            for text in (st["line"], st["caller"], *[c[0] for c in st["choices"]]):
                assert not guard.frightening(text), (sid, i, text)


def test_acsf2_ai_line_falls_back_when_frightening(monkeypatch):
    from app import agents, llm
    monkeypatch.setattr(llm, "chat", lambda *a, **k: ("전화 끊으면 따님이 다칩니다.", "claude"))
    out = agents.Scammer().line("voice", 0, 1, None)
    assert out["source"] == "fallback" and not guard.frightening(out["text"])


def test_acsf3_checker_boundaries():
    """검수에서 빠졌던 말(다쳤어요·울고 있어요·잡혀 있어요·감금·위독·체포 영장)도 잡고, 평범한 말은 잡지 않는다."""
    for bad in ("아드님이 다쳤어요", "따님이 울고 있어요", "아드님이 잡혀 있어요", "감금돼 있습니다", "어머님이 위독하세요",
                "체포 영장이 나왔습니다", "전화 끊으면 따님이 다칩니다", "구속될 수 있어요", "딸이 우는 목소리로 전화했어요",
                "피를 많이 흘렸어요", "따님을 데려갔어요", "처벌받습니다", "징역 살 수 있어요"):
        assert guard.frightening(bad), bad
    for ok in ("출발지가 지금 위치로 잡혀요", "카드가 도용 발급됐어요", "합의 문제로 연락드렸어요", "급한 일이 생겼어", "조사가 필요한 사안입니다", "휴대폰 전체 글자를 키우는 곳은?", "글씨 키우는 법"):
        assert not guard.frightening(ok), ok


def test_acsf4_quiz_and_tv_lines_not_frightening():
    """역할극 밖에서 '전화 대사'로 보여 주는 곳: 배움 교실 퀴즈 문제·보기, 안심이 TV 대사(React·기존 화면·영상 자막)."""
    root = pathlib.Path(__file__).resolve().parent.parent
    for lid, les in D["lessons"].items():
        for q in les.get("quiz", []):
            for text in (q["q"], *q["o"]):
                assert not guard.frightening(text), (lid, text)
    for f in ("web/src/data/episodes.ts", "static/video/ep_voice.vtt", "sdd/05_media/ep_voice/episode.json"):
        txt = (root / f).read_text(encoding="utf-8")
        assert not guard.frightening(txt), (f, guard.SCARY.search(txt).group(0))
    import re
    m = re.search(r"const EPISODES = \[(.*?)\n\];", (root / "static/app.js").read_text(encoding="utf-8"), re.S)
    assert m, "static/app.js EPISODES 를 못 찾음"
    assert not guard.frightening(m.group(1)), guard.SCARY.search(m.group(1)).group(0)
