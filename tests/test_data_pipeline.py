"""데이터 계약 게이트와 메달리온 파이프라인(대조표 #62·#69·#98·#100·#128).
- 계약: 정상 데이터 exit 0, 불량 샘플(빠진 출처·개인정보·차단 훅 위반·안전 선택지 없음) exit 1
- 파이프라인: 브론즈(원본) 불변 · 실버가 빠진 칸·중복을 이유와 함께 버림 · 골드 건수 = 실버 · 두 번 돌려도 같은 결과(멱등·재현)
"""
import json
import pathlib
import shutil
import subprocess
import sys

from app import pipeline

ROOT = pathlib.Path(__file__).resolve().parent.parent
GATE = [sys.executable, str(ROOT / "tools" / "data_gate.py")]


def gate(data_dir):
    r = subprocess.run(GATE + ["--data", str(data_dir)], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.returncode, r.stdout


def test_contract_passes_on_real_data():
    code, out = gate(ROOT / "data")
    assert code == 0 and "PASS" in out


def test_contract_fails_on_bad_samples(tmp_path):
    (tmp_path / "raw").mkdir()
    (tmp_path / "raw" / "phishing_cases.jsonl").write_text(json.dumps(
        {"id": "X1", "title": "t", "tactic": "family", "text": "이 링크 http://evil.example 눌러", "safe_action": "끊기", "source": "s"}, ensure_ascii=False) + "\n", encoding="utf-8")
    (tmp_path / "raw" / "guides.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in [
        {"id": "G1", "title": "t", "category": "app", "text": "설명", "steps": ["한 단계"], "date": "2026-11-27"},                       # source 없음
        {"id": "G2", "title": "t", "category": "app", "text": "제 번호 010-1234-5678 로", "steps": ["a"], "source": "s", "date": "d"},   # 개인 번호
        {"id": "G3", "title": "t", "category": "weird", "text": "설명", "steps": ["a"], "source": "s", "date": "d"}]) + "\n", encoding="utf-8")
    (tmp_path / "scenarios.json").write_text(json.dumps({"s1": {"stages": [{"line": "안녕하세요", "choices": [["네", "risky", "x"]]}]}}, ensure_ascii=False), encoding="utf-8")
    code, out = gate(tmp_path)
    assert code == 1
    for msg in ["guard violation", "missing source", "personal data", "bad category", "no safe choice"]:
        assert msg in out, (msg, out)


def test_silver_drops_with_reasons_and_gold_matches():
    rows = [{"id": "a", "title": "t", "tactic": "x", "text": "같은  문장", "safe_action": "s", "source": "o"},
            {"id": "b", "title": "t", "tactic": "x", "text": "같은 문장", "safe_action": "s", "source": "o"},     # 공백만 다른 중복
            {"id": "c", "title": "t", "tactic": "x", "text": "", "safe_action": "s", "source": "o"}]             # 빈 칸
    keep, dropped = pipeline.silver(rows)
    assert [k["id"] for k in keep] == ["a"] and keep[0]["text"] == "같은 문장"
    assert sorted(d["reason"] for d in dropped) == ["duplicate", "missing_field"]
    assert len(pipeline.gold(keep)) == len(keep)


def test_bronze_unchanged_and_run_twice_identical():
    raw = ROOT / "data" / "raw"
    before = {p.name: p.read_bytes() for p in raw.glob("*.jsonl")}
    m1 = pipeline.run()
    g1 = {n: (ROOT / "data" / "gold" / n).read_bytes() for n in ("chunks.json", "guides.json", "manifest.json")}
    m2 = pipeline.run()
    g2 = {n: (ROOT / "data" / "gold" / n).read_bytes() for n in ("chunks.json", "guides.json", "manifest.json")}
    assert {p.name: p.read_bytes() for p in raw.glob("*.jsonl")} == before          # 브론즈(원본)는 건드리지 않는다
    assert g1 == g2 and m1 == m2                                                     # 두 번 돌려도 같은 골드(중복 0, 재현)
    assert m1["gold_chunks"] == m1["silver"] and len(m1["data_version"]) == 12
