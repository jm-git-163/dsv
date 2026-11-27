# 정책: main 푸시 → CI 게이트 → DEV 슬롯 → PROD

## 규칙 (지금 실제로 도는 것 — `.github/workflows/ci.yml`, `deploy/release.sh`)
1. main 에 푸시하면 CI `proof` 잡이 데이터 게이트 → 단위 테스트 → eval gate(유출 0 · 판정 ≥ 90% · 카드 hit@3 ≥ 90% · 과잉 차단 ≤ 5% · AI 비서 사기 오탐 ≤ 5%)를 돈다. 하나라도 실패하면 배포 잡은 실행되지 않는다(`needs: proof`).
2. `deploy-dev` 잡은 OIDC 로 Azure 에 로그인(저장소에 비밀번호·키 없음, Entra 앱 `gh-dsv-deploy`, `rg-dsv20733` 한정 Contributor) → `prepare_dev_slot.sh` → `release.sh`(이미지 태그 = 커밋 SHA).
3. `release.sh` 는 새 이미지를 DEV 슬롯에 올리고 DEV `/healthz` 스모크가 통과해야 PROD 와 swap 한다. swap 뒤 PROD `/healthz` 가 실패하면 **자동으로 swap back** 한다.
4. PROD 승격에 사람 승인 단계는 **없다**. GitHub environment `dev` 에 보호 규칙(필수 검토자)이 0개다(2026-11-27 확인). 1인 과정 프로젝트라 자동 게이트(위 1·3)로 대신한다.

## 예외
- 문서만 바꾼 푸시도 같은 흐름을 탄다(배포는 같은 이미지로 다시 swap — 해는 없음).
- Azure 리소스를 정리한 뒤(`sdd/05_operate/03_teardown.md`)에는 저장소 변수 `APP` 을 지워 `deploy-dev` 를 건너뛴다(`if: vars.APP != ''`). 테스트·게이트는 계속 돈다.

## 위반 탐지
- CI 실행 기록: GitHub Actions 에서 `proof` 실패 뒤 `deploy-dev` 가 돌았다면 위반 — `needs: proof` 로 구조상 막혀 있음.
- PROD `/healthz` 응답의 상태·`telemetry`, Azure 슬롯 배포 기록(배포 센터)으로 마지막 swap 커밋을 확인.
- 사람 승인을 넣으려면: GitHub → Settings → Environments → `dev` → Required reviewers 추가(그러면 swap 전에 승인 대기).

## 관련 파일
`.github/workflows/ci.yml` · `deploy/release.sh` · `deploy/prepare_dev_slot.sh` · `deploy/setup_github_oidc.sh` · `sdd/05_operate/01_runbooks/app.md`
