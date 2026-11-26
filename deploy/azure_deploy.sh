#!/usr/bin/env bash
# 꿈결 안심 마을(DSV) — Azure 배포 스크립트 (Azure Cloud Shell 의 Bash 에서 실행)
# 사용법: 이 폴더를 Cloud Shell 에 올린 뒤  ->  bash deploy/azure_deploy.sh
set -euo pipefail

# ===== 1) 여기만 내 값으로 바꾸세요 =====
PREFIX="${PREFIX:-dsv$RANDOM}"            # 소문자+숫자, 전 세계에서 겹치지 않는 이름
LOCATION="${LOCATION:-koreacentral}"
RG="${RG:-rg-$PREFIX}"
# Azure OpenAI 가 이미 있으면 채우고, 없으면 비워 두세요(모의 모드로 동작).
AOAI_NAME="${AOAI_NAME:-}"                # 예: my-openai
AOAI_RG="${AOAI_RG:-}"                    # Azure OpenAI 가 있는 리소스 그룹
AOAI_DEPLOYMENT="${AOAI_DEPLOYMENT:-}"    # 예: gpt-4o-mini
# 과정 규칙: 모든 리소스에 team·week·owner 태그(없으면 Azure Policy가 생성을 거부할 수 있음). owner 는 내 별명으로.
TEAM="${TEAM:-dsv}"; WEEK="${WEEK:-w7}"; OWNER="${OWNER:-dsv-student}"
# =======================================

ACR="${PREFIX}acr"; PLAN="plan-$PREFIX"; APP="app-$PREFIX"; AI="ai-$PREFIX"
echo "▶ 리소스 그룹: $RG / 앱 이름: $APP"

TAGS=(team="$TEAM" week="$WEEK" owner="$OWNER")
az group create -n "$RG" -l "$LOCATION" --tags "${TAGS[@]}" -o none
az acr create -g "$RG" -n "$ACR" --sku Basic --tags "${TAGS[@]}" -o none
echo "▶ 컨테이너 이미지 빌드 (클라우드에서 빌드, 내 PC에 Docker 불필요)"
az acr build -r "$ACR" -t dsv:v1 . -o none

az appservice plan create -g "$RG" -n "$PLAN" --is-linux --sku S1 --tags "${TAGS[@]}" -o none   # S1: 배포 슬롯·자동 확장 지원
az webapp create -g "$RG" -p "$PLAN" -n "$APP" --deployment-container-image-name "$ACR.azurecr.io/dsv:v1" --tags "${TAGS[@]}" -o none

# 관리 ID(비밀번호 없는 접근): 앱이 ACR 이미지를 받고 Azure OpenAI 를 호출할 때 사용
PID=$(az webapp identity assign -g "$RG" -n "$APP" --query principalId -o tsv)
ACR_ID=$(az acr show -n "$ACR" --query id -o tsv)
az role assignment create --assignee-object-id "$PID" --assignee-principal-type ServicePrincipal --role AcrPull --scope "$ACR_ID" -o none
az webapp config set -g "$RG" -n "$APP" --generic-configurations '{"acrUseManagedIdentityCreds": true}' -o none

SETTINGS=(WEBSITES_PORT=8000 WEBSITES_ENABLE_APP_SERVICE_STORAGE=true DSV_DB_PATH=/home/data/play.db LLM_TIMEOUT_S=5)
if [[ -n "$AOAI_NAME" ]]; then
  AOAI_ID=$(az cognitiveservices account show -n "$AOAI_NAME" -g "$AOAI_RG" --query id -o tsv)
  AOAI_EP=$(az cognitiveservices account show -n "$AOAI_NAME" -g "$AOAI_RG" --query properties.endpoint -o tsv)
  az role assignment create --assignee-object-id "$PID" --assignee-principal-type ServicePrincipal \
     --role "Cognitive Services OpenAI User" --scope "$AOAI_ID" -o none
  SETTINGS+=(AZURE_OPENAI_ENDPOINT="$AOAI_EP" AZURE_OPENAI_DEPLOYMENT="$AOAI_DEPLOYMENT")
fi
# 선택: ElevenLabs 목소리. 키는 앱 설정(가능하면 Key Vault 참조)으로만 넣고 코드·이미지에는 넣지 않는다.
# 키만 있어도 된다: voices_read 권한이 있으면 앱이 목소리를 스스로 고른다(app/tts.py). 목소리를 고정하려면 VOICE_ID 도.
[ -n "${ELEVENLABS_API_KEY:-}" ] && SETTINGS+=(ELEVENLABS_API_KEY="$ELEVENLABS_API_KEY")
[ -n "${ELEVENLABS_VOICE_ID:-}" ] && SETTINGS+=(ELEVENLABS_VOICE_ID="$ELEVENLABS_VOICE_ID")
[ -n "${KAKAO_JS_KEY:-}" ] && SETTINGS+=(KAKAO_JS_KEY="$KAKAO_JS_KEY")
# 선택: Claude 로 AI 대답(app/llm.py). 없으면 공식 자료 대본 대사로 동작
[ -n "${ANTHROPIC_API_KEY:-}" ] && SETTINGS+=(ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY")
# 선택: 복지 서비스 자동 수집(공공데이터포털 인증키, app/collect_welfare.py). 있으면 서버가 켜질 때·하루마다 /home/data/gold/welfare.json 갱신
[ -n "${DATA_GO_KR_API_KEY:-}" ] && SETTINGS+=(DATA_GO_KR_API_KEY="$DATA_GO_KR_API_KEY")
az webapp config appsettings set -g "$RG" -n "$APP" --settings "${SETTINGS[@]}" -o none
az webapp config set -g "$RG" -n "$APP" --generic-configurations '{"healthCheckPath": "/healthz"}' -o none   # 새 az 에서 --health-check-path 가 빠짐(2026-11-26 Cloud Shell)

# 모니터링(Application Insights)
az extension add -n application-insights -y -o none 2>/dev/null || true
AI_CS=$(az monitor app-insights component create -a "$AI" -g "$RG" -l "$LOCATION" --tags "${TAGS[@]}" --query connectionString -o tsv)
az webapp config appsettings set -g "$RG" -n "$APP" --settings APPLICATIONINSIGHTS_CONNECTION_STRING="$AI_CS" -o none

# DEV 슬롯 (새 버전은 여기 먼저 올리고 확인 후 swap)
az webapp deployment slot create -g "$RG" -n "$APP" --slot dev --configuration-source "$APP" -o none
# 슬롯은 만들기 명령에 --tags 가 없어서 따로 붙인다(과정 규칙: 모든 리소스 태그)
az resource tag --ids "$(az webapp show -g "$RG" -n "$APP" --slot dev --query id -o tsv)" --tags "${TAGS[@]}" -o none
# 슬롯도 이미지 받기 권한(관리 ID)·키 설정을 PROD 와 맞춘다(안 하면 release.sh swap 때 PROD 가 깨짐)
RG="$RG" APP="$APP" ACR="$ACR" bash "$(dirname "$0")/prepare_dev_slot.sh"

URL="https://$(az webapp show -g "$RG" -n "$APP" --query defaultHostName -o tsv)"
echo "▶ 기동 대기 후 스모크 테스트: $URL/healthz"
for i in $(seq 1 30); do
  if curl -fsS "$URL/healthz"; then echo; echo "✅ 배포 완료: $URL   (운영자 분석: $URL/admin)"; exit 0; fi
  sleep 10
done
echo "❌ /healthz 응답 없음 — az webapp log tail -g $RG -n $APP 로 로그를 확인하세요"; exit 1
