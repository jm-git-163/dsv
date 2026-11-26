import io, json, importlib


def test_voice_auto_pick_prefers_korean_and_no_language_code(monkeypatch, tmp_path):
    """VOICE_ID 가 비어도 계정 목소리 중 한국어를 골라 일레븐랩스를 쓴다. multilingual_v2 에는 language_code 를 보내지 않는다."""
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key"); monkeypatch.setenv("ELEVENLABS_VOICE_ID", "")
    monkeypatch.setenv("DSV_TTS_CACHE", str(tmp_path))
    from app import tts
    importlib.reload(tts)
    sent = {}
    class R(io.BytesIO):
        def __enter__(self): return self
        def __exit__(self, *a): return False
    def fake(req, timeout=0):
        if req.full_url.endswith("/v1/voices"):
            return R(json.dumps({"voices": [{"voice_id": "en1", "name": "Adam", "labels": {"gender": "male"}},
                                            {"voice_id": "ko1", "name": "Jiyoung", "labels": {"language": "ko", "gender": "female"}}]}).encode())
        sent["url"], sent["body"] = req.full_url, json.loads(req.data)
        return R(b"ID3fake-mp3")
    monkeypatch.setattr(tts.urllib.request, "urlopen", fake)
    assert tts.enabled() and tts.status()["voice"] == "Jiyoung"
    f = tts.speak("안녕하세요")
    assert f and f.read_bytes().startswith(b"ID3")
    assert "/text-to-speech/ko1" in sent["url"] and "language_code" not in sent["body"]
    monkeypatch.delenv("ELEVENLABS_API_KEY"); importlib.reload(tts)


def test_wrong_voice_id_404_falls_back_to_account_voice(monkeypatch, tmp_path):
    """지정한 VOICE_ID 가 계정에 없어 404 가 나면, 기계음으로 떨어지지 않고 계정 목소리를 골라 한 번 재시도한다."""
    import urllib.error
    monkeypatch.setenv("ELEVENLABS_API_KEY", "test-key"); monkeypatch.setenv("ELEVENLABS_VOICE_ID", "deleted-voice")
    monkeypatch.setenv("DSV_TTS_CACHE", str(tmp_path))
    from app import tts
    importlib.reload(tts)
    calls = []
    class R(io.BytesIO):
        def __enter__(self): return self
        def __exit__(self, *a): return False
    def fake(req, timeout=0):
        calls.append(req.full_url)
        if req.full_url.endswith("/v1/voices"):
            return R(json.dumps({"voices": [{"voice_id": "ko1", "name": "Jiyoung", "labels": {"language": "ko"}}]}).encode())
        if "/text-to-speech/deleted-voice" in req.full_url:
            raise urllib.error.HTTPError(req.full_url, 404, "voice_not_found", {}, None)
        return R(b"ID3ok")
    monkeypatch.setattr(tts.urllib.request, "urlopen", fake)
    f = tts.speak("목소리 점검")
    assert f and f.read_bytes() == b"ID3ok"
    assert any("/text-to-speech/ko1" in u for u in calls) and tts.status()["voice"] == "Jiyoung"
    monkeypatch.delenv("ELEVENLABS_API_KEY"); monkeypatch.delenv("ELEVENLABS_VOICE_ID"); importlib.reload(tts)
