# API 명세 (FastAPI · `app/main.py`)

기준: 과제3 단계17 · 교수님 설계문서 'RFC API 인터페이스 명세서' 형식(엔드포인트 표 · 요청/응답 스키마 · SSE 순서 규칙 · 오류 범주).
원칙: 개인 식별 정보를 받지 않는다(별명 `alias` ≤ 20자만). 질문은 주소가 아니라 POST 본문으로(AC-PV). 키 값은 어떤 응답에도 넣지 않는다.

## 1. 엔드포인트
| 메서드 | 경로 | 하는 일 | 요청 | 응답 |
|---|---|---|---|---|
| GET | `/readyz` | 준비 상태(검색 색인·질의 카탈로그를 다 올렸나) — startup·readiness·liveness 분리 | — | 준비되면 200 `{status:"ready"}`, 전에는 **503** `{status:"starting"}` |
| GET | `/healthz` | 상태 검사(App Service·release.sh·CD 스모크가 같이 씀 — 계약 바꾸지 말 것) | — | `{status:"ok", llm_mode:"claude"\|"azure"\|"mock", scenarios:int, telemetry:"on"\|"off"}` |
| GET | `/api/llm/status` | AI 연결 점검 | — | 모드·모델·오늘 사용 횟수·회로 차단기 상태(키 값 없음) |
| GET | `/api/tts?t=` | 문장 음성(mp3) | `t` 읽을 문장 | `audio/mpeg` · 키 없거나 실패 → **204**(브라우저 음성으로 대체) |
| GET | `/api/tts/status` | 음성 점검 | — | 켜짐 여부·꺼진 이유(no_key 등) |
| GET | `/api/config` | 브라우저에 공개해도 되는 설정 | — | `{kakao_js_key}`(도메인 제한 공개 키) |
| GET | `/api/learn` | 배움 교실 과정·강의·퀴즈·출처 | — | 강의 목록 |
| GET | `/api/public` | 공공 정보(혜택·돌봄·배움·안전) | — | 카드 목록 |
| GET | `/api/health/today` | 절기·계절 건강 수칙 | — | 오늘 카드 |
| GET | `/api/welfare/latest?limit=` | 자동 수집 복지 목록(골드) | `limit` 1~100(기본 30) | `{source, fetched_at, count, items[], status{last_run,ok,error,count}, enabled}` · 골드 없으면 `count:0, items:[]` |
| GET | `/api/scam/scenarios` | 사기 전화 장면 목록 | — | `[{id,title,stages,source}]` |
| GET | `/api/scam/drill` | 꿈결 스텝용 한 토막(훅 통과) | — | `{scenario,caller,technique,line,choices[{text,label,why}],source}` |
| POST | `/api/scam/start` | 연습 시작(감독이 난이도 결정) | `{alias≤20, scenario?}` | `{session_id, ai_notice, difficulty, hint_mode, scenario, sms{...}}` |
| POST | `/api/scam/sms` | 미끼 문자에 대한 행동 | `{session_id, action: click\|delete\|verify}` | `{feedback, difficulty, next:"incoming_call"}` |
| GET | `/api/scam/turn?session_id=&choice=` | 한 턴(SSE) — `choice` -1 전화 받기, 0~ 선택지, 99 끊기 | — | `text/event-stream` (2절) |
| POST | `/api/task/log` | 고정 흐름 연습 기록 | `{alias, scene: kiosk\|taxi\|drill, duration_s, mistakes}` | `{ok:true}` · 다른 scene → 400 |
| POST | `/api/helper/facts` | case facts 저장(기종·내 앱·가족 호칭) | `{sid≤40, device?: galaxy\|iphone, apps[≤40], family≤20}` | `{ok, device, apps}` (목록 밖 앱은 버림) |
| POST | `/api/helper/ask` | AI 비서 질문(SSE) | `{sid≤40, q≤300(모델 한도 2000), mode: auto\|companion}` | `text/event-stream` (2절) · q > 300 → 400 · **GET 은 405** |
| POST | `/api/helper/apps-from-photo` | 홈 화면 사진 → 앱 이름(메모리에서만 처리, 저장 안 함) | `{image_b64 ≤ 6MB}` | 앱 목록 |
| GET | `/api/helper/catalog` | 알아보는 앱 목록 | — | `{apps[]}` |
| POST | `/api/admin/ask` | 운영자 NL2SQL(읽기 전용) | `{question≤200}` | 3절 |
| GET | `/`, `/new/*`, `/admin`, `/sw.js`, manifest | 화면·PWA 파일 | — | HTML/JS |

