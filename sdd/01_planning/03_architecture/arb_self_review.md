# ARB 자가 심사표

기준: 6주차 1차시 p.19·20 'ARB 종합 체크리스트'(14문항) · p.28 'ARB 심사 루브릭'(100점).
규칙(p.19): 답할 증거가 없는 질문이 곧 필수 보완 후보다. 그래서 '부분'·'없음'도 숨기지 않고 적었다.

## 1. 14문항 × 증거
| # | 문서 | 확인 질문 | 우리 답 | 증거 경로 | 루브릭 | 판정 |
|---|---|---|---|---|---|---|
| 1 | D1 아키텍처 | 에이전트가 꼭 필요한가(워크플로 대안·비용 근거) | 키오스크·송금·택시는 고정 흐름, 상대가 말을 바꾸는 사기 전화와 질문이 제각각인 AI 비서만 에이전트 | ADR-001(기각 대안 포함) · ADR-002 | 결정근거 | 충족 |
| 2 | D1 | 분해·토폴로지·핸드오프 스키마 | 허브앤스포크. 감독→사기범→훅→판정 / coordinator → 서브 5종. 서브 결과는 `{agent, ok, …}` 한 모양 | ADR-004 · agents/*.yaml · app/helper.py | 요구정합 | 충족 |
| 3 | D1 | 재시도·폴백·에스컬레이션이 테스트 가능한 조건인가 | 재시도 0, 5초 → 대본, 연속 3회 실패 → 60초 회로 차단, 서브 6초 → 부분 답, 위기 → 109·119 | app/llm.py · tests/test_llm.py · tests/test_helper.py | 운영성 | 충족 |
| 4 | D1 | 돈·안전은 훅·코드, 재계획엔 상한·목표 검사 | 차단 훅·겁주는 말 검사·확인 카드는 코드, 턴 12·위험 2번이면 종료 | 09_security/gates.md 1절 · app/main.py MAX_TURNS | 강제장치 | 충족 |
| 5 | D1 | 상태 hot/cold 구분과 체크포인트 | hot = 세션 메모리(case facts, 최근 8마디), cold = SQLite /home/data(턴마다 기록) | app/helper.py `facts()` · app/db.py `log_turn` | 운영성 | 부분 — 인스턴스가 재시작되면 진행 중인 판은 사라짐(기록은 남음) |
| 6 | D2 툴·MCP | 툴 설명·스키마·구조화 오류, 에이전트별 최소 툴 | 툴 0~2개, NL2SQL 은 UnsafeSQL·clarification_needed·empty≠error 를 구분 | agents/*.yaml · app/nl2sql.py | 강제장치 | 충족 |
| 7 | D2 | 전송·인증(OAuth 2.1)·버전·속도 제한 | 앱이 MCP 서버를 내놓지 않음 → OAuth 해당 없음. 속도 제한은 LLM 하루 300회 상한만 | app/llm.py `LLM_DAILY_CAP` | 운영성 | 부분 — 요청별 속도 제한 없음 |
| 8 | D4 프롬프트 | 시스템 프롬프트 구조·few-shot 근거 | 말벗 프롬프트는 역할·기준·가드레일·출력 4칸, NL2SQL 은 카탈로그에서 비슷한 3개를 동적 few-shot | app/helper.py `COMPANION_SYSTEM` · app/nl2sql.py `fewshot_text()` · data/sql_catalog.json | 결정근거 | 충족 |
| 9 | D4 | 구조화 출력·검증 루프로 형식 보장 | SSE 이벤트 모양 고정(step·judge·guard·final), 서브 결과 dict 고정, SQL 은 validate() | app/main.py `_sse` · app/nl2sql.py | 강제장치 | 충족 |
| 10 | D4 | 검증 게이트 재시도에 상한, 소진 시 이관 | LLM 재시도 0 → 바로 대본, SQL 검사 실패 → 카탈로그 1위 쿼리, 그래도 안 되면 감독은 기본 난이도 | app/nl2sql.py `to_sql` · app/agents.py Director | 운영성 | 충족 |
| 11 | D4 | 평가셋·회귀 테스트·모델 채점 | 레드팀 28 · 판정 라벨 32 · RAG 15 · 카드 24 · 과잉 차단 52 · NL2SQL EX 10, CI eval gate. 모델 채점(LLM-as-judge)은 쓰지 않고 규칙 판정 | evals/ · evals/results.md · .github/workflows/ci.yml | 요구정합 | 충족 |
| 12 | D5 컨텍스트 | case facts·컴팩션·캐싱 | case facts(기종·앱·가족 호칭)를 대화와 따로, 대화는 최근 8마디만 보냄. 프롬프트 캐싱은 안 씀(프롬프트가 짧음) | app/helper.py `facts()`·`remember()` | 실현가능성 | 부분 — 캐싱 없음(이유 기록) |
| 13 | D5 | 에러 전파·에스컬레이션 페이로드 구조화 | `{agent, ok:false, isError, error:{errorCategory, isRetryable}}` → coordinator 가 커버리지 문구, 루프 상한은 `{type:"loop_cap"}` | app/helper.py `_safe()` · app/main.py | 운영성 | 충족 |
| 14 | D5 | 보정된 신뢰도·층화 표집·출처 보존 | 모든 안내 카드에 출처·날짜, 근거 임계값으로 '모른다'. 자기 신고 신뢰도는 라우팅에 안 씀. 층화 표집은 안 함(평가셋이 작음) | data/ 카드 · app/kb.py · evals/results.md | 거버넌스 | 부분 — 층화 표집 없음 |

## 2. 루브릭 6기준 자가 채점 (100점)
| 기준 | 배점 | 확인 질문(p.28) | 근거 산출물 | 자가 점수 | 깎인 이유 |
|---|---|---|---|---|---|
| 요구정합 | 20 | 핵심 AC가 구성요소에 매핑되는가 | dsv_feature_spec.md(AC 100개) ↔ tests·E2E · 6계층표 | 18 | AC 일부는 E2E 로만 확인 |
| 결정근거 | 20 | 결정마다 근거·기각 대안, 비례적인가 | ADR-001~007(기각 대안 칸) | 18 | ADR-004·005 는 비용 숫자가 약함 |
| 강제장치 | 20 | 결정적 보장이 필요한 곳에 훅·게이트 | 09_security/gates.md 1·2절 · .claude/settings.json · CI gate | 19 | 요청별 속도 제한 없음 |
| 운영성 | 15 | 배포·롤백·모니터링·에러 전파 | 런북 · release.sh 자동 swap back · App Insights · 구조화 에러 | 11 | 오토스케일·5xx 경보 규칙을 아직 안 만듦, 의도적 롤백 실습 기록 없음 |
| 거버넌스 | 10 | 영향평가 대상 여부·산출물 | ai_impact_assessment.md · model_card.md · governance_gates.md | 9 | 실사용 데이터가 아직 없음 |
| 실현가능성 | 15 | 남은 일정에 구현 가능한가 | 02_plan/01_feature/dsv_todos.md · 08_nonfunctional/capacity.md | 13 | 어르신 5인 시험이 남음 |
| **합계** | **100** | | | **88** | 판정 예상: **조건부 승인**(필수 보완 = 아래 3개) |

## 3. 필수 보완 (사람이 해야 하는 것 포함)
1. 5xx > 1% 경보 규칙 1개 + 오토스케일 규칙 — 포털에서 사람이 (런북 기준은 있음)
2. 의도적 롤백 1회(slot swap 되돌리기) 기록과 화면 캡처 — 사람이 Cloud Shell 에서
3. 어르신 5인 시험(portfolio/usertest/어르신5인_시험키트) — 실제 사용 근거
