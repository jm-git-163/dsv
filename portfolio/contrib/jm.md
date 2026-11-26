# 개인 기여 기술서 — jm (1인 프로젝트)

> 가이드 §07 형식: 담당 작업(T번호·feature 코드) · PR/커밋 목록 · 증빙 · 결정 기여 · 회고(KPT 3줄). 기준일 2026-11-27. 사실만 적고, 확인 못 한 것은 그렇다고 적었다.

## 1. 담당 작업
- 1인 프로젝트라 모든 작업(T1~T28, `DSV-F001`~`DSV-F028`)을 맡았다 — 목록과 상태는 [`sdd/02_plan/01_feature/dsv_todos.md`](../../sdd/02_plan/01_feature/dsv_todos.md).
- 역할: PM·아키텍트·데이터·AI·백엔드·테스트·화면을 한 사람이 맡고, 역할마다 권한이 좁은 role agent 4종(`ai-dev`·`backend-dev`·`db-dev`·`test-dev`, `permissionMode: default`)을 짝지었다([`PROJECT_CHARTER.md`](../../PROJECT_CHARTER.md) 역할 절).
- 코드는 Claude Code(에이전트)와 함께 썼다 — 커밋마다 `Co-Authored-By: Claude` 줄이 있다. 클라우드 리소스 생성·배포·OIDC 연결·키 입력은 사람이 직접 했다(CLAUDE.md 규칙).

| 묶음 | T번호 · feature 코드 | 상태 |
|---|---|---|
| 멀티에이전트 도우미·RAG | T1·T2·T6 · DSV-F001·F002·F006 | done |
| 사기 예방 연습(에이전트·훅·시나리오) | T3·T11·T14 · DSV-F003·F011·F014 | done |
| 생활 연습·배움 교실·놀이 | T7~T9·T12·T13·T15·T16·T18·T19·T21~T25 | done |
| 내레이션 재렌더 | T17 · DSV-F017 | planned(키·크레딧 필요) |
| React 점진 전환 | T20 · DSV-F020 | active(`/` 교체는 사람 확인 대기) |
| 하네스·CI·거버넌스 문서 | T5 · DSV-F005 | active(AI-Review·Observability 게이트 부분) |
| 복지 서비스 자동 수집 | T26 · DSV-F026 | active |
| Azure 배포·GitHub CI/CD | T27·T28 · DSV-F027·F028 | active(배포·CI done, 되돌리기 1회·CD 성공 1회 남음) |

