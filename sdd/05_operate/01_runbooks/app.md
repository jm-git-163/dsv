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

## 운영 신호 → 정해진 조치 (대조표 #184)
학습한 모델이 없으므로 '재학습' 자리는 **코퍼스(안내 카드·복지 골드) 갱신 또는 규칙 수정**이다. 롤백은 배포가 원인일 때만.

| 신호 | 어디서 재나 | 기준 | 조치(롤백 vs 갱신) |
|---|---|---|---|
| 데이터 품질 | `tools/data_gate.py`(CI) · 복지 수집 `status`(`/api/welfare/latest`) | 계약 위반 0 · 유효 항목 > 0 | 위반 → 배포 막힘(CI). 수집 0건 → 예전 골드 유지, 원인(키·포털 오류) 확인 |
| 데이터 드리프트(자료 낡음) | `review_by`(2027-02-28) · 골드 `fetched_at` · 숫자 충돌 기록 `<data>/logs/conflicts.jsonl` | 만료 전 · 충돌 0 | 만료·충돌 → **코퍼스 갱신**(공식 출처 다시 확인), 화면에는 양쪽 값과 '예전 기준' 경고가 이미 뜸 |
| 예측(판정) 드리프트 | `python -m evals.run_eval --gate`(판정 정확도·사기 경고 오탐) | 판정 ≥ 90% · 오탐 ≤ 5% | 떨어지면 → 배포 막힘. 규칙 수정은 튜닝 세트로만(보류 세트 보고 고치지 않음) |
| LLM 품질 | 말벗·사기범 대사: guard 위반 수(`/api/scam/turn` guard 이벤트) · 대체 문장 비율(`llm:"fallback"`) | guard 위반은 화면에 0(차단) · 대체 비율 급증 없음 | 급증 → 회로 차단기 상태(`/api/llm/status`) 확인, 프롬프트 수정은 eval 통과 후 |
| 비용 | `/api/llm/status`·`/api/tts/status` 오늘 횟수 · Azure 비용 | AI ≤ 300/일 · 음성 ≤ 400/일 | 상한 도달 → 자동으로 준비한 문장. 예산 경보(사람 설정, 아직 없음) |
| 성능 | App Insights 요청 지연 · `/healthz`·`/readyz` | p95 첫 이벤트 ≤ 2초 · 5xx ≤ 1%(5분) | 배포 직후 악화 → **롤백**(swap back). 아니면 원인 조사 |
| 안전성 | 위기 카드 표시(109·119·1577-1389) 신고 · eval gate 유출 0 | 놓침 0 · 유출 0 | 놓침 신고 → **롤백** 후 위기 라우팅 테스트 추가 |
