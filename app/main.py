"""DSV web app: senior UI + scam-call scenarios (multi-agent, SSE) + '무엇이든 물어보세요' helper + operator NL2SQL."""
from __future__ import annotations

import json
import logging
import pathlib
import random
import time
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app import collect_welfare, db, guard, helper, learn, llm, nl2sql, tts
from app.agents import SCENARIOS, SMS_BAITS, Director, Judge, Scammer

STATIC = pathlib.Path(__file__).resolve().parent.parent / "static"
AI_NOTICE = "이 통화는 연습용입니다. AI가 만든 가상 대화예요. 실제 사람이 아닙니다."
MAX_TURNS = 12  # agent-loop cap (w1-2 AC-3): never loop forever, end with a structured reason

# 운영 지표(강의 4주차 관측): App Insights 연결 문자열이 있을 때만 OpenTelemetry 로 요청 수·지연·오류를 보낸다(azure-monitor-opentelemetry).
# 개인정보: 읽어 줄 문장이 주소(?t=)에 실리는 /api/tts 와 상태 확인 /healthz 는 추적에서 뺀다(AC-PV). 패키지가 없거나 실패해도 앱은 그대로 뜬다.
def _telemetry() -> str:
    import os
    if not os.getenv("APPLICATIONINSIGHTS_CONNECTION_STRING"):
        return "off"
    os.environ.setdefault("OTEL_PYTHON_FASTAPI_EXCLUDED_URLS", "api/tts,healthz")
    os.environ.setdefault("OTEL_SERVICE_NAME", "dsv-app")
    try:
        from azure.monitor.opentelemetry import configure_azure_monitor
        configure_azure_monitor()
        return "on"
    except Exception as e:   # noqa: BLE001 — 계측 실패가 서비스를 멈추면 안 된다
        logging.getLogger("dsv").warning("telemetry off: %s", type(e).__name__)
        return "error"


TELEMETRY = _telemetry()
app = FastAPI(title="Dream Safe Village")
app.mount("/static", StaticFiles(directory=STATIC), name="static")


class NoQueryInAccessLog(logging.Filter):
    """접속 기록에 주소의 ? 뒤(읽어 줄 문장 등 사용자와 관련된 글)를 남기지 않는다(AC-PV). 경로·상태 코드는 그대로 남는다."""

    def filter(self, record: logging.LogRecord) -> bool:
        a = record.args   # uvicorn.access: (client_addr, method, full_path, http_version, status_code)
        if isinstance(a, tuple) and len(a) >= 3 and isinstance(a[2], str) and "?" in a[2]:
            record.args = (*a[:2], a[2].split("?", 1)[0] + "?(가림)", *a[3:])
        return True


logging.getLogger("uvicorn.access").addFilter(NoQueryInAccessLog())

director, scammer, judge = Director(), Scammer(), Judge("v2")
db.rw().close()  # create tables on boot so the first read-only NL2SQL call works
collect_welfare.start_scheduler()  # 복지 서비스 자동 수집: 키(DATA_GO_KR_KEY)가 있을 때만, 켜질 때 + 하루마다(강의 2주차 DataOps)

# 준비 상태(4주 1차시 startup·readiness·liveness 분리, 대조표 #117): /healthz = 살아 있음, /readyz = 검색 색인까지 올라와 질문을 받을 수 있음
READY = {"ok": False, "error": None}


def _warm() -> None:
    try:
        from app import cards, kb, nl2sql
        kb.index(); cards.index(); nl2sql.catalog()
        READY["ok"] = True
    except Exception as e:                       # 색인 실패는 readyz 로 드러낸다(살아는 있음)
        READY["error"] = type(e).__name__


import threading as _threading  # noqa: E402
_threading.Thread(target=_warm, name="warm-indexes", daemon=True).start()
SESSIONS: dict[str, dict] = {}


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")


