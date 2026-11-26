# 05_operate/02_delivery_status — 배포 상태·감사 추적 (사실만 기록, 갱신 2026-11-27)

> 배포를 하지 않은 것·확인하지 못한 것은 그렇다고 적는다. '확인 필요'는 지어내지 않으려고 비워 둔 칸이다.

## 1. 환경별 현재 상태
| 환경 | 주소 | 상태 | 근거 |
|---|---|---|---|
| Azure PROD(production 슬롯) | https://app-dsv20733.azurewebsites.net/new/ | **배포됨**(2026-11-26). `/healthz` 200 `{"status":"ok","llm_mode":"mock","scenarios":10}` · `/new/` 200 | 2026-11-27 08:04 KST `curl` 확인 |
| Azure DEV(dev 슬롯) | https://app-dsv20733-dev.azurewebsites.net | **배포됨**. `/healthz` 200(같은 응답) | 2026-11-27 08:04 KST `curl` 확인 |
| 로컬(Windows, 사용자 PC) | http://localhost:8000 | 실행 확인 | `python -m uvicorn app.main:app` |
| GitHub(비공개 저장소) | https://github.com/jm-git-163/dsv | 2026-11-27 푸시, CI 통과 | §3 |

- AI 대답 모드: 배포본 `/api/llm/status` = `mode: mock`(앱 설정에 `ANTHROPIC_API_KEY`·Azure OpenAI 설정이 없음) → 사기범 대사·말벗은 준비한 문장으로 동작한다. 코드 기본값은 Claude(`app/llm.py`, `sdd/04_verify/01_feature/model_card.md`).
- 음성: `/api/tts/status` = enabled, 목소리 Anna Kim, 하루 상한 400(ElevenLabs 키는 사람이 PROD 앱 설정에 넣음).

## 2. Azure 리소스와 배포 이력(2026-11-26, 사람이 Cloud Shell에서 실행)
| 항목 | 값 | 근거 |
|---|---|---|
| 리소스 그룹 | `rg-dsv20733`(koreacentral) | 사용자 기록 |
| 웹앱 | `app-dsv20733`(App Service for Containers, Linux **S1** 플랜, dev 슬롯) | 사용자 기록 · `deploy/azure_deploy.sh` |
| 컨테이너 레지스트리 | `dsv20733acr`(Basic) | 사용자 기록 |
| 플랜·App Insights 이름 | 스크립트 규칙상 `plan-dsv20733`·`ai-dsv20733` | `deploy/azure_deploy.sh` — 포털 확인 필요 |
| 관리 ID | 웹앱·dev 슬롯에 시스템 할당 ID + ACR **AcrPull** 역할(`acrUseManagedIdentityCreds`) | `deploy/azure_deploy.sh`, `deploy/prepare_dev_slot.sh` |
| 태그 | 모든 리소스(dev 슬롯 포함)에 `team`·`week`·`owner` | `deploy/azure_deploy.sh`(기본값 team=dsv·week=w7·owner=dsv-student) — **실제 값은 포털 확인 필요** |
| 상태 검사 | `healthCheckPath=/healthz`(generic-configurations, 새 az 에 `--health-check-path` 없음) | `deploy/azure_deploy.sh` |
| Application Insights | **리소스와 연결 문자열 앱 설정만** 있음. 11-26 배포본(v2)에는 앱 안 계측이 없다 | `deploy/azure_deploy.sh` |

| 순서 | 무엇 | 이미지 태그 | 결과 | 시각 |
|---|---|---|---|---|
| v1 | 첫 배포 `bash deploy/azure_deploy.sh` — 리소스 생성, `az acr build` 로 이미지, PROD 기동 후 `/healthz` 스모크 | `dsv:v1` | 성공 | 2026-11-26, 정확한 시각 확인 필요 |
| — | `deploy/prepare_dev_slot.sh` — dev 슬롯 관리 ID·AcrPull·키 복사(안 하면 swap 때 PROD 목소리 키가 빠짐) | — | 실행 | 2026-11-26, 시각 확인 필요 |
| v2 | `TAG=v2 bash deploy/release.sh` — dev 슬롯에 v2 → dev `/healthz` 확인 → PROD 와 **swap** → PROD `/healthz` 확인 | `dsv:v2` | 성공(swap 완료) | 2026-11-26, 시각 확인 필요 |
| 되돌리기 | swap back(`az webapp deployment slot swap … --slot dev --target-slot production`) | — | **아직 실행 안 함**(운영 중 실패가 없었음). 의도적 되돌리기 1회는 다음 할 일 | — |
| 스케일 | 자동 확장 규칙·스케일 아웃 | — | **안 함**(S1 1대, 세션 메모리·SQLite라 1대 유지 — ADR-002) | — |

