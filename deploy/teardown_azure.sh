#!/usr/bin/env bash
# 발표 뒤 Azure 요금이 더 나오지 않게 정리하는 스크립트 (Azure Cloud Shell 의 Bash 에서 사람이 실행)
#   1단계 확인만(아무것도 안 지움):   bash deploy/teardown_azure.sh check
#   2단계 지우기(단계마다 y 로 확인):  bash deploy/teardown_azure.sh delete
#   3단계 남은 것 확인:                bash deploy/teardown_azure.sh verify
# 지우기 전에 과정 캡처(정리 전 증빙)를 먼저 찍을 것 — sdd/05_operate/03_teardown.md 체크리스트.
#
# 이 프로젝트가 만든 것(deploy/*.sh 기준):
#   rg-dsv20733 안: ACR(Basic) · App Service 플랜(S1) · 웹앱 + DEV 슬롯 · Application Insights · 관리 ID 권한
#   rg 밖(놓치기 쉬움): App Insights 가 자동으로 만든 Log Analytics 작업 영역(보통 DefaultResourceGroup-<지역>)
#                      Entra 앱 등록 'gh-dsv-deploy'(무료지만 권한이 남음) · Cloud Shell 저장소 계정(소액 과금)
set -uo pipefail

RG="${RG:-rg-dsv20733}"
APP="${APP:-app-dsv20733}"
AI="${AI:-ai-dsv20733}"
GH_APP="${GH_APP:-gh-dsv-deploy}"
MODE="${1:-check}"

ask() { read -r -p "$1 [y/N] " a; [[ "$a" == "y" || "$a" == "Y" ]]; }
line() { printf '\n==== %s ====\n' "$1"; }

line "구독"
az account show --query "{구독:name, id:id}" -o table || { echo "az 로그인부터(az login)"; exit 1; }

inventory() {
  line "구독 안의 모든 리소스 그룹"
  az group list --query "[].{이름:name, 위치:location, 태그_team:tags.team}" -o table
  line "구독 안의 모든 리소스 (요금이 나올 수 있는 것)"
  az resource list --query "[].{그룹:resourceGroup, 이름:name, 종류:type}" -o table
  line "App Insights 가 연결한 Log Analytics 작업 영역"
  WS_ID=$(az monitor app-insights component show -a "$AI" -g "$RG" --query workspaceResourceId -o tsv 2>/dev/null || true)
  echo "${WS_ID:-(못 찾음 — 이미 지웠거나 이름이 다름. 아래 작업 영역 목록을 보세요)}"
  az monitor log-analytics workspace list --query "[].{그룹:resourceGroup, 이름:name}" -o table 2>/dev/null || true
  line "Cloud Shell 저장소 계정"
  az storage account list --query "[?tags.\"ms-resource-usage\"=='azure-cloud-shell'].{그룹:resourceGroup, 이름:name}" -o table
  line "Entra 앱 등록 '$GH_APP'"
  az ad app list --display-name "$GH_APP" --query "[].{이름:displayName, appId:appId}" -o table
}

case "$MODE" in
check)
  inventory
  echo; echo "▶ 확인만 했습니다. 지우려면: bash deploy/teardown_azure.sh delete"
  ;;

delete)
  inventory
  # 작업 영역 ID 는 리소스 그룹을 지우기 전에 알아 둬야 한다(앱 인사이트가 지워지면 연결 정보도 사라짐)
  WS_ID=$(az monitor app-insights component show -a "$AI" -g "$RG" --query workspaceResourceId -o tsv 2>/dev/null || true)

  line "1) 리소스 그룹 $RG 전체 삭제 (앱·슬롯·플랜 S1·ACR·App Insights)"
  if az group exists -n "$RG" | grep -q true; then
    if ask "$RG 와 그 안의 모든 리소스를 영구 삭제합니다. 되돌릴 수 없습니다. 진행할까요?"; then
      az group delete -n "$RG" --yes && echo "✔ $RG 삭제 완료"
    else echo "건너뜀"; fi
  else echo "이미 없음"; fi

  line "2) Log Analytics 작업 영역 (rg 밖)"
  if [ -n "${WS_ID:-}" ]; then
    WS_RG=$(echo "$WS_ID" | awk -F/ '{print $5}'); WS_NAME=$(echo "$WS_ID" | awk -F/ '{print $9}')
    echo "작업 영역: $WS_NAME (그룹 $WS_RG)"
    echo "같은 그룹의 다른 리소스:"; az resource list -g "$WS_RG" --query "[].{이름:name, 종류:type}" -o table
    if ask "이 작업 영역을 바로 영구 삭제할까요(--force: 14일 보관 없이)? 다른 앱이 이 작업 영역을 쓰면 n"; then
      az monitor log-analytics workspace delete -g "$WS_RG" -n "$WS_NAME" --force true --yes && echo "✔ 작업 영역 삭제"
      if [ "$(az resource list -g "$WS_RG" --query 'length(@)' -o tsv)" = "0" ] && ask "빈 그룹 $WS_RG 도 지울까요?"; then
        az group delete -n "$WS_RG" --yes && echo "✔ $WS_RG 삭제"
      fi
    else echo "건너뜀"; fi
  else
    echo "자동으로 못 찾았습니다. 위 '작업 영역' 목록에서 DefaultWorkspace-... 를 확인해 포털에서 지우세요."
  fi

  line "3) 태그 team=dsv 가 붙은 남은 리소스"
  LEFT=$(az resource list --tag team=dsv --query "[].id" -o tsv)
  if [ -n "$LEFT" ]; then
    echo "$LEFT"
    if ask "위 리소스도 모두 지울까요?"; then echo "$LEFT" | xargs -r -n1 az resource delete --ids && echo "✔ 삭제"; fi
  else echo "없음"; fi

  line "4) Entra 앱 등록 '$GH_APP' (GitHub 자동 배포 권한)"
  GH_ID=$(az ad app list --display-name "$GH_APP" --query "[0].appId" -o tsv)
  if [ -n "$GH_ID" ] && ask "'$GH_APP' 앱 등록을 지울까요? (GitHub 에서 Azure 로 배포하는 권한이 사라짐)"; then
    az ad app delete --id "$GH_ID" && echo "✔ 앱 등록 삭제"
  fi

  line "5) Cloud Shell 저장소 계정 — 마지막에 포털에서"
  echo "지금 이 Cloud Shell 이 그 저장소를 쓰고 있어서 여기서 지우면 세션이 끊깁니다."
  echo "Cloud Shell 을 닫은 뒤 포털 > 저장소 계정 > 위 목록의 계정(또는 그 리소스 그룹 cloud-shell-storage-...) 삭제."
  echo; echo "▶ 다음: bash deploy/teardown_azure.sh verify"
  ;;

verify)
  line "남은 리소스 그룹"
  az group list --query "[].{이름:name, 위치:location}" -o table
  line "남은 리소스 (NetworkWatcher 는 무료라 남아도 됨)"
  az resource list --query "[].{그룹:resourceGroup, 이름:name, 종류:type}" -o table
  N=$(az resource list --query "length([?type!='Microsoft.Network/networkWatchers'])" -o tsv)
  if [ "$N" = "0" ]; then echo "✔ 요금이 나올 리소스가 없습니다."; else echo "⚠ 아직 $N 개 남음 — 위 목록 확인"; fi
  echo "요금은 1~2일 늦게 반영됩니다. 2~3일 뒤 포털 > 비용 관리 > 비용 분석에서 일별 비용이 0 인지 한 번 더 보세요."
  ;;

*) echo "사용: bash deploy/teardown_azure.sh [check|delete|verify]"; exit 1 ;;
esac
