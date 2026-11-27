# 04_verify — 검증 3블록 + 회귀 4분면 (기준일 2026-11-27)

> 형식: verify 3블록(Status · Retained Checks · Residual Risk)과 회귀 4분면(direct · upstream · downstream · shared, 3주 3차시 p.16·5-4 S6). 검증 대상 변경 = v30 생활 중심 재정비(2026-11-26) + 커밋 41e2e1d(서브에이전트 실제 동시 실행 · 앱 계측 · 복지 서비스 자동 수집).
> 검증 환경: local(Windows 11, Git Bash) — 클라우드 배포본은 `sdd/05_operate/02_delivery_status/README.md`.

## Status
| 무엇 | 결과 | 증거 |
|---|---|---|
| proof(build → data_gate → 단위 테스트 → eval) | **PASS** — 단위 테스트 121개 모두 PASSED(2026-11-27, NL2SQL 보류 평가·복지 수집 서킷·루프 상한·20턴·섞인 질문·카드 없는 사용법 질문 테스트 포함) | `tmp/proof-results.json`(2026-11-27 로컬 실행) |
| `./lab.sh verify`(이 PC 기본 파이썬) | **FAIL**(tests 단계) — §아래 '이 PC에서 lab.sh' | 같은 파일을 덮어쓴 뒤 venv 로 proof 재실행 |
| GitHub CI(proof·data gate·eval gate) | PASS — run 45908184019 · 45908670119 | https://github.com/jm-git-163/dsv/actions |
| 수용 기준 | 97개 — 자동 게이트(proof·e2e)와 수동 구분은 10_test 추적표(96개 시점 89·7, 97번째 AC-NC 는 자동)(10_test 추적표) | `sdd/01_planning/10_test/README.md` |
| 레드팀(차단 훅) | 유출 0/28 | `evals/results.md` |
| E2E 화면 점검 | 파일 48개(`proof/e2e/s*.py`, s10~s62). 48개를 한 번에 다시 돌린 기록은 없음. v30 뒤 React 화면 점검 16개 + s61 재실행 PASS(`tmp/e2e/rerun_20261126_v30c.txt`), 2026-11-25 묶음 실행에서 s57 시간 초과 → 개별 재실행 PASS(`tmp/e2e/rerun_20261125_v29-2.txt`) | `tmp/e2e/` |

### 이 PC(윈도우 Git Bash)에서 `./lab.sh verify` 가 하는 일과 결과(2026-11-27)
- 하는 일: `.agentic-dev/contract.json` 의 `build`(`python -m app.pipeline`) → `proof`(`python proof/run_proof.py`)를 `python3`(없으면 `python`)로 실행. 결과는 `tmp/proof-results.json`. 클라우드 리소스는 만들지 않는다.
- 이 PC의 `python3` 는 Microsoft Store 파이썬 3.12(`WindowsApps`)라 ① 그냥 돌리면 하위 프로세스 출력(한글)을 cp949 로 읽다가 `UnicodeDecodeError` 로 멈춘다 ② `PYTHONUTF8=1 ./lab.sh verify` 로 돌리면 build·data_gate·eval 은 PASS, tests 는 **FAIL**(그 파이썬에 pytest 가 없음).
- 같은 이유로 `python -X utf8 proof/run_proof.py` 만으로는 하위 프로세스가 UTF-8 모드를 물려받지 못해 멈춘다. 통과 명령: `PYTHONUTF8=1 <venv>/Scripts/python.exe -X utf8 proof/run_proof.py` → `PROOF PASS {"build": true, "data_gate": true, "tests": true, "eval": true}`.
- 부작용: proof 의 build 단계가 `data/gold/manifest.json` 의 `built_at` 을, eval 단계가 `evals/results.md`·`results.json` 을 다시 쓴다.

## Retained Checks
| suite | runner | 대상 AC | artifact |
|---|---|---|---|
| `tests/test_acceptance.py`(13) | pytest | AC-01·03~08·11~13, /healthz, NL2SQL 시간 상한, 계측 선택 켜짐 | `tmp/proof-results.json` |
| `tests/test_helper.py`(16) | pytest | AC-H1~H10·PV, 실제 동시 실행·시간 제한 | 同 |
| `tests/test_llm.py`(11) | pytest | AC-LLM·AC-09 | 同 |
| `tests/test_learn.py`(10) · `tests/test_cards.py`(5) | pytest | AC-L1·L2·L4·W1·W2·B1·R1·R2·P2 | 同 |
| `tests/test_scenarios.py`(8) · `tests/test_flag_highlight.py`(1) | pytest | AC-EX·SF·S1 | 同 |
| `tests/test_collect_welfare.py`(5) | pytest | AC-DC | 同 |
| `tests/test_tts.py`(2) · `tests/test_static_js.py`(1) | pytest | AC-V1, 기존 화면 문법 | 同 |
| `evals/run_eval.py --gate` | python | AC-08·11·R1 | `evals/results.md` |
| `tools/data_gate.py` | python | AC-S1, 데이터 계약 | proof data_gate 단계 |
| `proof/e2e/s*.py`(48) | Playwright + Chrome | 화면 AC(10_test 추적표 'e2e') | `tmp/e2e-results.json`, `tmp/e2e/` |

