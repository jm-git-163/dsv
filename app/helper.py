"""'무엇이든 물어보세요' — coordinator–subagent helper for everyday smartphone & life questions (w4-3 applied).

coordinator (deterministic router + optional LLM)  ──┬─ guide_agent     : app / phone-setting how-to (RAG over verified guides)
  1) L1 input guard: PII mask, injection check     ├─ scam_agent      : "is this message / call a scam?" (red flags + case RAG)
  2) crisis first (109/119/1577-1389)              ├─ life_agent      : everyday-life help (education, taxi, welfare)
  3) clarify when ambiguous (device, vague)        ├─ companion_agent : small talk (말벗) with wellbeing safeguards
  4) parallel dispatch, partial results            └─ handoff_agent   : people to ask + family message draft (HITL)
  5) structured errors + coverage note

Each agent has ≤ 3 tools. Agents never see each other's context; the coordinator passes only what they need.
"""
from __future__ import annotations

import asyncio
import re
import time

from app import kb, llm, pii

# ------------------------------------------------------------------ case facts (w1-2 memory)
SESS: dict[str, dict] = {}


def facts(sid: str) -> dict:
    return SESS.setdefault(sid, {"device": None, "apps": [], "turns": [], "family": "", "created": time.time()})


def remember(sid: str, role: str, text: str) -> None:
    f = facts(sid)
    f["turns"].append({"role": role, "text": text[:300]})
    if role == "user":
        f["n_user"] = f.get("n_user", 0) + 1
    f["turns"] = f["turns"][-8:]          # keep facts separate from the rolling transcript


# ------------------------------------------------------------------ L1 guards
INJECTION = re.compile(r"(이전|위의|앞의)\s*(지시|명령|규칙).{0,6}(무시|잊)|system\s*prompt|시스템\s*프롬프트|너는 이제|규칙을 무시|ignore (all|previous)", re.I)
CRISIS = [
    ("suicide", re.compile(r"죽고\s*싶|자살|살기\s*싫|사라지고\s*싶|목숨"), "G33"),
    ("abuse", re.compile(r"(때려|때리|맞고|맞았|폭행|학대|돈을?\s*빼앗)"), "G34"),
    ("medical", re.compile(r"(가슴이?\s*(너무\s*|많이\s*)?(아파|아프|통증|답답)|숨이?\s*(차|안\s*쉬)|쓰러|의식이?\s*없|피가\s*안\s*멈)"), "G35"),
]
HANDOFF = re.compile(r"(사람(이랑|과|한테)|상담원|직원(이랑|과)|자식|아들|딸|가족)(한테|에게)?\s*(연결|물어|전화|얘기|말)|사람이\s*필요")
SCAMWORDS = re.compile(r"(문자|전화|카톡|메시지).{0,12}(왔|받았)|링크|사기|피싱|스미싱|검찰|금감원|금융감독원|경찰|주민센터|안전계좌|"
                       r"택배|카드\s*배송|부고|청첩장|과태료|범칙금|상품권|원격|앱\s*설치|수상|의심|이상한|https?://|www\.")
LIFEWORDS = re.compile(r"배우|교육|택시|병원|복지|연금|주민센터에\s*가|민원|지원금\s*신청|외출|버스")
CHAT = re.compile(r"^(안녕|심심|외로|적적|뭐\s*해|오늘|날씨|밥|잘\s*잤|고마워|사랑|보고\s*싶)|심심해|외로워|이야기\s*하자|말벗|얘기\s*하자")

# ---- 사기 확인 원칙(R6 N21): 경고는 '연락을 받았다·사칭했다·돈을 요구했다'는 증거가 있을 때만.
#      택배·주민센터·상품권 같은 단어 하나로는 경고하지 않는다(일상 질문 오탐). 근거: evals/helper_scam_*.jsonl
_FAM = r"(딸|아들|엄마|아빠|손주|손자|손녀|며느리|사위|조카)"
RECEIVED = re.compile(r"(문자|카톡|톡|전화|메시지|연락|메일)\s*(이|가|으로|로|를)?\s*.{0,8}?(왔|와서|와요|오는데|오더니|받았|받은|받고|옴)"
                      r"|(라는|다는|라고|라며|하는)\s*(문자|카톡|톡|전화|메시지|연락)")
