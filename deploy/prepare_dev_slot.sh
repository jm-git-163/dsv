#!/usr/bin/env bash
# DEV 슬롯을 운영(PROD)과 같은 조건으로 맞춘다 — release.sh(슬롯 swap) 전에 한 번.
# 왜: 슬롯은 만들 때 ① 관리 ID(이미지 받기 권한)가 없고 ② 나중에 PROD 에 넣은 앱 설정(ElevenLabs 키 등)을 모른다.
#     그대로 swap 하면 PROD 가 이미지를 못 받거나, 키 없는 설정이 PROD 로 넘어와 목소리가 기계음으로 바뀐다(2026-11-26 발견).
# 사용법: RG=rg-xxx APP=app-xxx ACR=xxxacr bash deploy/prepare_dev_slot.sh
set -euo pipefail
: "${RG:?}" "${APP:?}" "${ACR:?}"
PID=$(az webapp identity assign -g "$RG" -n "$APP" --slot dev --query principalId -o tsv)
az role assignment create --assignee-object-id "$PID" --assignee-principal-type ServicePrincipal --role AcrPull \
   --scope "$(az acr show -n "$ACR" --query id -o tsv)" -o none 2>/dev/null || echo "(AcrPull 권한은 이미 있음)"
az webapp config set -g "$RG" -n "$APP" --slot dev --generic-configurations '{"acrUseManagedIdentityCreds": true, "healthCheckPath": "/healthz"}' -o none
# PROD 앱 설정 중 키 종류를 DEV 에 그대로 복사(값은 화면에 찍지 않음)
for NAME in ELEVENLABS_API_KEY ELEVENLABS_VOICE_ID KAKAO_JS_KEY ANTHROPIC_API_KEY DATA_GO_KR_API_KEY DATA_GO_KR_KEY AZURE_OPENAI_ENDPOINT AZURE_OPENAI_DEPLOYMENT APPLICATIONINSIGHTS_CONNECTION_STRING; do
  V=$(az webapp config appsettings list -g "$RG" -n "$APP" --query "[?name=='$NAME'].value | [0]" -o tsv)
  [ -n "$V" ] && az webapp config appsettings set -g "$RG" -n "$APP" --slot dev --settings "$NAME=$V" -o none && echo "• DEV 에 $NAME 복사"
done
echo "✅ DEV 슬롯 준비 끝 — 이제 TAG=v2 RG=$RG APP=$APP ACR=$ACR bash deploy/release.sh"