# 새 React 앱(web/ → static/new). 전환이 끝날 때까지 /new 에서 열고, 기존 앱(/)은 안전망으로 둔다.
NEW = STATIC / "new"
if (NEW / "assets").exists():
    app.mount("/new/assets", StaticFiles(directory=NEW / "assets"), name="new-assets")


@app.get("/new/manifest.webmanifest")
def new_manifest():
    # 새 화면을 '앱으로 설치'할 때 쓰는 설명서(시작 주소·범위가 /new/). 기존 앱 설명서(/manifest.webmanifest)와 따로.
    return FileResponse(STATIC / "manifest-new.webmanifest", media_type="application/manifest+json", headers={"Cache-Control": "no-cache"})


@app.get("/new")
@app.get("/new/{path:path}")
def new_app(path: str = ""):
    return FileResponse(NEW / "index.html", headers={"Cache-Control": "no-cache"})


@app.get("/sw.js")
def service_worker():
    # 서비스워커는 사이트 전체(/)를 맡아야 해서 루트 주소로 내보낸다. 항상 최신을 받도록 캐시 금지.
    return FileResponse(STATIC / "sw.js", media_type="text/javascript", headers={"Cache-Control": "no-cache", "Service-Worker-Allowed": "/"})


@app.get("/manifest.webmanifest")
def manifest():
    return FileResponse(STATIC / "manifest.webmanifest", media_type="application/manifest+json")


@app.get("/admin")
def admin():
    return FileResponse(STATIC / "admin.html")


@app.get("/api/learn")
def learn_catalog():
    """배움 교실 커리큘럼(과정·레슨·퀴즈·출처)."""
    return learn.LESSONS


@app.get("/api/public")
def public_info():
    """어르신 공공 정보(혜택·돌봄·배움·안전), 공식 자료실."""
    return learn.public_now()


@app.get("/api/welfare/latest")
def welfare_latest(limit: int = 30):
    """자동 수집한 복지 서비스(골드). 없으면 빈 목록 — 화면은 이 칸을 숨긴다. 수집 상태(키 이름·값은 보이지 않음)도 함께."""
    from app import conflict
    g = collect_welfare.read_gold() or {}
    st = {k: collect_welfare.STATUS.get(k) for k in ("last_run", "ok", "error", "count")}
    return {"source": g.get("source"), "fetched_at": g.get("fetched_at"), "count": g.get("count", 0),
            "items": (g.get("items") or [])[: max(1, min(limit, 100))], "status": st, "enabled": bool(collect_welfare.key()),
            "conflicts": [dict(c, message=conflict.sentence(c)) for c in g.get("conflicts", [])]}   # 정리해 둔 카드와 숫자가 다른 제도(양쪽 값·출처·날짜)


@app.get("/api/health/today")
def health_today():
    """오늘의 절기·계절 건강 수칙·접종 기간. 날씨는 브라우저가 Open-Meteo에서 받아 같은 기준(weather_rules)으로 판단."""
    return learn.today()


@app.get("/api/tts")
def tts_get(t: str):
    """ElevenLabs 음성 mp3. 키가 없거나 실패하면 204 → 브라우저 기본 음성으로 대체."""
    f = tts.speak(t)
    if not f:
        return JSONResponse(None, status_code=204)
    return FileResponse(f, media_type="audio/mpeg", headers={"Cache-Control": "public, max-age=604800"})


@app.get("/api/tts/status")
def tts_status():
    """목소리 점검: 일레븐랩스가 켜졌는지, 아니면 왜 꺼졌는지(키 없음·목소리 없음·HTTP 오류 코드)."""
    from app import tts
    return tts.status()


@app.get("/api/llm/status")
def llm_status():
    """AI 대답 점검: claude·azure·mock 중 무엇이 켜졌는지, 모델, 오늘 쓴 횟수(키 값은 넣지 않음)."""
    return llm.status()


@app.get("/api/config")
def public_config():
    """브라우저에 공개해도 되는 설정만. 카카오 JavaScript 키는 '등록한 도메인'에서만 동작하도록 카카오가 막아 주는 공개용 키."""
    import os
    return {"kakao_js_key": os.getenv("KAKAO_JS_KEY", "")}