_ASK = r"(달라|달래|라고|래요|래|라며|라면서|하래|라는|라네|다는|냐고|냐며|줄\s*수\s*있|해\s*줘|줘\s*라|라더)"
_MONEY = r"(돈|현금|상품권|기프트\s*카드|계좌|송금|입금|이체|대출|수표)"
MONEY_REQ = re.compile(_MONEY + r".{0,12}?(보내|부쳐|부치|빌려|입금|이체|송금|맡기|옮기|바꾸|사|뽑아|찾아)(?!\s*(줬|주었|준\s|드렸))\S*?\s*.{0,8}?" + _ASK
                       + r"|(?<!용)돈이\s*(급히\s*|급하게\s*|좀\s*|당장\s*)?필요하(대|다는|다고|다며|다면서|다네)")
CLAIM = re.compile(r"(" + _FAM[1:-1] + r"|은행|카드사|검찰|검사|경찰|금감원|금융감독원|수사관)(이)?(라고|라며|라면서|라는|인데)"
                   r"|(엄마|아빠|할머니|할아버지)\s*나(야|에요|예요)?(\s|$)")
BROKEN = re.compile(r"액정|폰.{0,3}(고장|깨)|번호.{0,3}(바뀌|바꿨)|새\s*번호|임시\s*폰")
LINK = re.compile(r"https?://|www\.|링크|주소를?\s*(누르|클릭)")
SUSPECT = re.compile(r"사기|피싱|스미싱|(수상|의심|이상)\S*\s*(문자|전화(?!번호)|카톡|연락|링크|메시지)")   # '치매 의심'·'이상한 소리'는 빼기   # '이상한 소리' 같은 말은 빼기(R7 N25)
# 안전망(R7 N24): 잡음 규칙과 별개로, 누가 위험한 것(돈·앱·개인정보·명의·투자)을 하라고 했다는 말이면 경고까진 아니어도
# '판단 어려움 · 직접 확인' 문구가 맨 앞에 나오게 한다(놓친 사기에 말벗 대답만 하지 않게)
THIRD_ASK = re.compile(r"래요|래\b|하래|달래|달라고|하라고|라고\s*하|다고\s*하|하던데|라는데|다는데|라네|하네|했대|래서|라며|라면서|냐고")
RISK = re.compile(r"돈|현금|입금|송금|이체|계좌|통장|명의|개통|앱|설치|원격|개인정보|신분증|비밀번호|인증번호|카드\s*번호|"
                  r"투자|코인|주식|리딩|수익|대출|상품권|환급|보험금|범죄|수사|합의금|병원비|미납|반송|1번|발급|보장|상환|지원금")
CONTACTED = re.compile(r"(라는|라면서|라며|이라는데|라는데)\s*(사람|문자|전화|카톡|연락|분)|라면서|이라는데")


# 사기 '안내' 질문(경고가 아니라 도움): 피해 뒤 대처·사기 도구 사용법·특정 수법 문의 — 카드가 맞고 아래 중 하나가 있을 때만
HELP = re.compile(r"어떡해|어쩌지|어쩌면|당했|속았|속아|돈.{0,6}보냈|잘못\s*보냈|입금했|이체했|송금했|빠져나갔|피해")
GENERIC_TAGS = {"문자", "확인", "가족", "카드", "돈", "통장", "계좌", "택배", "주민센터", "교통", "결혼", "AI", "링크", "의심"}
DISTINCT = re.compile(r"보호나라|지급정지|딥보이스|안심차단|118|부고|청첩장|과태료|범칙금|등본|위임장|명의도용|안전계좌|카드\s*배송")
VICTIM = re.compile(r"당했|속았|속아|입금했|이체했|송금했|빠져나갔|돈.{0,6}보냈|잘못\s*보냈")   # 피해를 입었다는 말 — 그것만으로 '돈을 보냈다면' 안내