## 2. PR·커밋 목록
- PR: **없음** — main 에 바로 푸시했다(1인 작업). 그래서 PR 리뷰 기록도 없다(거버넌스 AI-Review 게이트가 '부분'인 이유).
- 커밋(`git log`, https://github.com/jm-git-163/dsv):

| 해시 | 시각(KST) | 내용 |
|---|---|---|
| 107c62c | 2026-11-27 07:55 | 꿈결 안심 마을 v30 — 첫 커밋(그 전 작업 v1~v30 은 git 없이 진행 — 이력은 `CLAUDE.md` 인수인계·`sdd/02_plan`) |
| 7384a50 | 2026-11-27 07:59 | CI: Azure 연결 전에는 배포 단계 건너뜀 + OIDC 연결 스크립트 |
| d200d03 | 2026-11-27 07:59 | 줄바꿈 고정: 셸 스크립트·Dockerfile·워크플로는 LF |
| 41e2e1d | 2026-11-27 08:04 | 서브에이전트 진짜 동시 실행 · 앱 계측(App Insights) · 복지 서비스 자동 수집 |
| 631b9e8 | 2026-11-27 08:10 | CD: 푸시 → CI 통과 → DEV 슬롯 준비 → 이미지 빌드·스모크 → PROD swap |

## 3. 증빙
- proof: `tmp/proof-results.json` — 2026-11-27 로컬 `PROOF PASS`(build·data_gate·tests·eval), 단위 테스트 72개 PASSED. 이 PC에서 `./lab.sh verify` 를 그대로 돌리면 tests 단계가 FAIL(기본 파이썬에 pytest 없음, 한글 출력 cp949 문제) — 자세히는 [`sdd/04_verify/dsv_verify.md`](../../sdd/04_verify/dsv_verify.md).
- 수용 기준: 96개, AC ↔ 테스트 추적표 [`sdd/01_planning/10_test/README.md`](../../sdd/01_planning/10_test/README.md)(자동 89 · 수동 7).
- CI: https://github.com/jm-git-163/dsv/actions — run 45908184019·45908670119 proof 잡 성공. CD 첫 실행 run 45909294244 은 Azure 로그인 단계 실패(원인 확인 필요).
- 배포: https://app-dsv20733.azurewebsites.net/new/ (2026-11-26, v1 → v2 슬롯 swap) — [`sdd/05_operate/02_delivery_status/README.md`](../../sdd/05_operate/02_delivery_status/README.md).
- 평가: [`evals/results.md`](../../evals/results.md)(레드팀 유출 28 → 0, 판정 56 → 94%, 도우미 Recall@3 87 → 100%).
- E2E: `proof/e2e/s*.py` 48개, 재실행 기록 `tmp/e2e/rerun_*.txt`. 캡처 폴더 `portfolio/captures/` 는 아직 비어 있다.

## 4. 결정 기여(ADR — 모두 본인 결정, 기각 대안 포함)
| ADR | 결정 | 기각한 대안 |
|---|---|---|
| [001](../../sdd/01_planning/03_architecture/ADR-001-fixed-flow-vs-agent.md) | 생활 연습은 고정 흐름, 사기 통화만 에이전트 | 전부 에이전트 / 사기 통화도 완전 대본 |
| [002](../../sdd/01_planning/03_architecture/ADR-002-app-service.md) | App Service(S1) + 슬롯 | AKS · Container Apps · VM |
| [003](../../sdd/01_planning/03_architecture/ADR-003-guard-hook.md) | 사기범 대사는 코드 훅으로 강제 | 프롬프트 지시만 · LLM 심사 · 대본만 |
| [004](../../sdd/01_planning/03_architecture/ADR-004-topology.md) | 허브앤스포크 coordinator | 순차 파이프라인 · P2P · 단일 에이전트 |
| [005](../../sdd/01_planning/03_architecture/ADR-005-rag-not-finetune.md) | 파인튜닝 대신 RAG | SFT/LoRA · FT+RAG |
| [006](../../sdd/01_planning/03_architecture/ADR-006-generated-assets.md) | 생성 에셋 권리 등급별 사용 | Marble 전면 사용 · 생성 에셋 미사용 · 무료 요금제 |
| [007](../../sdd/01_planning/03_architecture/ADR-007-react-frontend.md) | React 점진 전환 | 한 번에 교체 · app.js 유지 · 서버 렌더링 프레임워크 |
- v30(2026-11-26) 방향 전환: 사기 연습은 '약간만', 생활 연습 중심(AC-LC) — 같은 사기 이야기 반복이 나쁜 습관을 남길 수 있다는 본인 판단.

## 5. 회고(KPT)
- **Keep**: 위험한 출력(사기범 대사·SQL·위기 신호)은 프롬프트가 아니라 코드(훅·검증기·결정적 라우터)로 막고 테스트로 묶었다 — 레드팀 유출 0/28.
- **Problem**: git·PR 없이 v30까지 만들어서 커밋 이력·PR 리뷰·CI 기록이 마지막 날에야 생겼고, 문서(model card·배포 상태)가 코드보다 늦게 따라왔다.
- **Try**: 처음부터 저장소·PR·CI를 켜고, 배포·되돌리기는 하자마자 시각·태그·캡처를 `05_operate` 에 바로 적는다.
