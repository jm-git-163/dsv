# 05_operate/02_delivery_status — 배포 상태 (2026-11-24 기준, 사실만 기록)

| 환경 | 상태 | 근거 |
|---|---|---|
| 로컬(Windows, 사용자 PC) | 실행 확인 | `python -m uvicorn app.main:app` — 사용자 직접 실행 |
| 개발 컨테이너 | `./lab.sh verify` PROOF PASS, E2E 20/20 · 접근성 204조합 위반 0 (v19) | `tmp/proof-results.json`, `tmp/e2e-results.json` |
| Azure DEV | **아직 배포 안 함** | `deploy/azure_deploy.sh` 준비됨. 리소스 생성·배포는 사람이 승인해서 실행(CLAUDE.md 규칙) |
| Azure PROD | **아직 배포 안 함** | 스모크 실패 시 롤백 절차는 `01_runbooks/app.md` |

## 2026-11-25 배포 준비
- Dockerfile: `data/*.json`(lessons·health·public_info·scenarios) 이 이미지에 빠져 있던 것 고침 → 배움 교실·건강 알림이 배포본에서 깨지던 문제.
- `.dockerignore`: `.env.*`·개발 폴더(web·tmp·design·sdd 등) 제외.
- 배포 묶음: `python tools/pack_deploy.py` → `tmp/dsv_deploy.zip`(시크릿·DB 없음). 빈 폴더에 풀어 서버를 켜고 주요 주소 11개 200 확인(로컬 Docker Desktop 은 시작 오류로 미사용 — 이미지는 Azure `az acr build` 가 클라우드에서 만든다).
- 실행은 사람이: Azure Cloud Shell 에서 `unzip -q dsv_deploy.zip -d dsv && cd dsv && bash deploy/azure_deploy.sh`.

## 배포 후 채울 것 (발표 전)
- 배포 URL, 배포 시각, 이미지 태그
- 스케일 아웃 1회·롤백 1회 기록과 캡처 → `portfolio/captures/`
- 모니터링(App Insights) 화면 캡처, 감사로그 위치(보존 5년)

> 배포 전에 '배포됨'이라고 쓰지 않는다. 심사 당일 URL이 없으면 로컬 시연 + 데모 영상으로 대체하고 이 표를 그대로 보여 준다.
