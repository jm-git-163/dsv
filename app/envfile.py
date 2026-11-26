"""로컬 실행용 .env 읽기(한 곳). 서버 시작 때 한 번만 읽는다.

- 값이 적힌 항목은 .env 가 우선한다(윈도우 환경변수에 예전 키가 남아 있으면 그것이 쓰여 헷갈렸다 — v21).
- 빈 값(KEY=)은 무시해서 Azure 앱 설정 같은 기존 환경변수를 지우지 않는다.
- 키 값은 어디에도 출력하지 않는다.
"""
from __future__ import annotations

import os
import pathlib

_PATH = pathlib.Path(__file__).resolve().parent.parent / ".env"
_done = False
NAMES: list[str] = []   # .env 에서 값이 있는 항목의 '이름'만(점검 화면용, 값은 절대 담지 않음)


def _decode(raw: bytes) -> str:
    # 메모장 '유니코드' 저장(UTF-16)도 읽는다
    if raw[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return raw.decode("utf-16")
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        return raw.decode("cp949", errors="ignore")


def load() -> None:
    global _done
    if _done:
        return
    _done = True
    if not _PATH.exists():
        return
    for ln in _decode(_PATH.read_bytes()).splitlines():
        s = ln.strip()
        if s.lower().startswith("export "):
            s = s[7:].strip()
        if "=" in s and not s.startswith("#"):
            k, v = s.split("=", 1)
            k, v = k.strip().upper(), v.strip().strip('"').strip("'").strip()
            if k and v:
                os.environ[k] = v
                NAMES.append(k)