## 2. SSE 순서 규칙
모든 이벤트는 `data: {json}\n\n`. 마지막 이벤트는 늘 `type:"final"` 하나다(그 뒤로 아무것도 보내지 않는다).
- `/api/helper/ask` 의 모든 이벤트에 `run_id`(한 질문)·`seq`(1부터 1씩)·`ts`(서버 시각). 계약 원본: `events.schema.json`, 검사: `tests/test_sse_contract.py`.
- 처리 중 예외: `error{isError, errorCategory, isRetryable, message}` 뒤 `final{kind:"error"}` 로 닫는다.
- 첫 이벤트(개인정보 가리기 단계)까지 p95 < 2초(모의 AI 기준 테스트). 화면은 기다리는 동안 최신 단계를 말풍선에 바로 보여 준다(`aria-live="polite"`).

**`/api/helper/ask`** — `step`(guard: 개인정보 가리기) → [`step`(coordinator: 기기 기억)] → `route{intents, why}` → 분기
- 인젝션: `final{kind:"refuse"}` · 위기: `final{kind:"crisis", card}` · 애매함: `final{kind:"clarify", options?}` — 서브에이전트를 부르지 않는다.
- 그 밖: `step`(○○ 동시에 확인) → `result{agent, ok, ...}` × 서브 수(끝나는 순서대로) → `final{kind:"answer", text, coverage, coverage_gaps[]}`
- 서브 실패: `result{agent, ok:false, isError:true, error:{errorCategory, isRetryable, message, attemptedQueries, alternatives, coverageGap}}` — 그래도 `final` 은 온다(부분 답).

**`/api/scam/turn`** — [`step`(judge) → `judge{label, feedback, technique}`] → (끝이면) `final{done:true, result, summary}` / (계속) `step`(director) → `step`(scammer) → `guard{violations[]}` → `final{done:false, line, llm, grounding[], choices[], hint?}`
- 턴 12 초과: 바로 `final{done:true, result:"fail", error:{type:"loop_cap"}}`. 잘못된 선택 번호: `error{message}` 후 종료.

## 3. 오류 범주
| 범주 | 언제 | HTTP / 표시 | 다시 시도 |
|---|---|---|---|
| 입력 검증 | 길이 초과·형식(Pydantic) | 422 · 질문 300자 초과 400 | 고쳐서 |
| 세션 없음 | 서버 재시작 등으로 session_id 가 없음 | 404 "처음부터 다시 시작해 주세요" | 새로 시작 |
| 방법 불가 | `/api/helper/ask` 를 GET 으로 | 405 | 아니오 |
| 서브에이전트 실패 | 6초 초과·예외 | SSE `result{ok:false, isError, error:{errorCategory, isRetryable}}` + 부분 답 | isRetryable 이면 예 |
| 루프 상한 | 턴 12 초과 | SSE `final{error:{type:"loop_cap"}}` | 새 판 |
| AI 실패 | 5초 초과·오류·회로 차단 | 오류를 내지 않고 준비한 문장(`llm:"fallback"`) | 자동 |
| NL2SQL | `/api/admin/ask` | `status`: `ok` · `empty`(0건 = 실패 아님) · `clarification_needed`(누구인지 없음) · `access_failure`(DB 연결 실패, retryable) · 400 `{status:"error"}`(위험한 SQL·2초 초과) | access_failure 만 예 |
| 외부 수집 | 공공데이터포털 | `/api/welfare/latest` 의 `status.error`: `no_key` · `fetch failed` · `portal error <코드>` · `0 valid items` · `circuit_open` — 골드는 그대로 | 자동(백오프 3회·서킷) |
| 음성 | ElevenLabs 키 없음·실패 | 204 | 브라우저 음성 |

테스트: `tests/test_helper.py`(SSE·부분 답) · `tests/test_acceptance.py`(사기 턴·루프 상한) · `tests/test_nl2sql_catalog.py`(access_failure) · `tests/test_collect_welfare.py`(수집 오류·서킷) · E2E `proof/e2e/s52_react_chat.py`.