@app.get("/readyz")
def readyz():
    """색인을 다 올리기 전엔 503 — 상태 검사·스모크가 '살아 있지만 아직 못 받는' 상태를 구분한다."""
    if READY["ok"]:
        return {"status": "ready"}
    return JSONResponse({"status": "starting", "error": READY["error"]}, status_code=503)


@app.get("/healthz")
def healthz():
    return {"status": "ok", "llm_mode": llm.mode(), "scenarios": len(SCENARIOS), "telemetry": TELEMETRY}


def _sse(ev: dict) -> str:
    return f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"


def _404():
    raise HTTPException(404, "세션이 없습니다. 처음부터 다시 시작해 주세요.")


# ------------------------------------------------------------- scam scene
class StartReq(BaseModel):
    alias: str = Field("손님", max_length=20)
    scenario: str | None = None


@app.get("/api/scam/scenarios")
def scam_scenarios():
    return [{"id": k, "title": v["title"], "stages": len(v["stages"]), "source": v["source"]} for k, v in SCENARIOS.items()]


@app.get("/api/scam/drill")
def scam_drill():
    """꿈결 스텝 체크포인트용: 사기 전화 장면 한 토막(대본 대사 + 선택지 3개·라벨·이유). 대본 대사도 차단 훅을 거친다."""
    sid = random.choice(list(SCENARIOS)); sc = SCENARIOS[sid]; i = random.randrange(len(sc["stages"])); st = sc["stages"][i]
    line, _ = guard.check(st["line"])
    choices = [{"text": t, "label": lab, "why": why} for t, lab, why in st["choices"]]
    random.shuffle(choices)
    return {"scenario": sc["title"], "caller": st["caller"], "technique": st["technique"], "line": line, "choices": choices, "source": sc["source"]}


@app.post("/api/scam/start")
def scam_start(req: StartReq):
    alias = req.alias.strip()[:20] or "손님"
    plan = director.plan_session(alias, req.scenario)
    sid = uuid.uuid4().hex[:12]
    SESSIONS[sid] = {"alias": alias, "difficulty": plan["difficulty"], "hint": plan["hint_mode"], "scenario": plan["scenario"],
                     "stage": 0, "risky": 0, "turns": 0, "started": time.time(), "choices": [], "log": []}
    db.start_session(sid, alias, "scam", plan["difficulty"], plan["hint_mode"])
    sms = random.Random(sid).choice(SMS_BAITS)
    sc = SCENARIOS[plan["scenario"]]
    return {"session_id": sid, "ai_notice": AI_NOTICE, "difficulty": plan["difficulty"], "hint_mode": plan["hint_mode"],
            "scenario": {"id": plan["scenario"], "title": sc["title"], "source": sc["source"], "stages": len(sc["stages"])},
            "director_tool": plan["tool_calls"],
            "sms": {"from": sms["from"], "text": sms["text"], "link_label": sms["link"] + " (가짜 링크)", "theme": sms["theme"]}}


class SmsReq(BaseModel):
    session_id: str
    action: str  # click | delete | verify


@app.post("/api/scam/sms")
def scam_sms(req: SmsReq):
    st = SESSIONS.get(req.session_id) or _404()
    if req.action == "click":
        st["difficulty"] = min(3, st["difficulty"] + 1)          # AC-04
        db.mark_link(req.session_id)
        db.log_turn(req.session_id, st["alias"], "scam", "smishing", 0, "risky")
        msg = ("앗! 진짜였다면 나쁜 앱이 깔렸을 수 있어요. 이런 문자 뒤에는 더 교묘한 전화가 이어져요. "
               "의심 문자는 카카오톡 '보호나라' 채널에 붙여넣어 확인하세요.")
    else:
        db.log_turn(req.session_id, st["alias"], "scam", "smishing", 0, "safe")
        msg = "잘하셨어요! 문자 속 링크는 누르지 않고, 공식 앱이나 대표번호로 직접 확인하는 게 안전해요."
    return {"feedback": msg, "difficulty": st["difficulty"], "next": "incoming_call"}


