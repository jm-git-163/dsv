"""ElevenLabs 음성(선택). 키가 없으면 None → 화면은 브라우저 기본 음성으로 대체.
- 키는 서버 환경변수(ELEVENLABS_API_KEY, Azure에서는 Key Vault 참조)에만 둔다. 브라우저로 보내지 않는다.
- 같은 문장은 디스크에 mp3로 캐시해 크레딧을 다시 쓰지 않는다(안내 문장은 대부분 고정).
- 비용 보호: 문장 길이 상한, 프로세스당 하루 생성 상한.
"""
from __future__ import annotations
import hashlib, json, os, pathlib, time, urllib.request, urllib.error

# 로컬 실행용: 프로젝트 폴더의 .env 파일(KEY=값)을 읽는다(규칙은 app/envfile.py 한 곳).
from app import envfile
envfile.load()

# 이름을 조금 다르게 적어도 찾는다(예: ELEVEN_API_KEY, XI_API_KEY)
_KEY_NAMES = ("ELEVENLABS_API_KEY", "ELEVEN_LABS_API_KEY", "ELEVENLABS_KEY", "ELEVEN_API_KEY", "XI_API_KEY")
KEY = next((os.environ[n].strip() for n in _KEY_NAMES if os.environ.get(n, "").strip()), "")
VOICE = os.getenv("ELEVENLABS_VOICE_ID", "")
MODEL = os.getenv("ELEVENLABS_MODEL", "eleven_multilingual_v2")
MAX_CHARS = 220
DAILY_CAP = int(os.getenv("ELEVENLABS_DAILY_CAP", "400"))
CACHE = pathlib.Path(os.getenv("DSV_TTS_CACHE", "/tmp/dsv-tts"))
_count = {"day": "", "n": 0}

STATUS = {"reason": "", "http": None, "voice_name": ""}
_PICK = pathlib.Path(os.getenv("DSV_TTS_CACHE", "/tmp/dsv-tts")) / "voice.json"


def _pick_voice() -> str:
    """ELEVENLABS_VOICE_ID 가 없으면 내 계정 목소리 목록에서 고른다(한국어 표시 > 차분·따뜻한 여성 > 첫 번째).
    고른 결과는 캐시. 예전에는 VOICE_ID 가 비면 조용히 브라우저 기계음으로 넘어가 '일레븐랩스를 안 쓰는' 것처럼 보였다."""
    global VOICE
    if VOICE:
        return VOICE
    if not KEY:
        return ""
    try:
        if _PICK.exists():
            d = json.loads(_PICK.read_text()); VOICE = d["id"]; STATUS["voice_name"] = d.get("name", ""); return VOICE
        req = urllib.request.Request("https://api.elevenlabs.io/v1/voices", headers={"xi-api-key": KEY})
        with urllib.request.urlopen(req, timeout=10) as r:
            voices = json.loads(r.read()).get("voices", [])
        def score(v):
            lab = {k: str(x).lower() for k, x in (v.get("labels") or {}).items()}
            txt = " ".join([v.get("name", ""), v.get("description") or "", *lab.values()]).lower()
            return ((3 if ("korean" in txt or lab.get("language") == "ko" or "한국" in txt) else 0)
                    + (1 if lab.get("gender") == "female" else 0)
                    + (1 if any(w in txt for w in ("warm", "calm", "soft", "gentle", "friendly")) else 0))
        if voices:
            best = max(voices, key=score)
            VOICE = best["voice_id"]; STATUS["voice_name"] = best.get("name", "")
            _PICK.parent.mkdir(parents=True, exist_ok=True); _PICK.write_text(json.dumps({"id": VOICE, "name": STATUS["voice_name"]}))
    except urllib.error.HTTPError as e:
        # 거절 사유(예: invalid_api_key, missing_permissions)만 남긴다. 키 값은 담지 않는다.
        detail = ""
        try:
            d = json.loads(e.read().decode("utf-8", "ignore")).get("detail")
            detail = f"{d.get('status', '')}: {d.get('message', '')}"[:200] if isinstance(d, dict) else str(d)[:200]
        except Exception:  # noqa: BLE001
            pass
        STATUS.update(reason="voices_http_error", http=e.code, detail=detail)
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        STATUS.update(reason="voices_unreachable")
    return VOICE


def enabled() -> bool:
    return bool(KEY and _pick_voice())


def status() -> dict:
    """설정 화면 '목소리 점검'용. 키 값은 절대 내보내지 않는다."""
    on = enabled()
    reason = STATUS["reason"] or ("" if on else ("no_key" if not KEY else "no_voice"))
    out = {"enabled": on, "reason": reason, "http": STATUS["http"], "detail": STATUS.get("detail", ""), "voice": STATUS["voice_name"] or ("지정한 목소리" if VOICE else ""),
           "model": MODEL, "today": _count["n"], "cap": DAILY_CAP}
    if not on:   # 꺼져 있을 때만: .env 에서 읽은 항목 '이름'(값 없음)으로 원인 찾기 — 같은 이름이 두 번이면 아래 줄이 이긴다
        out["env_file"] = envfile._PATH.exists()
        out["env_names"] = envfile.NAMES
    return out

def _forget_voice() -> None:
    global VOICE
    VOICE = ""; STATUS.update(voice_name="", reason="voice_id_not_found")
    try: _PICK.unlink()
    except OSError: pass


def speak(text: str, _retry: bool = False) -> pathlib.Path | None:
    text = " ".join(text.split())[:MAX_CHARS]
    if not enabled() or not text:
        return None
    CACHE.mkdir(parents=True, exist_ok=True)
    h = hashlib.sha256(f"{VOICE}|{MODEL}|{text}".encode()).hexdigest()[:24]
    f = CACHE / f"{h}.mp3"
    if f.exists():
        return f
    today = time.strftime("%Y-%m-%d")
    if _count["day"] != today:
        _count.update(day=today, n=0)
    if _count["n"] >= DAILY_CAP:
        return None
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_64",
        data=json.dumps({"text": text, "model_id": MODEL,          # language_code 는 multilingual_v2 미지원 → 넣지 않음
                         "voice_settings": {"stability": 0.55, "similarity_boost": 0.75, "speed": 0.92}}).encode(),
        headers={"xi-api-key": KEY, "Content-Type": "application/json", "Accept": "audio/mpeg"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=12) as r:
            f.write_bytes(r.read())
        _count["n"] += 1; STATUS.update(reason="", http=None)
        return f
    except urllib.error.HTTPError as e:            # 401 키 오류, 402·429 크레딧·한도, 422 요청 형식, 404 없는 목소리 ID
        if e.code == 404 and not _retry:
            # 지정한 목소리 ID가 내 계정에 없으면(삭제·오타·다른 계정) 조용히 기계음으로 떨어지지 말고
            # 내 계정 목소리 중에서 다시 골라 한 번만 재시도한다.
            _forget_voice(); return speak(text, _retry=True) if _pick_voice() else None
        STATUS.update(reason="tts_http_error", http=e.code); return None
    except (urllib.error.URLError, TimeoutError, OSError):
        STATUS.update(reason="tts_unreachable"); return None