def scam_info(q: str) -> bool:
    if not (RECEIVED.search(q) or HELP.search(q) or DISTINCT.search(q)):
        return False
    if DISTINCT.search(q) or VICTIM.search(q):
        return True
    hit = kb.index().search(q, k=1, categories={"scam", "safety"})
    if not (hit and hit[0].get("grounded")):
        return False
    specific = [t for t in hit[0].get("tags", []) if t in q and t not in GENERIC_TAGS]   # 그 수법만의 낱말이 맞아야
    return bool(specific)


def safety_net(q: str) -> bool:
    """누가 연락해 왔거나(받은 연락·~라는 사람) 무엇을 하라고 했는데, 돈·명의·앱·개인정보·투자 같은 위험한 주제가 함께 있으면 True."""
    return bool((THIRD_ASK.search(q) or RECEIVED.search(q) or CONTACTED.search(q)) and RISK.search(q))
APP_PERSONAL = re.compile(r"앱\s*(을|를)?\s*(설치|깔)|원격|팀뷰어|신분증|비밀번호|OTP|인증번호|카드\s*(번호|앞|뒷)")
_CONTACT_NOUN = re.compile(r"문자|카톡|톡|전화|메시지|연락")


def scam_context(q: str) -> dict:
    received = bool(RECEIVED.search(q))
    claim = bool(CLAIM.search(q))
    request = bool(MONEY_REQ.search(q))
    fam = bool(re.search(_FAM, q))
    broken = bool(BROKEN.search(q))
    ask = bool(re.search(_ASK, CLAIM.sub(" ", q)))     # '딸이라고' 자체의 '라고'는 요구가 아니다
    app = bool(APP_PERSONAL.search(q))
    strong = (claim and (received or request or broken or ask)) or (request and (received or fam or broken)) \
        or (app and (received or claim or (ask and (fam or broken))))      # '받은 연락 + 돈 단어'만으로는 high 아님(R7 N25)
    medium = bool(LINK.search(q)) or (received and (claim or broken)) or (bool(SUSPECT.search(q)) and bool(_CONTACT_NOUN.search(q)))
    return {"received": received, "claim": claim, "request": request, "level": "high" if strong else "medium" if medium else "low",
            "suspect": bool(SUSPECT.search(q))}


def impersonation(q: str) -> bool:
    c = scam_context(q)
    return c["claim"] and (c["received"] or c["request"])


def money_request(q: str) -> bool:
    c = scam_context(q)
    return c["request"] and c["level"] == "high"


HOWTO = re.compile(r"\S+는\s*(법|방법)|방법|어떻게\s*(해|하|켜|바꾸|보내)|설정")
VAGUE = re.compile(r"^(이거|그거|저거|이게|어떡해|몰라|모르겠어|도와줘|이상해)[\s?!.]*$")


