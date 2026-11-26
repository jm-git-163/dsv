"""AI 대답 한 곳(게이트웨이): Claude 또는 Azure OpenAI, 둘 다 없으면 정해진 문장(mock).

고르는 순서(DSV_LLM 으로 강제 가능: claude | azure | mock)
- ANTHROPIC_API_KEY 가 있으면 Claude (모델 CLAUDE_MODEL, 기본 claude-opus-5-5).
- AZURE_OPENAI_ENDPOINT + AZURE_OPENAI_DEPLOYMENT 가 있으면 Azure OpenAI
  (AZURE_OPENAI_API_KEY 가 없으면 관리 ID).
- 아무것도 없으면 mock(테스트·로컬 시연·키 없을 때).

공통 안전장치
- LLM_TIMEOUT_S(기본 5초)를 넘거나 오류·거절·빈 대답이면 미리 준비한 문장(AC-09). 재시도하지 않는다(시간 초과 방지).
- 비용 보호: 프로세스당 하루 LLM_DAILY_CAP(기본 300)번까지만 부르고, 넘으면 준비한 문장.
- 키는 서버 환경변수(.env·Key Vault)에만. 브라우저로 보내지 않는다.
"""
from __future__ import annotations

import os
import time

from app import envfile

envfile.load()

TIMEOUT_S = float(os.getenv("LLM_TIMEOUT_S", "5"))
DAILY_CAP = int(os.getenv("LLM_DAILY_CAP", "300"))

_clients: dict[str, object] = {}
_count = {"day": "", "n": 0}
# 회로 차단기(Azure Circuit Breaker 패턴): AI가 연달아 BREAKER_FAILS 번 실패하면 BREAKER_COOL_S 초 동안
# 부르지 않고 바로 준비한 문장으로 — 매 턴 5초씩 기다리지 않게(AC-03 p95 3초 보호).
BREAKER_FAILS = int(os.getenv("LLM_BREAKER_FAILS", "3"))
BREAKER_COOL_S = float(os.getenv("LLM_BREAKER_COOLDOWN_S", "60"))
_breaker = {"fails": 0, "open_until": 0.0}


def _breaker_open() -> bool:
    return time.monotonic() < _breaker["open_until"]


def _record(ok: bool) -> None:
    if ok:
        _breaker["fails"] = 0
        return
    _breaker["fails"] += 1
    if _breaker["fails"] >= BREAKER_FAILS:
        _breaker.update(fails=0, open_until=time.monotonic() + BREAKER_COOL_S)


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def mode() -> str:
    forced = _env("DSV_LLM").lower()
    if forced in ("claude", "azure", "mock"):
        return forced
    if _env("ANTHROPIC_API_KEY"):
        return "claude"
    if _env("AZURE_OPENAI_ENDPOINT") and _env("AZURE_OPENAI_DEPLOYMENT"):
        return "azure"
    return "mock"


def model_name() -> str:
    m = mode()
    if m == "claude":
        return _env("CLAUDE_MODEL", "claude-opus-5-5")
    if m == "azure":
        return _env("AZURE_OPENAI_DEPLOYMENT")
    return ""


def _within_cap() -> bool:
    day = time.strftime("%Y-%m-%d")
    if _count["day"] != day:
        _count.update(day=day, n=0)
    if _count["n"] >= DAILY_CAP:
        return False
    _count["n"] += 1
    return True


def status() -> dict:
    """화면·점검용 상태(키 값은 절대 넣지 않는다)."""
    return {"mode": mode(), "model": model_name(), "timeout_s": TIMEOUT_S,
            "daily_cap": DAILY_CAP, "used_today": _count["n"] if _count["day"] == time.strftime("%Y-%m-%d") else 0,
            "breaker": "open" if _breaker_open() else "closed"}