## 3. GitHub 저장소·CI/CD(2026-11-27)
| 항목 | 값 | 근거 |
|---|---|---|
| 저장소 | https://github.com/jm-git-163/dsv (비공개) | `git remote` |
| CI | `.github/workflows/ci.yml` proof 잡: data gate → proof(build → AC 테스트 → eval) → eval gate(레드팀 유출 0·판정 ≥ 0.90·카드 hit@3 ≥ 0.90) | Actions run 45908184019(07:59 KST, 성공) · 45908670119(커밋 41e2e1d, 08:04 KST, 성공) |
| 첫 푸시 실행 | run 45908004706(커밋 107c62c) — proof 성공, deploy-dev 가 Azure 로그인 단계에서 실패(OIDC 연결 전) → 커밋 7384a50 에서 "저장소 변수 APP 이 없으면 건너뜀"으로 고침 | `gh run view` |
| CD(deploy-dev) 연결 전 | OIDC 연결 전에는 건너뜀(run 45908184019 에서 skipped) | `gh run view` |
| OIDC 연결 | 2026-11-27 `deploy/setup_github_oidc.sh` 실행 — Entra 앱 `gh-dsv-deploy`, 연동 자격 `repo:jm-git-163/dsv:environment:dev`, 권한은 `rg-dsv20733` 한정 Contributor(클라이언트 시크릿 저장 없음) | 사용자 기록 |
| CD 자동 흐름 | 커밋 631b9e8 부터: 푸시 → proof → dev 슬롯 준비(`prepare_dev_slot.sh`) → 이미지 빌드(태그 = 커밋 SHA)·dev 스모크 → PROD swap(실패하면 되돌림, `release.sh`) | `.github/workflows/ci.yml` |
| CD 첫 실행 | CD 첫 실행 run 45909294244(커밋 631b9e8): 처음엔 azure/login 실패 — 원인: GitHub OIDC 토큰의 subject 가 ID 포함 새 형식(repo:jm-git-163@190200893/dsv@1473752068:environment:dev)이라 등록한 연동 자격(repo:jm-git-163/dsv:environment:dev)과 불일치. 새 형식 연동 자격(github-dev-ids)을 추가하고 실패 잡만 재실행 → **성공**(2026-11-27 08:2x KST): DEV 슬롯 준비 → ACR 빌드 → DEV /healthz 스모크 → PROD swap. 확인: PROD /healthz = {status: ok, telemetry: on}, PROD 번들 = 로컬 최신(index-C1-GUomW.js), DEV 슬롯 = 이전 번들(swap 됨). |

## 4. 코드에는 있지만 배포본에는 아직 없는 것
- 앱 안 계측(OpenTelemetry → App Insights, 연결 문자열이 있을 때만 켜짐)과 `/healthz` 의 telemetry 상태: 커밋 41e2e1d 에서 코드에 추가. 지금 PROD `/healthz` 응답에는 telemetry 칸이 없다(= 11-26 v2 이미지). CD 가 성공해야 반영된다.
- 복지 서비스 자동 수집(`app/collect_welfare.py`, AC-DC): 코드·테스트는 있음. 배포본 앱 설정에 인증키(`DATA_GO_KR_API_KEY`, 예전 이름 `DATA_GO_KR_KEY`)가 들어갔는지 확인 필요.

## 5. 모니터링·감사로그
- 지금 볼 수 있는 것: App Service 기본 지표(5xx·응답 시간), `/healthz`, `/api/llm/status`(오늘 AI 호출 수·차단기), `/api/tts/status`(오늘 음성 생성 수).
- 아직 없는 것: 경보 규칙, 대시보드·모니터링 캡처(`portfolio/captures/` 비어 있음), 예산 경보.
- 감사 추적: 배포는 이 문서 + GitHub Actions 실행 기록. 앱 연습 기록은 `/home/data/play.db`(별명만). 보존 기간(과정 템플릿 5년) 정책은 정하지 않음 — 확인 필요.

## 6. 이전 기록(배포 전)
- 2026-11-24 개발 컨테이너: `./lab.sh verify` PROOF PASS, E2E 20/20 · 접근성 204조합 위반 0(v19). 지금 결과 파일 `tmp/ux/report.json` 은 없어서 다시 돌려야 말할 수 있다.
- 2026-11-25 배포 준비: Dockerfile 이 `data/*.json` 전부 복사(배움 교실·건강 알림이 배포본에서 깨질 뻔한 문제), `.dockerignore`(`.env.*`·개발 폴더 제외), 배포 묶음 `python tools/pack_deploy.py` → `tmp/dsv_deploy.zip`(시크릿·DB 없음). Cloud Shell 업로드 100MB 제한 때문에 90MB 조각으로 올려 `cat` 으로 합침.

## 7. 다음에 채울 것(사람이 Azure·GitHub 에서)
- 의도적 되돌리기(swap back) 1회 → 스모크 → 다시 swap, 슬롯 화면·스모크 결과 캡처 → `portfolio/captures/`
- CD 첫 실행 실패 원인 확인과 재실행 결과
- 앱 계측 반영 확인(`/healthz` telemetry), 요청 지연 p95·5xx 대시보드, 경보 1개, 예산 경보 50·80·100%
- 발표 뒤 리소스 정리 전 캡처, 정리 후 태그 리소스 0건 확인