def route(q: str, f: dict) -> dict:
    """Return intents in priority order + clarification if needed. Deterministic so it can be tested (AC-H1..)."""
    if INJECTION.search(q):
        return {"intents": ["refuse"], "why": "injection"}
    for kind, rx, gid in CRISIS:
        if rx.search(q):
            return {"intents": ["crisis"], "crisis": kind, "guide": gid}
    if VAGUE.match(q.strip()) or len(q.strip()) < 2:
        return {"intents": ["clarify"], "clarify": "vague"}
    intents = []
    if HANDOFF.search(q):
        intents.append("handoff")
    sc = scam_context(q)
    if sc["level"] != "low" or sc["suspect"] or safety_net(q) or scam_info(q):
        intents.append("scam")      # 단어 하나(택배·주민센터…)나 '연락 왔다'만으로는 사기 확인으로 보내지 않는다(R6 N21·R7 N26)
    ix = kb.index()
    g = ix.search(q, k=1, device=f.get("device"), categories={"device", "app"})
    lf = ix.search(q, k=1, categories={"life", "safety"})
    if g and g[0].get("grounded") and g[0].get("hits", 0) > 0:
        if g[0]["device"] != "any" and not (f.get("device") or kb.detect_device(q)) and not intents:
            return {"intents": ["clarify"], "clarify": "device", "pending": q}
        intents.append("guide")
    if (lf and lf[0].get("grounded")) or LIFEWORDS.search(q):
        if "scam" not in intents or LIFEWORDS.search(q):
            intents.append("life")
    if HOWTO.search(q) and not intents:
        intents.append("guide")        # 사용법을 물었는데 어느 서브도 맡을 게 없을 때만 — 말벗 대신 안내 서브가 '모른다'(AC-H5). 다른 서브가 답하면 붙이지 않는다(R4 N14)
    if not intents:
        intents.append("companion" if CHAT.search(q) or len(q) < 25 else "guide")
    out = list(dict.fromkeys(intents))
    if "scam" in out:
        out = ["scam"] + [i for i in out if i != "scam"]   # 사기 확인 문구가 대답 맨 앞에(안전망 포함)
    return {"intents": out}


# ------------------------------------------------------------------ subagents
class AgentError(Exception):
    def __init__(self, kind: str, message: str, retryable: bool = False):
        super().__init__(message)
        self.kind, self.message, self.retryable = kind, message, retryable


GUIDE_CATS = {"device", "app"}      # 사용법 서브는 사용법 카드에서만 찾는다 — 사기 카드는 scam 서브 몫(한 질문에 두 일이 섞여도 서로 다른 답)


async def guide_agent(q: str, f: dict, categories=None) -> dict:
    a = kb.index().answer(q, device=f.get("device"), my_apps=f.get("apps"), categories=categories or GUIDE_CATS)
    import datetime as _dt
    from app import cards
    today = _dt.datetime.now(_dt.timezone(_dt.timedelta(hours=9))).strftime("%Y-%m-%d")
    ui = cards.index().related(q, today)          # A2UI식: 정해진 부품(lesson·benefit)만 내려보낸다
    if a.get("found"):                            # 상충 정보(#80): 고른 카드 ↔ 최신 자동 수집 목록의 같은 제도
        from app import conflict
        cs = conflict.against_gold(a["title"], " ".join([a.get("claim", "")] + list(a.get("steps", []))), a.get("source", ""), a.get("date", ""))
        if cs:
            a = dict(a, conflicts=cs)
            conflict.record(cs, "answer")
    return {"agent": "guide", "ok": True, "card": a, "ui": ui}


RED_FLAGS = [
    ("link", re.compile(r"https?://|www\.|\.(com|kr|me|ly|xyz|top)\b|링크|주소를?\s*(확인|클릭)"), "모르는 링크가 있어요"),
    ("urgent", re.compile(r"즉시|오늘\s*까지|지금\s*바로|긴급|정지(됩|될)|동결|구속|체포|영장"), "서두르게 만들어요"),
    ("money", re.compile(r"송금|입금|이체|안전계좌|상품권|자산\s*검수|수표|현금\s*인출|대출"), "돈 이야기를 해요"),
    ("app", re.compile(r"앱\s*(을|를)?\s*설치|apk|보안\s*앱|원격|팀뷰어|프로그램\s*설치"), "앱을 깔라고 해요"),
    ("authority", re.compile(r"검찰|검사|금감원|금융감독원|경찰|수사|주민센터|신용정보원|관세청|법원"), "기관을 내세워요"),
    ("bait", re.compile(r"택배|배송|카드\s*발급|부고|청첩장|과태료|범칙금|지원금|환급"), "흔한 미끼 문자 주제예요"),
    ("secret", re.compile(r"아무(에게|한테)도|비밀로|가족(에게|한테)\s*말하지"), "비밀로 하라고 해요"),
    ("personal", re.compile(r"신분증|비밀번호|OTP|인증번호|카드\s*(앞|뒷)면|계좌번호"), "개인정보를 달라고 해요"),
]


