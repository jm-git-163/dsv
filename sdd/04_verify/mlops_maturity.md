# MLOps 성숙도 자가진단 (과제2 단계1 · 2주 1차시 p.7 Level 0·1·2)

이 앱은 모델을 학습하지 않는다(ADR-005: 파인튜닝 대신 RAG). 그래서 '학습 파이프라인' 질문은 **평가·데이터·배포 파이프라인**으로 바꿔 진단했다. 판정마다 근거 경로를 붙였다.

| 수준 | 진단 질문(2주 1차시 p.7) | 우리 답 | 근거 |
|---|---|---|---|
| Level 0 수동 | 학습·평가를 사람이 손으로 돌리는가? | **아니오** — 평가는 스크립트 한 줄, CI 가 돌린다 | `evals/run_eval.py --gate` · `.github/workflows/ci.yml` |
| Level 1 파이프라인 | 데이터가 바뀌면 파이프라인이 다시 도는가? | **예(부분)** — 데이터·평가셋이 바뀐 커밋을 푸시하면 data gate·eval gate 가 다시 돈다. 복지 수집은 하루마다 브론즈→실버→골드를 다시 만든다(키가 있을 때) | `tools/data_gate.py` · `app/collect_welfare.py` `start_scheduler` |
| Level 2 CI/CD | PR(푸시)마다 테스트·평가 게이트가 도는가? | **예** — main 푸시마다 proof → data gate → eval gate → OIDC → DEV 슬롯 → 스모크 → PROD swap. 하나라도 실패하면 배포 안 됨 | `ci.yml` · `deploy/release.sh` · 2026-11-27 run 성공(커밋 1816de3) |
| 공통 | 어떤 데이터로 만든 결과인지 추적되는가? | **부분** — 데이터 출처·계보 문서와 골드의 `raw_sha256` 는 있지만, 평가 결과에 data_version·run_id 를 붙이지 않는다 | `sdd/01_planning/04_data/origin_lineage.md` · `data/gold/manifest.json` |

**판정: Level 2 의 입구(1.5~2).** PR 단위가 아니라 main 푸시 단위이고, 승격에 사람 승인 환경이 없다.

**다음 한 단계(비례적으로 하나만):** 평가 결과(`evals/results.json`)에 `git_commit`·데이터 해시를 같이 적어 '어떤 데이터·코드로 나온 숫자인지'를 남긴다. PR 리뷰 게이트(AI-Review)는 그다음.
