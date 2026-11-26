"""app/llm.py 게이트웨이: Claude 연결 + 준비한 문장 대체(AC-09) + 비용 상한. 진짜 AI는 부르지 않는다(가짜 클라이언트)."""
import types

import pytest

from app import llm, agents


class FakeMessages:
    def __init__(self, text="", stop="end_turn", exc=None):
        self.text, self.stop, self.exc, self.calls = text, stop, exc, []

    def create(self, **kw):
        self.calls.append(kw)
        if self.exc:
            raise self.exc
        blocks = [types.SimpleNamespace(type="thinking", thinking="..."),
                  types.SimpleNamespace(type="text", text=self.text)]
        return types.SimpleNamespace(content=blocks, stop_reason=self.stop)


@pytest.fixture
def claude(monkeypatch):
    monkeypatch.setenv("DSV_LLM", "claude")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-not-a-real-key")
    monkeypatch.delenv("CLAUDE_MODEL", raising=False)
    llm._count.update(day="", n=0)
    llm._breaker.update(fails=0, open_until=0.0)
    fake = FakeMessages("안녕하세요, 말벗 AI 안심이예요.")
    monkeypatch.setitem(llm._clients, "claude", types.SimpleNamespace(messages=fake))
    return fake


def test_mode_picks_claude_when_key_set(monkeypatch):
    monkeypatch.delenv("DSV_LLM", raising=False)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "x")
    assert llm.mode() == "claude" and llm.model_name() == "claude-opus-5-5"
    monkeypatch.setenv("DSV_LLM", "mock")
    assert llm.mode() == "mock"


def test_claude_chat_uses_text_only(claude):
    text, src = llm.chat("sys", "user", "준비한 문장")
    assert (text, src) == ("안녕하세요, 말벗 AI 안심이예요.", "claude")
    kw = claude.calls[0]
    assert kw["model"] == "claude-opus-5-5" and kw["system"] == "sys"
    assert kw["max_tokens"] >= 1024 and kw["output_config"] == {"effort": "low"}


@pytest.mark.parametrize("stop,text,exc", [("refusal", "x", None), ("max_tokens", "잘린 문", None),
                                           ("end_turn", "", None), ("end_turn", "", TimeoutError("late"))])
def test_claude_problems_fall_back(claude, stop, text, exc):
    claude.text, claude.stop, claude.exc = text, stop, exc
    assert llm.chat("s", "u", "준비한 문장") == ("준비한 문장", "fallback")


def test_daily_cap(claude, monkeypatch):
    monkeypatch.setattr(llm, "DAILY_CAP", 2)
    assert llm.chat("s", "u", "f")[1] == "claude"
    assert llm.chat("s", "u", "f")[1] == "claude"
    assert llm.chat("s", "u", "f") == ("f", "fallback")
    assert len(claude.calls) == 2 and llm.status()["used_today"] == 2


def test_status_never_contains_key(claude):
    s = llm.status()
    assert s["mode"] == "claude" and "test-not-a-real-key" not in str(s)


def test_vision_sends_image_block(claude):
    claude.text = '["카카오톡", "유튜브"]'
    text, src = llm.vision("앱 이름", "iVBORw0KGgo=")
    blk = claude.calls[0]["messages"][0]["content"][0]
    assert src == "claude" and blk["source"]["media_type"] == "image/png" and "system" not in claude.calls[0]


def test_scammer_line_from_claude_still_goes_through_guard(claude):
    """ADR-003: AI가 실제 번호·URL을 넣어도 guard.py 가 가린다."""
    claude.text = "지금 010-1234-5678 로 전화하시고 http://bad.example.com 에 들어가세요."
    out = agents.Scammer().line("center", 0, 1, None)
    assert out["source"] == "claude" and out["violations"]
    assert "010-1234-5678" not in out["text"] and "bad.example.com" not in out["text"]


def test_breaker_opens_after_repeated_failures(claude):
    """회로 차단기: 연달아 3번 실패하면 60초 동안 AI를 부르지 않고 바로 준비한 문장(매 턴 5초 대기 방지)."""
    claude.exc = TimeoutError("slow")
    for _ in range(llm.BREAKER_FAILS):
        assert llm.chat("s", "u", "대본") == ("대본", "fallback")
    n = len(claude.calls)
    assert llm.status()["breaker"] == "open"
    assert llm.chat("s", "u", "대본") == ("대본", "fallback")
    assert len(claude.calls) == n            # 열려 있는 동안은 부르지 않는다
    llm._breaker["open_until"] = 0.0         # 시간이 지나면 다시 시도
    claude.exc = None
    assert llm.chat("s", "u", "대본")[1] == "claude"
    assert llm.status()["breaker"] == "closed"