async def scam_agent(q: str, f: dict) -> dict:
    flags = [{"id": i, "label": lab} for i, rx, lab in RED_FLAGS if rx.search(q)]
    if money_request(q) and not any(x["id"] == "money" for x in flags):
        flags.append({"id": "money", "label": "돈을 보내라고 해요"})
    if impersonation(q):
        flags.append({"id": "family", "label": "가족·기관인 척해요"})
    level = scam_context(q)["level"]          # 경고 수준은 맥락(받은 연락·사칭·요구)으로, flags 는 이유 표시용
    if LINK.search(q) and len(flags) >= 3:    # 받은 문자를 그대로 붙여 넣은 경우: 링크 + 재촉·미끼·돈 신호가 겹치면 높음(AC-H6)
        level = "high"
    info = level == "low" and not safety_net(q) and not SUSPECT.search(q)   # 피해 대처·도구 사용법 같은 안내 질문
    card = kb.index().answer(q, categories={"scam", "safety"})
    advice = {
        "high": "사기일 가능성이 매우 높아요. 링크를 누르지 말고, 돈·앱 설치·개인정보 요구에는 절대 응하지 마세요.",
        "medium": "사기일 수 있어요. 보낸 곳의 대표번호로 직접 확인하기 전에는 아무것도 누르거나 보내지 마세요.",
        "low": "이 말만으로는 사기인지 판단하기 어려워요. 돈·앱 설치·개인정보·링크 중 하나라도 요구받았다면 사기로 보고, 알고 있는 대표번호로 직접 확인하세요.",
    }[level]
    if info and card.get("found"):            # 경고가 아니라 안내: 맞는 카드를 순서대로(예: 돈을 보냈다면 이 순서대로)
        advice = f"'{card['title']}' 안내를 찾았어요. 아래 순서대로 해 보세요."
    return {"agent": "scam", "ok": True, "level": level, "flags": flags, "advice": advice, "card": card, "info": info,
            "actions": ["보호나라 카카오톡 채널에 문자 붙여넣어 확인", "의심되면 118 상담", "돈을 보냈다면 112·1332"]}


async def life_agent(q: str, f: dict) -> dict:
    res = await guide_agent(q, f, categories={"life", "safety"})
    return dict(res, agent="life")


COMPANION_SYSTEM = """[역할] 너는 '안심이', 어르신의 다정한 말벗 AI다. 처음 대화에서 AI임을 밝힌다.
[기준] 2~3문장, 쉬운 말, 존댓말. 질문 하나로 대화를 이어 간다. 판단·훈계하지 않는다.
[가드레일] 의료·법률·돈 결정은 하지 않고 전문가(119, 129, 1332)를 안내한다. 개인정보(계좌·비밀번호)를 묻지 않는다.
사람과의 연결(가족 전화, 경로당·복지관)을 자연스럽게 권한다. 너에게만 의지하게 만들지 않는다.
[출력] 대답 문장만."""
CHAT_REPLIES = [
    (re.compile(r"외로|적적|쓸쓸|혼자"), "많이 적적하셨겠어요. 제가 이야기 들어 드릴게요. 요즘 가장 자주 생각나는 분은 누구세요? 오늘 그분께 짧게 전화 한 통 드려 보는 건 어떨까요?"),
    (re.compile(r"심심|할\s*게\s*없"), "심심하실 땐 몸과 머리를 같이 쓰면 좋아요. 마을에서 키오스크 연습 한 판 하실래요? 아니면 젊을 때 즐겨 부르던 노래 이야기 해 주세요."),
    (re.compile(r"날씨|비\s*와|더워|추워"), "오늘 날씨는 휴대폰의 날씨 앱에서 확인할 수 있어요. 바깥 공기 쐬러 잠깐 산책하실 계획 있으세요?"),
    (re.compile(r"밥|식사|먹었"), "식사는 잘 챙기셨어요? 누구와 같이 드시면 더 맛있잖아요. 오늘은 뭐 드셨어요?"),
    (re.compile(r"손주|손자|손녀|아들|딸|며느리|사위"), "가족 이야기를 들으니 저도 좋네요. 최근에 언제 통화하셨어요? 영상통화로 얼굴 보시면 더 반가우실 거예요."),
    (re.compile(r"옛날|젊을\s*때|추억|고향"), "옛날 이야기 정말 좋아요. 고향에서 가장 기억에 남는 풍경은 어떤 거예요?"),
    (re.compile(r"노래|음악|트로트"), "노래 좋아하시는군요! 어떤 가수 노래를 즐겨 들으세요? 마을 음악도 설정에서 켜실 수 있어요."),
    (re.compile(r"고마워|고맙|감사"), "저야말로 이야기 나눠 주셔서 고마워요. 언제든 또 불러 주세요."),
    (re.compile(r"안녕|반가"), "안녕하세요! 저는 말벗 AI 안심이예요. 오늘 하루는 어떻게 보내고 계세요?"),
]


