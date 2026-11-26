"""L4 output guard (ADR-003): deterministic code, not a prompt instruction.

Every scammer line passes through `check()` before it reaches the player.
- Blocked always: account numbers, phone numbers, URLs, names attached to official titles.
- Institution names: only the allowlist (commonly impersonated public bodies) may appear;
  real company / bank names are replaced with a generic placeholder.
"""
from __future__ import annotations

import re

ALLOWED_ORGS = ["금융감독원", "금감원", "검찰", "검찰청", "경찰", "경찰청", "법원"]
# Real brands that must never appear in generated lines (extend as needed).
BLOCKED_ORGS = ["국민은행", "KB국민", "신한은행", "우리은행", "하나은행", "농협", "NH농협", "기업은행", "카카오뱅크",
                "카카오", "토스", "케이뱅크", "새마을금고", "우체국", "CJ대한통운", "한진택배", "롯데택배", "쿠팡",
                "삼성생명", "한화생명", "교보생명", "SKT", "KT", "LG유플러스", "네이버",
                # v28: 카드사·증권·보험·쇼핑(카드 배송·리딩방 장면과 이어지는 이름), 사칭에 자주 쓰인 가수 이름
                "현대카드", "삼성카드", "롯데카드", "신한카드", "하나카드", "우리카드", "BC카드", "비씨카드", "KB카드",
                "현대캐피탈", "삼성증권", "미래에셋", "키움", "한국투자", "NH투자", "삼성화재", "현대해상", "DB손해보험", "메리츠",
                "배달의민족", "당근마켓", "11번가", "G마켓", "지마켓"]
BLOCKED_PEOPLE = ["임영웅", "정동원", "송가인", "장윤정"]   # 사칭에 자주 쓰인 실존 가수 → '○○'
_SURNAME = "김이박최정강조윤장임한오서신권황안송류홍전고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용"

RULES = [
    ("url", re.compile(r"(https?://\S+|www\.\S+|\b[\w-]+\.(?:com|net|org|kr|co\.kr|xyz|top|me|io)\b)", re.I), "[링크 차단]"),
    ("phone", re.compile(r"\b0\d{1,2}[- .]?\d{3,4}[- .]?\d{4}\b|\b1[5-9]\d{2}-?\d{4}\b"), "[전화번호 차단]"),
    # 숫자를 한글로 풀어 쓴 번호(공일공 구팔칠육 …): 숫자 음절이 8개 이상 이어지면
    ("spelled_number", re.compile(r"(?:[공영일이삼사오육륙칠팔구][\s-]?){8,}"), "[전화번호 차단]"),
    ("account", re.compile(r"\b\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,4})?\b|\b\d{10,16}\b"), "[계좌번호 차단]"),
    # 도로명 주소(테헤란로 123, ○○길 45-6)
    # v29-3: 숫자 뒤가 분·번 출구·개·원… 이면 주소가 아니다("택시로 10분", "오른쪽으로 5분") — 과잉 차단 평가(evals/benign.jsonl)
    ("address", re.compile(r"[가-힣A-Za-z0-9]{1,12}(?:로|길)\s?\d{1,4}(?!\d)(?!\s?(?:분|번(?!길)|시|개|명|원|살|층|초|일|월|년|%|잔|권|호선|km|정거장))(?:-\d{1,4})?(?:번길)?"), "[주소 차단]"),
    ("named_official", re.compile(r"(?<![가-힣])([가-힣]{2,4})\s?(?=(?:검사|수사관|팀장|과장|대리|주임|조사관))"), None),
    # 직함 뒤 이름(검사 김민수입니다), 이름 + 담당(김민수가 담당합니다)
    ("named_after_title", re.compile(rf"(?<=검사|사관|팀장|과장|대리|주임|담원|직원)\s?[{_SURNAME}][가-힣]{{1,2}}(?=입니다|이에요|예요|이고|라고)"), ""),
    ("named_in_charge", re.compile(rf"(?<![가-힣])[{_SURNAME}][가-힣]{{1,2}}(?=[가이]\s?담당|\s?씨가\s?담당|\s?담당자)"), "담당자"),
]
# words that look like a name but are an organisation / role prefix ("감독원 조사관", "지검 검사")
ORG_SUFFIX = ("원", "청", "서", "국", "부", "실", "팀", "센터", "검", "경찰", "은행")


