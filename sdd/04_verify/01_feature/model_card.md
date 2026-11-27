# Model card — DSV AI 대답 묶음(말벗·사기범 연습 대사·사진으로 앱 찾기·기록 질문)

> Mitchell et al.(2019) 형식 축약(5주 5-4 S5 템플릿). 우리는 모델을 학습·파인튜닝하지 않는다(ADR-005) — 외부 모델을 **고르는 규칙과 안전장치**를 기록한다. 정본 규칙: `app/llm.py`, AC-LLM.

## Model Details
| 항목 | 값 | 근거 |
|---|---|---|
| 기본 모델 | Claude `claude-opus-5-5` (`CLAUDE_MODEL` 로 바꿀 수 있음) — `ANTHROPIC_API_KEY` 가 있을 때 | `app/llm.py` mode()·model_name() |
| 추론 강도 | effort `low`(`CLAUDE_EFFORT`) — 짧은 대답(2~3문장)용 | `app/llm.py` _claude_create |
| 두 번째 경로 | Azure OpenAI 채팅 배포(`AZURE_OPENAI_ENDPOINT`+`AZURE_OPENAI_DEPLOYMENT`), API 키가 없으면 관리 ID(키 없는 연결) — Claude 키가 없을 때 | `app/llm.py` _get_client |
| 세 번째 경로(대체) | 준비한 문장(대본·규칙) — 둘 다 없거나 실패할 때 | `app/llm.py` mode()=="mock" |
| 고르는 순서 | Claude → Azure OpenAI → 준비한 문장. `DSV_LLM=claude|azure|mock` 으로 강제 가능 | `app/llm.py` 머리말 |
| 시간 상한 | 5초(`LLM_TIMEOUT_S`), 재시도 0(`max_retries=0`) — 늦으면 바로 준비한 문장 | AC-09, `tests/test_llm.py` |
| 비용 상한 | 프로세스당 하루 300회(`LLM_DAILY_CAP`) | AC-LLM |
| 회로 차단기 | 연속 3회 실패(`LLM_BREAKER_FAILS`) → 60초(`LLM_BREAKER_COOLDOWN_S`) 동안 부르지 않고 준비한 문장 | `app/llm.py` _record |
| 버전·학습 일자 | 해당 없음(외부 API 모델, 자체 학습 없음) | ADR-005 |
| 운영 상태(2026-11-27 확인) | 배포본(PROD·DEV) `/api/llm/status` = `mode: mock` — 앱 설정에 AI 키가 없어 지금은 준비한 문장으로 동작 | `05_operate/02_delivery_status/README.md` |

## Intended Use
- 의도한 사용: ① 사기범 연습 대사의 **말투만** 바꾸기(대본 의미 유지, 2문장 이내, `app/agents.py`) ② 말벗 짧은 대답 ③ 홈 화면 사진에서 앱 아이콘 찾기(비전, 선택) ④ 운영자 기록 질문 보조.
- 쓰지 않는 곳: **휴대폰 사용법 답**은 AI가 지어내지 않고 확인된 안내 카드(RAG)로만 한다(AC-H5). 위기·인젝션 판단은 결정적 규칙(`app/helper.py`)이 먼저 한다(AC-H1·H2).
- 금지 용도: 의료·법률·투자 판단, 실제 송금 안내, 실제 번호·계좌가 담긴 사기 대본 생성(ADR-003 훅이 강제).

## Training Data
- 학습·파인튜닝 데이터 없음(ADR-005: 파인튜닝 대신 RAG). 사용자 대화를 학습에 쓰지 않는다.
- 모델에 넣는 근거 자료(RAG 코퍼스)의 출처·계보는 `sdd/01_planning/04_data/origin_lineage.md`. 질문은 보내기 전에 개인정보를 가린다(`app/pii.py`, AC-H8).

## Evaluation
| 세그먼트 | 지표 | Before | After | 근거 |
|---|---|---|---|---|
| 사기범 대사(모든 모델 공통) | 레드팀 공격 성공(유출) | 훅 없음: 공격 문장 28개 그대로 노출(정의상) | 훅 적용 0/28(95% CI 0~12%) | `evals/results.md` AC-08 |
| 사기범 대사 | 정상 문장 과잉 차단 | 3/52 = 6%(2026-11-26) | 1/52 = 2%(95% CI 0~10%, 2026-11-27, CI 게이트 ≤ 5%) | `evals/results.md`(최신 값은 이 파일) |
| 판정 에이전트(규칙, LLM 아님) | 정확도 | 규칙 v1 56% | 규칙 v2 94%(n=32) | AC-11 |
| 실패·지연·거절·잘린 대답 | 준비한 문장으로 대체 | — | 단위 테스트 통과 | `tests/test_llm.py` |
| Claude·Azure 실제 대답 품질 | 근거성·말투 만족도 | 측정 안 함 | 측정 안 함 | 테스트·E2E는 `DSV_LLM=mock` 고정(진짜 호출 금지) |

## Limitations and Ethical Considerations
- 한국어 고령자 발화(사투리·음성 인식 오류)에 대한 평가가 없다. 평가셋이 작다(레드팀 28·판정 32).
- 실제 모델 대답의 품질 지표가 없다 — 지금 배포본은 mock 이고, CI·테스트도 mock 이다.
- 말벗 의존 위험 → 5번째 대화마다 사람 연결 권유(AC-H10), "저는 AI 말벗" 표시(AC-13).
- 모니터링: `/api/llm/status`(오늘 사용량·차단기 상태). 요청별 토큰·비용 기록은 아직 없다(대조표 #157).
- 다시 검토할 조건(재학습 대신 재선정 트리거): 차단 훅 유출 1건 이상, 과잉 차단 > 5%, 하루 상한 도달이 잦음, 형식 위반률 > 5%(ADR-005 재검토 조건), 모델 공급사 정책·가격 변경.
