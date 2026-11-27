# 런북 — DSV App Service

## Delivery State
| 슬롯 | 주소 | 이미지 | 상태(2026-11-27 08:04 KST 확인) |
|---|---|---|---|
| production | https://app-dsv20733.azurewebsites.net/new/ | `dsv20733acr.azurecr.io/dsv:<커밋 SHA>`(2026-11-27 부터 CD 자동 swap — 최근 1816de3) | `/healthz` 200, `llm_mode: mock`, scenarios 10 |
| dev | https://app-dsv20733-dev.azurewebsites.net | swap 뒤 바로 전 PROD 이미지(swap 은 두 슬롯을 맞바꿈 — 되돌리기 = 다시 swap) | `/healthz` 200 |
- 리소스: `rg-dsv20733` / `app-dsv20733` / `dsv20733acr`(koreacentral, Linux S1). 태그 team·week·owner(값은 포털 확인 필요). 관리 ID + AcrPull.
- 배포: 2026-11-26 첫 수동 배포, 2026-11-27 부터 main 푸시마다 CD 자동 배포(시각·커밋은 GitHub Actions 실행 기록). 자세한 이력·감사 추적은 `../02_delivery_status/README.md`.
- 상태 확인: `/healthz`(status·llm_mode·scenarios, 커밋 41e2e1d 이후 이미지는 telemetry 상태도).

## Deployment
- 최초: `bash deploy/azure_deploy.sh`(Cloud Shell, 사람이 실행) — 2026-11-26 v1.
- 갱신(수동): `RG=rg-dsv20733 APP=app-dsv20733 ACR=dsv20733acr bash deploy/prepare_dev_slot.sh` → `RG=… APP=… ACR=… TAG=v2 bash deploy/release.sh` — 2026-11-26 v2.
- 갱신(자동, 커밋 631b9e8 부터): main 푸시 → CI proof → OIDC 로그인(Entra 앱 `gh-dsv-deploy`, `rg-dsv20733` 한정 Contributor) → `prepare_dev_slot.sh` → `release.sh`(태그 = 커밋 SHA). 첫 실행 run 45909294244 은 `azure/login` 실패(OIDC subject 가 ID 포함 새 형식) → 새 형식 연동 자격 `github-dev-ids` 추가 후 재실행 성공. 그 뒤 푸시마다 성공. 정책: `sdd/99_toolchain/02_policies/main-push-before-dev-deploy.md`.
- 상태 확인 두 가지: `/healthz`(살아 있음 — App Service 상태 검사·스모크) · `/readyz`(검색 색인까지 올라와 질문을 받을 수 있음, 전에는 503).

## Rollback
- 트리거(수치): ① PROD `/healthz` 실패 — `release.sh` 가 swap 직후 자동으로 swap back ② 5xx 오류율 > 1% 가 5분 지속(4주 2차시 p.15·16 기준, App Service 기본 지표로 사람이 판단) ③ 위기 카드(109·119·1577-1389) 미표시 신고.
- 명령: `az webapp deployment slot swap -g rg-dsv20733 -n app-dsv20733 --slot dev --target-slot production`
- 실행 기록: **아직 없음**(의도적 되돌리기 1회는 다음 할 일, 결과는 `../02_delivery_status/README.md` 와 `portfolio/captures/` 에).

## Monitoring
| 지표 | 기준(AC·NFR과 같은 수치) | 보는 곳 | 지금 |
|---|---|---|---|
| 살아 있음 | `/healthz` 200 | App Service 상태 검사(healthCheckPath) | 있음 |
| 5xx 오류율 | ≤ 1%(5분) — 넘으면 Rollback ② | App Service 기본 지표 | 경보 규칙 없음 |
| 다음 대사 지연 | p95 ≤ 3초(AC-03) | 앱 계측(App Insights 요청 지연) | 계측 켜짐(PROD /healthz telemetry:on, 2026-11-27) · 경보 규칙은 아직 없음 |
| 첫 SSE 이벤트 | p95 ≤ 2초(`08_nonfunctional`) | 앱 계측 | 위와 같음 |
| AI 호출 | 하루 ≤ 300회, 차단기 open 여부 | `/api/llm/status` | 있음(mode mock) |
| 음성 생성 | 하루 ≤ 400문장 | `/api/tts/status` | 있음 |
- 운영자 /admin: "어떤 수법에 가장 많이 속았나", "장면별 평균 걸린 시간"(AC-02).
- DB가 읽기 전용 마운트면 /tmp로 자동 전환(재시작 시 기록 초기화) — 이 경우 경보로 간주하고 저장소 설정 확인.