### Regression Scope (회귀 4분면)
| 분면 | 대상 | 확인 방법(테스트·E2E 파일) |
|---|---|---|
| direct | `app/helper.py`(서브에이전트를 스레드로 → 실제 동시 실행·6초 제한) · `app/main.py`(계측 `_telemetry`, `/api/welfare/latest`) · `app/collect_welfare.py` · v30 화면: `web/src/lib/pedometer.ts`·`components/Steps.tsx`(만보기), `components/DailySaying.tsx`(오늘의 한마디), 문자 퀴즈 5문제(`pages/smish`), `static/dreamstep/js/dsv.js`(생활 문제만), `web/src/lib/device.ts`(기기 짐작) | `tests/test_helper.py::test_subagents_really_run_in_parallel` · `::test_subagent_timeout_really_cuts` · `tests/test_acceptance.py::test_telemetry_is_optional_and_never_breaks_startup` · `tests/test_collect_welfare.py`(5) · E2E `s53_react_life.py` · `s61_daily_saying.py` · `s62_welfare_latest.py` · `s44_react_smish.py` · `s59_dreamstep.py` · `s56_lesson_phone_sim_iphone.py` |
| upstream | 서브에이전트가 의존하는 검색(`app/kb.py`·`app/cards.py`)·AI(`app/llm.py`) · 배움 교실 자료(`data/lessons.json` → `/api/learn`, dsv.js 가 읽음) · 공공데이터포털 응답 형식(공식 SWAGGER 기준 가짜 XML) · `azure-monitor-opentelemetry` 패키지 | `tests/test_cards.py` · `tests/test_learn.py` · `tests/test_llm.py` · `tests/test_helper.py::test_ach4_grounded_with_source_and_date` · `tests/test_collect_welfare.py::test_parse_and_silver`(가짜 응답) · 계측 테스트의 '패키지 없음' 경우 |
| downstream | 도우미 SSE 를 받는 AI 비서 화면(`web/src/pages/assistant/Chat.tsx`) · 혜택 화면 '복지로 최신 목록'(`web/src/components/WelfareLatest.tsx`) · 홈(걸음 카드·오늘의 한마디) · 배포 스모크(`deploy/release.sh` 가 `/healthz` 를 봄) · CI eval gate | `tests/test_helper.py::test_helper_sse_endpoint` · E2E `s52_react_chat.py` · `s62_welfare_latest.py` · `s42_react_shell.py` · `s53_react_life.py` · `tests/test_acceptance.py::test_healthz` · `python -m evals.run_eval --gate` |
| shared | `app/guard.py`(사기범 대사·평가·시나리오 공용) · `app/llm.py`(모든 AI 대답 한 곳) · `/healthz` 응답 계약(App Service 상태 검사·`release.sh`·CD 가 같이 씀) · 기존 앱과 함께 쓰는 localStorage 키(`stars`·`daily`·`device`·`learn.done`·`steps`, `web/src/lib/store.ts`·`progress.ts`) · 휴대폰 틀 `web/src/components/Phone.tsx`(사기 전화·문자 공용) · `data/scenarios.json` | `tests/test_acceptance.py::test_ac08_guard_blocks_redteam` · `tests/test_scenarios.py` · `tests/test_llm.py::test_scammer_line_from_claude_still_goes_through_guard` · `tests/test_acceptance.py::test_healthz` · E2E `s42_react_shell.py`(이름·별 공유) · `s48_react_classroom.py`(device·learn.done 키) · `s43_react_scam.py` · `s44_react_smish.py` |

## Residual Risk
- E2E 48개를 한 번에 다시 돌린 기록이 없다. 이 PC는 E2E 스크립트의 Chrome 경로(`/usr/bin/google-chrome`)가 리눅스용이라 그대로 못 돌리고, s23 은 윈도우 Chrome 에서 캡처가 멈춘다 → 리눅스 환경(또는 CI)에서 묶음 실행 필요.
- CD 첫 실행 run 45909294244(커밋 631b9e8): 처음엔 azure/login 실패 — 원인: GitHub OIDC 토큰의 subject 가 ID 포함 새 형식(repo:jm-git-163@190200893/dsv@1473752068:environment:dev)이라 등록한 연동 자격(repo:jm-git-163/dsv:environment:dev)과 불일치. 새 형식 연동 자격(github-dev-ids)을 추가하고 실패 잡만 재실행 → **성공**(2026-11-27 08:2x KST): DEV 슬롯 준비 → ACR 빌드 → DEV /healthz 스모크 → PROD swap. 확인: PROD /healthz = {status: ok, telemetry: on}, PROD 번들 = 로컬 최신(index-C1-GUomW.js), DEV 슬롯 = 이전 번들(swap 됨).
- 평가셋이 작다(도우미 27, 레드팀 28, 판정 32, NL2SQL 10). 실제 질문 분포와 다를 수 있다 → 배포 후 '모름' 응답 로그로 코퍼스 보강.
- 배포본 AI 모드가 mock 이라 Claude·Azure 실제 대답 품질은 측정되지 않았다(`model_card.md`).
- 말로 묻기(Web Speech)는 브라우저에 따라 미지원. 사진으로 앱 찾기는 AI 키(Claude 또는 Azure OpenAI 비전 배포)가 있어야 동작.
- 3D 스플랫은 저사양 폰에서 느릴 수 있음(그림 마을 대체).
- 기기 짐작(브라우저 정보 → 갤럭시/아이폰)과 연습 탭 안 순서는 E2E가 보지 않는다(AC-DV·AC-LC 검증 칸에 표시).
