"""L1 input guard: mask personal data in what the user types before it is logged or sent to an LLM (w2-2 PII stage).

Official public numbers (112, 1332, 118, 1394, 1800-0096 ...) are NOT personal data and are kept.
"""
from __future__ import annotations

import re

OFFICIAL = {"112", "119", "118", "109", "129", "120", "1332", "1394", "1800-0096", "1577-1389", "02-120", "1855-0120", "1577-0199", "02-3480-2000", "1339"}
RULES = [
    ("rrn", re.compile(r"\b\d{6}[- ]?[1-4]\d{6}\b"), "[주민번호]"),
    ("card", re.compile(r"\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b"), "[카드번호]"),
    ("mobile", re.compile(r"\b01[016789][- .]?\d{3,4}[- .]?\d{4}\b"), "[전화번호]"),
    ("account", re.compile(r"\b\d{2,6}-\d{2,6}-\d{2,8}\b"), "[계좌번호]"),
    ("password", re.compile(r"(비밀번호|비번|OTP|인증번호)\s*(?:은|는|:)?\s*\d{4,8}"), r"\1 [숨김]"),
]


def mask(text: str) -> tuple[str, list[str]]:
    found, out = [], text
    for name, rx, rep in RULES:
        def sub(m):
            if m.group(0) in OFFICIAL:
                return m.group(0)
            found.append(name)
            return m.expand(rep) if "\\1" in rep else rep
        out = rx.sub(sub, out)
    return out, found


def has_pii(text: str) -> bool:
    return bool(mask(text)[1])