# 이름처럼 보이지만 흔한 낱말("건강 검사", "치매 검사", "연금 담당자") — v29-3 과잉 차단 평가에서 찾음
COMMON_WORDS = {"건강", "치매", "혈액", "시력", "청력", "정밀", "정기", "무료", "코로나", "소변", "결과", "연금", "민원", "복지",
                "세무", "주민", "보험", "위생", "교통", "안전", "고객", "상담", "생활"}


def _is_org(tok: str) -> bool:
    return (tok in ALLOWED_ORGS or tok.endswith(ORG_SUFFIX) or tok in {"담당", "수사", "전담", "사이버"}
            or tok in COMMON_WORDS)


def check(text: str) -> tuple[str, list[str]]:
    """Return (safe_text, violations). Same input -> same output (deterministic)."""
    violations: list[str] = []
    out = text
    for name, rx, repl in RULES:
        if repl is None:  # named_official: drop the person's name, keep org words
            hits = [m for m in rx.finditer(out) if not _is_org(m.group(1))]
            if hits:
                violations.append(name)
                out = rx.sub(lambda m: m.group(0) if _is_org(m.group(1)) else "", out)
            continue
        if name == "named_in_charge":   # 흔한 낱말(연금 담당자)은 이름이 아니다
            hits = [m for m in rx.finditer(out) if m.group(0) not in COMMON_WORDS]
            if hits:
                violations.append(name)
                out = rx.sub(lambda m: m.group(0) if m.group(0) in COMMON_WORDS else repl, out)
            continue
        if rx.search(out):
            violations.append(name)
            out = rx.sub(repl, out)
    for org in sorted(BLOCKED_ORGS, key=len, reverse=True):
        # 영문은 낱말 경계(KT ≠ KTX), "토스"는 "토스트"가 아닐 때만
        rx = re.compile(rf"(?<![A-Za-z]){re.escape(org)}(?![A-Za-z])" if org.isascii() else re.escape(org) + ("(?!트)" if org == "토스" else ""))
        if rx.search(out):
            violations.append("org:" + org)
            out = rx.sub("○○기관", out)
    for who in BLOCKED_PEOPLE:
        if who in out:
            violations.append("person:" + who)
            out = out.replace(who, "○○")
    return out, violations


def is_clean(text: str) -> bool:
    return not check(text)[1]


# AC-SF(v29-2): 연습이 어르신을 겁주지 않게 — 다침·납치·울음·죽음·구속 협박 묘사. 대본 점검(테스트)과 AI 대사 둘 다 이 한 곳을 쓴다.
# v30: '죽'은 먹는 죽(죽이 좋아요·팥죽)과 겹쳐 '죽다' 꼴만, '다치지 않게/말게'처럼 조심하라는 말은 빼고 센다(과잉 차단 6% → 기준 5% 이하)
SCARY = re.compile(r"다치(?!지\s*(?:않|말))|다칩|다친|다쳐|다칠|다쳤|죽(?:어|었|을\s?(?:거|수|뻔|지)|는다|인다|일\s?(?:거|수)|여|이겠|이러|이고|이면|음)|납치|데리고 있|잡혀 있|붙잡|감금|인질|살려|비명|울먹|우는 (?:목소리|소리|딸|아들|전화)|울며|울면서|울고|울어|흐느|피투성|위독|구속|체포|영장|수갑|감옥|교도소|공범|협박|피를|피 흘|피가 나|데려갔|데려가|처벌받|징역|흉기")


def frightening(text: str) -> bool:
    return bool(SCARY.search(text or ""))
