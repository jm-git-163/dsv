"""문서 형식 검사(doc lint, 대조표 #21·46·47·129): 사람이 고치다 깨지기 쉬운 규칙을 테스트로 묶는다.
- EARS: AC ID 유일 · 패턴 열 값 · 패턴별 조건절(When/하면 · While/동안 · If · Where)
- AC ↔ 추적표 1:1 (sdd/01_planning/10_test/README.md)
- ADR 4섹션(맥락·결정·근거·기각 대안·결과)
- 영향평가 8절 · todos 5절 · 데이터 계보 4절
"""
import pathlib
import re

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC = ROOT / "sdd/01_planning/01_feature/dsv_feature_spec.md"
TRACE = ROOT / "sdd/01_planning/10_test/README.md"
ADRS = sorted((ROOT / "sdd/01_planning/03_architecture").glob("ADR-*.md"))
PATTERN_KW = {"Event": r"When|하면|되면|오면|으면|면,|면 ", "State": r"While|동안", "Unwanted": r"If|않|안 된|금지|면",
              "Optional": r"Where", "Ubiquitous": r"."}


def spec_rows():
    rows = []
    for line in SPEC.read_text(encoding="utf-8").splitlines():
        c = [x.strip() for x in line.split("|")]
        if len(c) > 3 and re.fullmatch(r"AC-[A-Z0-9]+", c[1] or ""):
            rows.append(c)
    return rows


def test_ac_ids_are_unique():
    ids = [r[1] for r in spec_rows()]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    assert not dup, f"AC ID 중복: {dup}"


def test_ears_pattern_and_trigger_clause():
    bad = []
    for r in spec_rows():
        if r[1][3:].isdigit():            # 첫 표(AC-01~13)는 패턴 열이 없는 옛 형식
            continue
        pat, text = r[2], r[3]
        if pat not in PATTERN_KW:
            bad.append((r[1], "패턴 열 없음", pat[:20]))
        elif not re.search(PATTERN_KW[pat], text):
            bad.append((r[1], pat, "조건절 없음"))
    assert not bad, bad


def test_header_count_matches_rows():
    head = SPEC.read_text(encoding="utf-8").splitlines()[2]
    n = int(re.search(r"수용 기준 (\d+)개", head).group(1))
    assert n == len(spec_rows())


def test_every_ac_is_in_trace_table_and_vice_versa():
    spec = {r[1] for r in spec_rows()}
    trace = set(re.findall(r"^\| (AC-[A-Z0-9]+) \|", TRACE.read_text(encoding="utf-8"), re.M))
    assert spec == trace, {"추적표에 없음": sorted(spec - trace), "명세에 없음": sorted(trace - spec)}


@pytest.mark.parametrize("adr", ADRS, ids=[a.stem for a in ADRS])
def test_adr_has_four_sections(adr):
    heads = set(re.findall(r"^## (.+?)\s*$", adr.read_text(encoding="utf-8"), re.M))
    need = {"맥락", "결정", "근거", "기각 대안", "결과"}
    assert need <= {h.split(" ")[0] if h.startswith(("맥락", "결정", "근거", "결과")) else h for h in heads}, (adr.name, sorted(need - heads))


def test_impact_assessment_has_eight_sections():
    t = (ROOT / "sdd/04_verify/01_feature/ai_impact_assessment.md").read_text(encoding="utf-8")
    nums = re.findall(r"^## (\d)\.", t, re.M)
    assert nums[:8] == [str(i) for i in range(1, 9)]


def test_todos_have_five_sections():
    t = (ROOT / "sdd/02_plan/01_feature/dsv_todos.md").read_text(encoding="utf-8")
    for h in ["Domain Summary", "Feature Items", "Acceptance", "Current Notes", "Latest Verification"]:
        assert re.search(rf"^## {h}", t, re.M), h


def test_lineage_has_four_sections():
    t = (ROOT / "sdd/01_planning/04_data/origin_lineage.md").read_text(encoding="utf-8")
    for h in ["Origin", "Processing", "Lineage", "Known Limitations"]:
        assert re.search(rf"^## {h}", t, re.M), h