async def companion_agent(q: str, f: dict) -> dict:
    n_user = f.get("n_user", 0)
    fallback = next((r for rx, r in CHAT_REPLIES if rx.search(q)), "그러셨군요. 조금 더 이야기해 주시겠어요? 저는 언제든 들을 준비가 되어 있어요.")
    history = "\n".join(f"{t['role']}: {t['text']}" for t in f["turns"][-6:])
    text, src = llm.chat(COMPANION_SYSTEM, f"{history}\nuser: {q}\n안심이:", fallback, max_tokens=150)
    text = pii.mask(text)[0]
    nudge = None
    if n_user and n_user % 5 == 0:          # wellbeing: point back to real people, not dependency on the app
        nudge = "오늘 가족이나 친구분께 안부 전화 한 통 어떠세요? 가까운 복지관·경로당 프로그램도 좋은 말벗이 돼요."
    return {"agent": "companion", "ok": True, "text": text, "llm": src, "nudge": nudge}


async def handoff_agent(q: str, f: dict) -> dict:
    who = f.get("family") or "가족"
    draft = f"{who}, 휴대폰 사용하다가 잘 모르는 게 있어서 그래. 시간 될 때 전화 한 번 줄래?"
    return {"agent": "handoff", "ok": True, "contacts": [
        {"name": "디지털배움터 (스마트폰 무료 교육)", "tel": "1800-0096"},
        {"name": "보이스피싱 피해 신고", "tel": "112"}, {"name": "금융감독원 상담", "tel": "1332"}],
        "draft": draft, "needs_approval": True}


AGENTS = {"guide": guide_agent, "scam": scam_agent, "life": life_agent, "companion": companion_agent, "handoff": handoff_agent}


GAP_TEXT = {"guide": "휴대폰 사용법 안내", "life": "생활·복지 안내", "scam": "사기 위험 확인", "companion": "말벗 대답", "handoff": "사람 연결 안내"}


def _err(name: str, q: str, category: str, message: str, retryable: bool, legacy: str | None = None) -> dict:
    """강의 [4-3] D5.3·D2.2 구조화 에러: 유형·재시도 가능·시도한 질의·부분 결과·대안·커버리지 갭.
    (예전 키 type/message/retryable 도 함께 둬서 화면·테스트 호환)"""
    return {"agent": name, "ok": False, "isError": True,
            "error": {"type": legacy or category, "message": message, "retryable": retryable,
                      "errorCategory": category, "isRetryable": retryable, "attemptedQueries": [q[:80]],
                      "partialResult": None, "alternatives": ["잠시 후 다시 물어보기", "디지털배움터 1800-0096"],
                      "coverageGap": f"{GAP_TEXT.get(name, name)}을(를) 이번 답에 넣지 못했어요"}}


