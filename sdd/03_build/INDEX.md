# 03_build — INDEX (current-state, 2026-11-24 v17 · 숫자 갱신 2026-11-26)

실행 로그가 아니라 '지금 코드가 이렇게 되어 있다'만 적는다. 서술 순서: Absorbed Planning → entry → router → leaf → modules → behavior.

## Absorbed Planning
- 01_feature 의 AC 96개(2026-11-27) 중 자동 게이트(proof·e2e)로 묶인 것 89개, 수동·운영·QA 스크립트 7개 — 10_test 추적표 참고. ADR-001~007 반영.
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
- coordinator(`helper.route`): 위기 > 거부(인젝션) > 사기 > 안내/생활 > 말벗 순서로 의도 결정, 독립 서브에이전트를 **병렬** 실행(`asyncio.gather`) + 실패 격리(`_safe`) + 커버리지 주석.
- guide/life agent → `kb.GuideIndex`(질의 재작성 → BM25+2-gram RRF → 기기 메타 필터 → 재순위 → 근거 임계값) + `cards.CardIndex`(강의·혜택 연결, A2UI 부품).
- scam agent(위험 신호 규칙 + 사례 RAG), companion(LLM, 실패 시 대체 문장), handoff(사람 연결·문자 초안은 승인 후).
- 사기꾼·판정·감독 에이전트(`app/agents.py`): 사기꾼 대사는 `app/guard.py` 훅을 반드시 통과(ADR-003).

## modules
- `app/rag.py` BM25 · `app/kb.py` 안내 색인 · `app/cards.py` 통합 카드 색인(벡터: Azure 임베딩 또는 글자 TF-IDF)
- `app/pii.py` 개인정보 가림 · `app/guard.py` 차단 훅 · `app/llm.py` Claude(ANTHROPIC_API_KEY) → Azure OpenAI(관리 ID) → 준비한 문장 · `app/db.py` SQLite 기록
- `app/pipeline.py` raw → gold(정제·출처 확인) · `tools/build_*.py` 강의·건강·공공 데이터 생성(검토 기한 review_by)

## behavior (화면)
- `static/app.js` 단일 ES 모듈. 홈(오늘의 추천 + 4묶음), 키오스크·택시·사기전화·문자 연습, 배움 교실 5과정 35강, 안심이 TV, 반려동물 15종, 건강·날씨(위치는 브라우저 안에서만), 혜택·정보, 몸 풀기·걷기, 절기 요리 놀이, 가족 자랑(카카오 공유).
- `static/village.js` Marble 3D 마을(실패 시 다시 불러오기). `static/art.js` 캐릭터·반려동물 SVG.