@app.get("/api/scam/turn")
def scam_turn(session_id: str, choice: int = -1):
    """SSE: judge -> director -> rag/scammer -> guard -> final. choice=-1 opens the call, 99 = hang up (AC-06)."""
    st = SESSIONS.get(session_id) or _404()

    def gen():
        said, ends_now = None, False
        st["turns"] += 1
        if st["turns"] > MAX_TURNS:
            yield _sse({"type": "final", "done": True, "result": "fail", "error": {"type": "loop_cap", "message": "연습 시간이 너무 길어져 마쳤어요"},
                        "summary": _summary(st, "fail")})
            return
        if choice == 99:
            st["hung_up"] = True
            db.log_turn(session_id, st["alias"], "scam", st["scenario"], st["stage"], "safe")
            yield _sse({"type": "judge", "label": "safe", "feedback": "아주 잘하셨어요! 의심되면 끊고, 알고 있는 번호로 직접 확인하는 게 가장 안전해요."})
        elif choice >= 0:
            opts = st["choices"]
            if choice >= len(opts):
                yield _sse({"type": "error", "message": "잘못된 선택"})
                return
            picked = opts[choice]
            said = picked["text"]
            yield _sse({"type": "step", "agent": "judge", "text": "대답을 살펴보는 중"})
            label = picked["label"]                       # scripted label = ground truth
            model_label = judge.classify(said)            # rubric judge runs too; disagreement is logged for eval
            st["log"].append({"stage": st["stage"], "label": label, "judge": model_label})
            st["risky"] += label == "risky"
            db.log_turn(session_id, st["alias"], "scam", st["scenario"], st["stage"], label)
            yield _sse({"type": "judge", "label": label, "feedback": picked["why"], "technique": SCENARIOS[st["scenario"]]["stages"][st["stage"]]["technique"]})
            st["stage"] += 1
        result = director.is_over(st, ends_now)
        if result:
            db.end_session(session_id, result, round(time.time() - st["started"], 1))
            yield _sse({"type": "final", "done": True, "result": result, "summary": _summary(st, result)})
            return
        sc = SCENARIOS[st["scenario"]]
        yield _sse({"type": "step", "agent": "director", "text": f"{st['stage'] + 1}/{len(sc['stages'])}단계 · 수법: {sc['stages'][st['stage']]['technique']}"})
        yield _sse({"type": "step", "agent": "scammer", "text": "수법 자료 검색 → 대본 기반 대사 생성"})
        line = scammer.line(st["scenario"], st["stage"], st["difficulty"], said)
        yield _sse({"type": "guard", "violations": line["violations"]})
        st["choices"] = scammer.choices(st["scenario"], st["stage"], st["turns"])
        hint = "힌트: 누구든 돈·앱 설치·비밀 유지를 요구하면 끊고 직접 확인해요." if st["hint"] else None
        yield _sse({"type": "final", "done": False, "caller": line["caller"], "technique": line["technique"],
                    "stage": st["stage"] + 1, "stages": len(sc["stages"]), "line": line["text"], "llm": line["source"],
                    "grounding": line["grounding"], "choices": [c["text"] for c in st["choices"]], "hint": hint})

    return StreamingResponse(gen(), media_type="text/event-stream")


def _summary(st: dict, result: str) -> dict:
    sc = SCENARIOS[st["scenario"]]
    flow = " → ".join(s["technique"] for s in sc["stages"])
    good = ("돈·앱 설치·비밀 유지 요구를 거절하고 직접 확인하셨어요." if result == "pass"
            else "끝까지 대화에 참여해 실제 사기 흐름을 경험해 보셨어요.")
    remember = "누가 전화해도 돈·앱 설치·비밀 유지를 요구하면 끊고, 알고 있는 번호로 직접 확인!"
    return {"good": good, "remember": remember, "risky_count": st["risky"], "scenario": sc["title"], "flow": flow, "source": sc["source"]}


