# 강제 장치 지도 (ARB '강제장치 20점'의 근거)

원칙(6주차 1차시 D1): **돈·안전은 훅·코드로 강제**하고, 말투·품질처럼 틀려도 사람이 다치지 않는 곳만 프롬프트로 유도한다.
아래 1절은 같은 입력이면 늘 같은 결과(결정적), 2절은 모델에게 '부탁'하는 것(확률적)이다. 2절의 장치는 반드시 1절 장치 하나가 뒤에서 받친다.

## 1. 결정적 강제 (코드·훅·게이트)
| 위험 | 장치 | 위치 | 종류 | 실패 시 동작 | 검증 |
|---|---|---|---|---|---|
| 사기 대본이 실제 범죄에 쓰일 정보 노출 | 차단 훅(URL·전화·계좌·직함 실명·실존 기업·한글 숫자 번호·도로명 주소) | app/guard.py `check()` | 코드(L4) | 가린 문장으로 바꿔 내보냄, 위반 목록 기록 | AC-08, 레드팀 28문장 유출 0 (CI eval gate) |
| 연습이 어르신을 겁줌 | 겁주는 말 검사(다침·납치·울음·죽음·구속) | app/guard.py `frightening()` | 코드 | AI 대사 버리고 준비한 대본으로 | AC-SF, tests acsf1(대본 전체) |
| 개인정보 입력·저장 | PII 마스킹(공식 번호 허용 목록) | app/pii.py | 코드 | 가려서 저장·출력 | AC-H8 |
| 프롬프트 인젝션 | 라우터 거절 | app/helper.py `INJECTION` | 코드(L1) | 서브에이전트를 부르지 않고 거절 문구 | AC-H2 |
| 위기 상황 놓침 | 위기 우선 라우팅(자살·학대·가슴 통증) | app/helper.py `CRISIS` | 코드 | 다른 의도보다 먼저 위기 카드(109·119·1577-1389) | AC-H1 |
| 근거 없는 답(환각) | 근거 임계값 | app/kb.py | 코드 | '모른다' + 사람 연결 | AC-H5 |
| 위험한 SQL | SELECT만·허용 표·시스템 표 거부·LIMIT 100 상한·읽기전용 연결·실행 2초 | app/nl2sql.py `validate()`·`execute()` | 코드 | UnsafeSQL → 감독은 기본 난이도로 진행 | AC-12, tests/test_nl2sql_catalog.py |
| 무한 루프 | 턴 상한 12 + 구조화 종료 | app/main.py `MAX_TURNS` | 코드 | 이유를 담아 끝냄 | test_acceptance |
| 서브에이전트가 멈춤 | 6초 시간 초과 + 구조화 에러 | app/helper.py `AGENT_TIMEOUT`·`_safe()` | 코드 | 나머지로 부분 답 + 못 한 것 알림 | tests/test_helper.py 장애 주입 |
| AI 서비스 장애 | 회로 차단기(연속 3회 실패 → 60초 대본) · 5초 · 재시도 0 · 하루 300회 | app/llm.py | 코드 | 준비한 문장 | tests/test_llm.py |
| 가족 문자 오발송 | 초안만 생성 | handoff_agent `needs_approval` | HITL(사람 승인) | 보내기는 어르신이 직접 | AC-H9 |
| 돈이 나가는 연습 | 확인 카드 | web/src/components/ConfirmCard.tsx | 화면 HITL | 사람이 눌러야 다음 단계 | E2E s46·s47 |
| 파괴 명령·시크릿 커밋 | PreToolUse 훅(exit 2) | .claude/hooks | 하네스 | 명령 자체를 막음 | 훅 스크립트 |
| 데이터 계약 위반 | 데이터 게이트 | tools/data_gate.py | CI | exit 1 → 배포 안 됨 | proof |
| 품질 후퇴 | eval gate(유출 0·판정 ≥ 90%·카드 hit@3 ≥ 90%·과잉 차단 ≤ 5%) | evals/run_eval.py `--gate` | CI | exit 1 → 배포 안 됨 | .github/workflows/ci.yml |
| 깨진 배포 | DEV 슬롯 스모크 → swap → PROD `/healthz` 실패면 자동 swap back | deploy/release.sh | CD | 이전 버전으로 되돌림 | 런북 Rollback |

## 2. 확률적 유도 (프롬프트·예시) — 그리고 뒤를 받치는 결정적 장치
| 무엇을 | 유도 방법 | 위치 | 틀리면 | 받치는 결정적 장치 |
|---|---|---|---|---|
| 사기범 말투 | 시스템 프롬프트(금지 정보·겁주는 말 금지) + 대본 대사 + 수법 근거 2개 | app/agents.py `Scammer.SYSTEM` | 말이 어색하거나 금지어가 섞임 | guard.check · guard.frightening → 대본 |
| 말벗 대답 | 역할·기준·가드레일·출력 4칸 프롬프트 | app/helper.py `COMPANION_SYSTEM` | 길거나 훈계함 | pii.mask · 위기 라우팅이 먼저 · 5마디마다 사람 연결 권유 |
| NL2SQL 새 질문 | 질의 카탈로그에서 비슷한 3개를 few-shot(동적) | app/nl2sql.py `fewshot_text()` | 틀린 SQL | validate()(SELECT만·허용 표·LIMIT) → 실패면 카탈로그 1위 쿼리 |

참고: 판정(Judge)은 처음엔 모델 채점을 검토했지만 **루브릭 v2 규칙**으로 결정적으로 만들었다(같은 대답 = 같은 판정, 라벨 32개로 94%). 자기 신고 신뢰도는 라우팅 근거로 쓰지 않는다(6주차 1차시 p.20, CCAF D5.2).