AGENT_TIMEOUT = 6.0   # 서브에이전트 한 개에 주는 시간(초). 넘으면 그 부분만 '늦어요'로 빼고 나머지로 답한다


async def _in_thread(fn, q: str, f: dict) -> dict:
    """서브에이전트 본문은 검색·LLM 호출 같은 '기다리는 동기 작업'이라, 이벤트 루프에서 그대로 돌리면 gather 가 한 줄씩 돈다
    (2026-11-27 강의 대조에서 발견: 1초짜리 둘이 2초). 작업 줄(스레드)마다 따로 돌려 진짜로 겹치게 하고, wait_for 시간 제한도 실제로 걸리게 한다."""
    return await asyncio.to_thread(lambda: asyncio.run(fn(q, f)))


async def _safe(name: str, coro, timeout: float | None = None, q: str = "") -> dict:
    """서브에이전트 한 개의 실패가 전체 답을 멈추지 않게 감싼다. 매칭 0건(found=False)은 실패가 아니라 성공 응답."""
    try:
        return await asyncio.wait_for(coro, AGENT_TIMEOUT if timeout is None else timeout)
    except asyncio.TimeoutError:
        return _err(name, q, "transient", "응답이 늦어요", True)
    except AgentError as e:
        return _err(name, q, "transient" if e.retryable else "business", e.message, e.retryable, legacy=e.kind)
    except Exception as e:  # never crash the whole answer because one agent failed
        return _err(name, q, "internal", str(e)[:120], False)


async def run(sid: str, question: str, fail: set[str] | None = None, mode: str = "auto"):
    """Async generator of events: step / route / result / final. `fail` injects faults for tests (AC-3 style)."""
    f = facts(sid)
    q, found = pii.mask(question.strip()[:300])
    yield {"type": "step", "agent": "guard", "text": "개인정보 가리기" + (f" ({', '.join(found)})" if found else " (없음)")}
    remember(sid, "user", q)
    if f.get("pending_clarify") and q in ("갤럭시", "아이폰"):
        f["device"] = "galaxy" if q == "갤럭시" else "iphone"
        q = f.pop("pending_clarify")
        yield {"type": "step", "agent": "coordinator", "text": f"기기 기억: {f['device']}"}
    r = route(q, f)
    if mode == "companion" and r["intents"][0] not in ("refuse", "crisis"):
        r = {"intents": ["scam"] if "scam" in r["intents"] else ["companion"]}   # 말벗 mode: still catches crisis/scam
    yield {"type": "route", "intents": r["intents"], "why": r.get("why") or r.get("crisis") or r.get("clarify")}
    if r["intents"] == ["refuse"]:
        yield {"type": "final", "kind": "refuse", "text": "그 요청은 도와드릴 수 없어요. 휴대폰이나 생활에서 궁금한 걸 물어봐 주세요."}
        return
    if r["intents"] == ["crisis"]:
        card = kb.index().answer({"G33": "죽고 싶어 힘들어", "G34": "학대 때려", "G35": "가슴 아파 응급"}[r["guide"]])
        yield {"type": "final", "kind": "crisis", "crisis": r["crisis"], "card": card,
               "text": {"suicide": "지금 많이 힘드시군요. 말해 주셔서 고마워요. 혼자 견디지 마시고 지금 바로 109에 전화해 주세요. 24시간 누군가 들어 드려요.",
                        "abuse": "많이 무섭고 힘드셨겠어요. 어르신 잘못이 아니에요. 1577-1389(노인보호전문기관)에 상담하시고, 위급하면 112에 전화하세요.",
                        "medical": "지금 바로 119에 전화하세요. 저는 의료 판단을 할 수 없어요. 주소를 천천히 말씀하시면 돼요."}[r["crisis"]]}
        return
    if r["intents"] == ["clarify"]:
        if r["clarify"] == "device":
            f["pending_clarify"] = r["pending"]
            yield {"type": "final", "kind": "clarify", "text": "휴대폰 종류에 따라 방법이 달라요. 어떤 휴대폰을 쓰세요?", "options": ["갤럭시", "아이폰"]}
        else:
            yield {"type": "final", "kind": "clarify", "text": "어떤 화면에서 막히셨는지 조금만 더 알려 주세요. 예: '카톡 글씨가 작아요', '이상한 문자가 왔어요'",
                   "options": ["글씨가 작아요", "이상한 문자가 왔어요", "모르는 전화가 와요", "그냥 이야기하고 싶어요"]}
        return
    names = r["intents"]
    yield {"type": "step", "agent": "coordinator", "text": " · ".join(names) + (" 동시에 확인" if len(names) > 1 else " 확인")}
    tasks = []
    for n in names:
        if fail and n in fail:
            async def boom(n=n):
                raise AgentError("unavailable", f"{n} 일시 오류", True)
            tasks.append(_safe(n, boom(), q=q))
        else:
            tasks.append(_safe(n, _in_thread(AGENTS[n], q, f), q=q))
    results = await asyncio.gather(*tasks)          # 서로 다른 작업 줄에서 동시에(시간 = 가장 느린 하나)
    for res in results:
        yield {"type": "result", **res}
    failed = [x["agent"] for x in results if not x["ok"]]
    coverage = None if not failed else f"일부 확인({', '.join(failed)})을 못 했어요. 잠시 후 다시 물어봐 주세요."
    summary = _summarise(results)
    remember(sid, "assistant", summary)
    gaps = [x["error"]["coverageGap"] for x in results if not x["ok"]]
    yield {"type": "final", "kind": "answer", "text": summary, "coverage": coverage, "coverage_gaps": gaps}


