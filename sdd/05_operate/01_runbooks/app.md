# 런북 — DSV App Service
## Delivery State
이미지 `dsv:<tag>` ACR, DEV 슬롯 → PROD swap. 상태 확인 `/healthz`(llm_mode, scenarios).
## Deployment
`bash deploy/azure_deploy.sh`(최초) · `RG=… APP=… ACR=… TAG=… bash deploy/release.sh`(갱신)
## Rollback (트리거: PROD /healthz 실패(release.sh 자동), 5xx 오류율 > 1%가 5분 지속(w4-2 p.15·16 기준, App Service 기본 지표(5xx·응답 시간)로 사람이 판단), 위기 카드 미표시 신고)
`az webapp deployment slot swap -g $RG -n $APP --slot dev --target-slot production` — release.sh가 PROD 스모크 실패 시 자동 실행.
## Monitoring
App Service 기본 지표(5xx·응답 시간 — App Insights는 리소스만 있고 앱 안 계측은 다음 단계): 요청 실패율(5xx), 평균 응답 시간 — p95·`/api/helper/ask` 경로별 지연은 앱 계측을 붙인 뒤 볼 수 있음. 운영자 /admin: "어떤 수법에 가장 많이 속았나", "장면별 평균 걸린 시간".
DB가 읽기 전용 마운트면 /tmp로 자동 전환(재시작 시 기록 초기화) — 이 경우 경보로 간주하고 저장소 설정 확인.