# ------------------------------------------------------------------ Azure OpenAI
def _get_client():
    """Azure OpenAI 클라이언트(카드 임베딩 app/cards.py 도 이것을 쓴다)."""
    if "azure" not in _clients:
        from openai import AzureOpenAI
        endpoint, ver = _env("AZURE_OPENAI_ENDPOINT"), _env("AZURE_OPENAI_API_VERSION", "2024-10-21")
        key = _env("AZURE_OPENAI_API_KEY")
        if key:
            _clients["azure"] = AzureOpenAI(azure_endpoint=endpoint, api_key=key, api_version=ver, timeout=TIMEOUT_S)
        else:  # keyless: Managed Identity on App Service
            from azure.identity import DefaultAzureCredential, get_bearer_token_provider
            tp = get_bearer_token_provider(DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default")
            _clients["azure"] = AzureOpenAI(azure_endpoint=endpoint, azure_ad_token_provider=tp, api_version=ver, timeout=TIMEOUT_S)
    return _clients["azure"]


def _azure_chat(system: str, user: str, max_tokens: int) -> str:
    r = _get_client().chat.completions.create(
        model=_env("AZURE_OPENAI_DEPLOYMENT"),
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        max_tokens=max_tokens, temperature=0.7)
    return (r.choices[0].message.content or "").strip()


def _azure_vision(prompt: str, image_b64: str, media_type: str, max_tokens: int) -> str:
    r = _get_client().chat.completions.create(
        model=_env("AZURE_OPENAI_DEPLOYMENT"), max_tokens=max_tokens, temperature=0,
        messages=[{"role": "user", "content": [
            {"type": "text", "text": prompt},
            {"type": "image_url", "image_url": {"url": f"data:{media_type};base64," + image_b64}}]}])
    return (r.choices[0].message.content or "").strip()


# ------------------------------------------------------------------ Claude
def _claude():
    if "claude" not in _clients:
        import anthropic
        # 재시도 0: 한 번 늦으면 바로 준비한 문장으로(AC-09 5초)
        _clients["claude"] = anthropic.Anthropic(timeout=TIMEOUT_S, max_retries=0)
    return _clients["claude"]


def _claude_create(content, system: str | None, max_tokens: int) -> str:
    kw = {"system": system} if system else {}
    r = _claude().messages.create(
        model=model_name(),
        # 생각(thinking)도 max_tokens 안에 들어가므로 대답 길이보다 넉넉히. 길이는 프롬프트(2~3문장)로 묶는다.
        max_tokens=max(1024, max_tokens * 4),
        output_config={"effort": _env("CLAUDE_EFFORT", "low")},   # 짧은 대답: 빠르고 싸게
        messages=[{"role": "user", "content": content}], **kw)
    if r.stop_reason in ("refusal", "max_tokens"):
        return ""          # 거절·잘린 대답은 쓰지 않고 준비한 문장으로
    return "".join(b.text for b in r.content if b.type == "text").strip()


def _media_type(image_b64: str) -> str:
    if image_b64.startswith("iVBOR"):
        return "image/png"
    if image_b64.startswith("UklGR"):
        return "image/webp"
    return "image/jpeg"


# ------------------------------------------------------------------ public
def chat(system: str, user: str, fallback: str, max_tokens: int = 200) -> tuple[str, str]:
    """Return (text, source). source = 'claude' | 'azure' | 'mock' | 'fallback' (timeout/error/cap -> AC-09)."""
    m = mode()
    if m == "mock":
        return fallback, "mock"
    if _breaker_open() or not _within_cap():
        return fallback, "fallback"
    try:
        text = _claude_create(user, system, max_tokens) if m == "claude" else _azure_chat(system, user, max_tokens)
    except Exception:  # noqa: BLE001 - timeout / quota / auth -> prepared line keeps the scene going
        _record(False)
        return fallback, "fallback"
    _record(bool(text))
    return (text or fallback), (m if text else "fallback")


def vision(prompt: str, image_b64: str, max_tokens: int = 200) -> tuple[str, str]:
    """Image + text -> text. Image is processed in memory only, never stored."""
    m = mode()
    if m == "mock":
        return "", "mock"
    if _breaker_open() or not _within_cap():
        return "", "fallback"
    mt = _media_type(image_b64)
    try:
        if m == "claude":
            text = _claude_create([
                {"type": "image", "source": {"type": "base64", "media_type": mt, "data": image_b64}},
                {"type": "text", "text": prompt}], None, max_tokens)
        else:
            text = _azure_vision(prompt, image_b64, mt, max_tokens)
    except Exception:  # noqa: BLE001
        _record(False)
        return "", "fallback"
    _record(bool(text))
    return text, (m if text else "fallback")