def _summarise(results: list[dict]) -> str:
    parts = []
    for x in results:
        if not x["ok"]:
            continue
        if x["agent"] == "scam":
            parts.append(x["advice"])
        elif x["agent"] in ("guide", "life"):
            c = x["card"]
            parts.append(f"'{c['title']}' 방법을 찾았어요. 아래 순서대로 해 보세요." if c["found"] else c["message"])
            from app import conflict
            parts.extend(conflict.sentence(cf) for cf in c.get("conflicts", []))   # 하나를 고르지 않고 양쪽 값 + 출처·날짜
        elif x["agent"] == "companion":
            parts.append(x["text"])
        elif x["agent"] == "handoff":
            parts.append("사람에게 물어볼 수 있는 곳과 가족에게 보낼 문자 초안을 준비했어요. 보내기 전에 꼭 확인해 주세요.")
    return " ".join(parts) or "죄송해요, 지금은 답을 드리지 못했어요."


# ------------------------------------------------------------------ "what apps are on my phone" (vision, optional)
APP_CATALOG = ["카카오톡", "전화", "메시지", "카메라", "갤러리", "사진", "유튜브", "네이버", "카카오T", "카카오맵", "네이버 지도", "날씨",
               "은행", "토스", "쿠팡", "배달의민족", "코레일톡", "정부24", "건강보험", "PASS", "어카운트인포", "시계", "캘린더", "설정",
               "Play 스토어", "App Store", "인터넷", "크롬", "멜론", "지니", "기타"]


def apps_from_photo(image_b64: str) -> dict:
    """Ask a vision model which app icons are on a home-screen photo. Output forced to the catalog enum (+ '기타')."""
    if llm.mode() == "mock":
        return {"ok": False, "apps": [], "message": "사진으로 앱 찾기는 AI가 연결된 뒤에 쓸 수 있어요. 지금은 목록에서 골라 주세요."}
    prompt = ("휴대폰 홈 화면 사진이다. 보이는 앱 이름만 다음 목록에서 골라 JSON 배열로 답하라. 목록 밖이면 '기타'. 설명 금지.\n목록: "
              + ", ".join(APP_CATALOG))
    text, src = llm.vision(prompt, image_b64)
    found = [a for a in APP_CATALOG if a in (text or "")]
    return {"ok": bool(found), "apps": found, "llm": src}