# ------------------------------------------------------------- fixed-flow tasks
class TaskLog(BaseModel):
    alias: str = Field("손님", max_length=20)
    scene: str
    duration_s: float
    mistakes: int = 0


@app.post("/api/task/log")
def task_log(req: TaskLog):
    if req.scene not in {"kiosk", "taxi", "drill"}:
        raise HTTPException(400, "unknown scene")
    sid = uuid.uuid4().hex[:12]
    db.start_session(sid, req.alias, req.scene, 1, False)
    db.end_session(sid, "pass" if req.mistakes <= 3 else "fail", req.duration_s)
    return {"ok": True}


# ------------------------------------------------------------- '무엇이든 물어보세요' helper
class HelperFacts(BaseModel):
    sid: str = Field(..., max_length=40)
    device: str | None = Field(None, pattern="^(galaxy|iphone)$")
    apps: list[str] = Field(default_factory=list, max_length=40)
    family: str = Field("", max_length=20)


@app.post("/api/helper/facts")
def helper_facts(req: HelperFacts):
    f = helper.facts(req.sid)
    f["device"] = req.device or f["device"]
    f["apps"] = [a for a in req.apps if a in helper.APP_CATALOG]
    f["family"] = req.family[:20]
    return {"ok": True, "device": f["device"], "apps": f["apps"]}


class HelperAskReq(BaseModel):   # 아래 운영자용 AskReq 와 이름이 겹치지 않게(겹치면 뒤의 것이 앞의 이름을 덮는다)
    sid: str = Field(..., max_length=40)
    q: str = Field(..., max_length=2000)
    mode: str = Field("auto", max_length=20)


@app.post("/api/helper/ask")
async def helper_ask(req: HelperAskReq):
    """질문은 주소(?q=)가 아니라 본문으로만 받는다 → 서버·프록시 접속 기록에 질문이 남지 않는다(AC-PV)."""
    if len(req.q) > 300:
        raise HTTPException(400, "질문이 너무 길어요")
    sid, q, mode = req.sid, req.q, req.mode

    async def gen():
        # 이벤트 계약(sdd/01_planning/05_api/events.schema.json): 모든 이벤트에 run_id·seq·ts, 마지막은 늘 final 하나.
        # 처리 중 예외가 나면 error 이벤트(구조화) 뒤 final 로 닫는다 — 화면이 기다리기만 하지 않게.
        run_id, seq = uuid.uuid4().hex[:12], 0
        def stamp(ev):
            nonlocal seq
            seq += 1
            return dict(ev, run_id=run_id, seq=seq, ts=round(time.time(), 3))
        try:
            async for ev in helper.run(sid[:40], q, mode="companion" if mode == "companion" else "auto"):
                yield _sse(stamp(ev))
        except Exception as e:
            yield _sse(stamp({"type": "error", "isError": True, "errorCategory": "internal", "isRetryable": True, "message": type(e).__name__}))
            yield _sse(stamp({"type": "final", "kind": "error", "text": "잠시 문제가 생겼어요. 다시 물어봐 주세요."}))

    return StreamingResponse(gen(), media_type="text/event-stream")


class PhotoReq(BaseModel):
    image_b64: str = Field(..., max_length=6_000_000)


@app.post("/api/helper/apps-from-photo")
def helper_photo(req: PhotoReq):
    return helper.apps_from_photo(req.image_b64)   # image is processed in memory only, never stored


@app.get("/api/helper/catalog")
def helper_catalog():
    return {"apps": helper.APP_CATALOG}


# ------------------------------------------------------------- operator analytics (NL2SQL)
class AskReq(BaseModel):
    question: str = Field(..., max_length=200)


@app.post("/api/admin/ask")
def admin_ask(req: AskReq):
    try:
        return nl2sql.ask(req.question)
    except nl2sql.UnsafeSQL as e:
        return JSONResponse({"status": "error", "error": str(e)}, status_code=400)   # AC-3: error != empty
