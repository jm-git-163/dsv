# 03_build — INDEX (current-state, 2026-11-24 v17 · 숫자 갱신 2026-11-26)

실행 로그가 아니라 '지금 코드가 이렇게 되어 있다'만 적는다. 서술 순서: Absorbed Planning → entry → router → leaf → modules → behavior.

## Absorbed Planning
- 01_feature 의 AC 100개(2026-11-27) 중 자동 게이트(proof·e2e)로 묶인 것 93개, 수동·운영·QA 스크립트 7개 — 10_test 추적표 참고. ADR-001~007 반영.
- 레퍼런스 구조와 다른 점: 서비스 코드는 `services/` 대신 단일 서비스 `app/`(FastAPI 1개 컨테이너, ADR-002 App Service). 나눌 이유(독립 배포·스케일 차이)가 아직 없어서 비례성 원칙으로 합쳐 둠.

## entry
- `app/main.py` — FastAPI. 정적 화면(`static/`) + REST + SSE. `/healthz` 상태 확인.

## router
- 사기 연습: `/api/scam/*` (시나리오·문자·턴 SSE) → `app/agents.py`
- 물어보기: `POST /api/helper/ask` (본문으로 질문, 답은 SSE 형식 이어 받기 — AC-PV) → `app/helper.py` coordinator
- 학습·건강·공공: `/api/learn`, `/api/health/today`, `/api/public` → `app/learn.py`
- 감독(NL2SQL): `/api/admin/ask` → `app/nl2sql.py`
- 음성: `/api/tts` → `app/tts.py`(ElevenLabs, 미설정 시 204 → 브라우저 음성)

## leaf (에이전트·서브에이전트)
- coordinator(`helper.route`): 거부(인젝션) > 위기 > 애매하면 되묻기 > 사기·사람 연결·안내·생활 > 말벗 순서로 의도 결정. 사기 확인은 단어가 아니라 맥락(`scam_context`: 받은 연락·사칭·돈 요구), 놓친 사기에는 안전망(`safety_net`)이 '판단 어려움·직접 확인'을 맨 앞에. 독립 서브에이전트를 스레드로 **진짜 동시** 실행(`asyncio.to_thread`, 서브마다 6초) + 실패 격리(`_safe`, 구조화 에러) + 커버리지 주석.
- guide/life agent → `kb.GuideIndex`(질의 재작성 → BM25+2-gram RRF → 기기 메타 필터 → 재순위 → 근거 임계값) + `cards.CardIndex`(강의·혜택 연결, A2UI 부품).
- scam agent(위험 신호 규칙 + 사례 RAG), companion(LLM, 실패 시 대체 문장), handoff(사람 연결·문자 초안은 승인 후).
- 사기꾼·판정·감독 에이전트(`app/agents.py`): 사기꾼 대사는 `app/guard.py` 훅을 반드시 통과(ADR-003).

## modules
- `app/rag.py` BM25 · `app/kb.py` 안내 색인 · `app/cards.py` 통합 카드 색인(벡터: Azure 임베딩 또는 글자 TF-IDF)
- `app/pii.py` 개인정보 가림 · `app/guard.py` 차단 훅 · `app/llm.py` Claude(ANTHROPIC_API_KEY) → Azure OpenAI(관리 ID) → 준비한 문장 · `app/db.py` SQLite 기록
- `app/pipeline.py` raw → gold(정제·출처 확인) · `tools/build_*.py` 강의·건강·공공 데이터 생성(검토 기한 review_by)
- `app/nl2sql.py` NL2SQL(규칙 → 질의 카탈로그 RAG·동적 few-shot → LLM 생성 + 자기교정 최대 3회 → 카탈로그 대체, SELECT만·읽기전용·2초) · `data/sql_catalog.json`
- `app/collect_welfare.py` 공공데이터포털 복지 목록 수집(브론즈 → 실버 → 골드, 백오프 3회·서킷) · `app/conflict.py` 상충 정보(양쪽 값·출처·날짜, conflict 로그)

## behavior (화면)
- 새 화면(주 화면): React `web/src/` → 빌드 `static/new`, 주소 `/new`(ADR-007). 화면별 폴더 `web/src/pages/*` — 홈(날씨·오늘의 한마디·꼭 해 볼 연습), 연습(kiosk·bank·taxi·scam·smish), 배움 교실(learn — 휴대폰 따라 하기 `components/PhoneSim.tsx`), AI 비서(assistant — 섞인 질문·단계 보기), 도와줘요(sos), 생활(life: info·guard·move·cook·health·benefit — 복지로 최신 목록·상충 안내 `components/WelfareLatest.tsx`), 안심이 TV(tv), 반려동물·산책(pet). 공용: 안심이 캐릭터 `components/Ansimi.tsx`, 확인 카드 `components/ConfirmCard.tsx`, 만보기 `lib/pedometer.ts`.
- 기존 화면(안전망): `static/app.js` 단일 ES 모듈(주소 `/`), `static/village.js` 3D 마을, `static/art.js` 그림, 꿈결 스텝 `static/dreamstep/`(연결은 `js/dsv.js`).
