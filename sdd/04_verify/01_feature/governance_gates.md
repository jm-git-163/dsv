# 6개 거버넌스 게이트 점검 (5주 5-4 S6)

> 규칙(과정 원문): 각 게이트는 체크(`[x]`) + **실제로 존재하는 증거 경로**(백틱). 경로가 없거나 실행 증거가 없으면 통과가 아니다. 점검일 2026-11-27.

- [x] Spec — `sdd/01_planning/01_feature/dsv_feature_spec.md`(EARS AC 100개, 5패턴 모두 — Optional 2개 포함) · `sdd/01_planning/10_test/README.md`(AC ↔ 테스트 추적표) · `tmp/proof-results.json`
- [ ] AI-Review — 부분: `sdd/02_plan/01_feature/dsv_todos.md`(작업 분할) · `.github/workflows/ci.yml`(review 잡: `claude -p --output-format json --json-schema`) · `review/review.schema.json`. **빠진 것**: PR 리뷰 실행 기록 0건(PR 없이 main 푸시만 함), review 잡이 `|| true`라 실패해도 막지 않음.
- [x] Security — `sdd/01_planning/09_security/gates.md`(강제 장치 지도) · `sdd/01_planning/09_security/control_mapping.md`(통제 매핑) · `app/guard.py` · `app/pii.py` · `.claude/hooks/guard_destructive.py` · `.claude/hooks/pre_commit_secret_scan.py`
- [x] Compliance — `sdd/04_verify/01_feature/ai_impact_assessment.md`(8항목, 고영향 아님 판단·재검토 조건) · `sdd/04_verify/01_feature/model_card.md` · `sdd/01_planning/04_data/origin_lineage.md`
- [ ] Observability — 부분: `sdd/05_operate/01_runbooks/app.md`(4블록, 되돌리기 기준 '5xx >1% 5분') · `sdd/05_operate/02_delivery_status/README.md`(배포 사실·상태 확인) · `/healthz`·`/api/llm/status`. 앱 안 계측은 켜짐(`app/main.py` `_telemetry` · PROD `/healthz` telemetry:on, 2026-11-27). **빠진 것**: 경보 규칙(5xx > 1%)·오토스케일 규칙(사람이 포털에서), 대시보드 캡처(`portfolio/captures/`).
- [x] Agent Access — `.claude/agents/ai-dev.md` · `.claude/agents/backend-dev.md` · `.claude/agents/db-dev.md` · `.claude/agents/test-dev.md`(모두 `permissionMode: default`, tools 화이트리스트) · `.claude/settings.json`(deny 목록, `disableBypassPermissionsMode`) · 앱 서브에이전트는 각 ≤ 3 툴(`app/helper.py` 머리말)

## 과정 6게이트 밖 추가 점검(이전 이름 Data·Eval)
| 점검 | 증거 경로 | 상태 |
|---|---|---|
| Data — 출처·계보·데이터 계약 | `sdd/01_planning/04_data/origin_lineage.md` · `tools/data_gate.py`(위반 시 exit 1) · `data/gold/manifest.json` | 통과(proof data_gate 단계) |
| Eval — Before/After 지표·게이트 | `evals/results.md` · `evals/run_eval.py --gate`(유출 0·판정 ≥ 0.90·카드 hit@3 ≥ 0.90) | 통과(2026-11-27 GitHub CI) |

## 요약
- 통과 4 / 부분 2(AI-Review·Observability). 부분 게이트를 채우려면 사람이 해야 할 일이 있다: PR 기반 작업 흐름으로 리뷰 기록 남기기, Azure에서 앱 계측·경보 설정과 캡처(대조표 TOP 10의 6·7번).
