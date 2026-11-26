#!/usr/bin/env bash
# GitHub Actions → Azure 자동 배포 연결(OIDC: 비밀번호·키를 GitHub 에 저장하지 않음). Cloud Shell 에서 사람이 한 번 실행.
# 무엇을 만드나: Entra 앱 등록 1개 + 'repo:<저장소>:environment:dev' 에서 온 토큰만 믿는 연동 자격 + 리소스 그룹 한정 Contributor 권한.
# 사용법: RG=rg-dsv20733 REPO=jm-git-163/dsv bash deploy/setup_github_oidc.sh
# 끝나면 출력된 세 값을 GitHub 저장소 Secrets(AZURE_CLIENT_ID·AZURE_TENANT_ID·AZURE_SUBSCRIPTION_ID)에, RG·APP·ACR 를 Variables 에 넣는다.
set -euo pipefail
: "${RG:?RG=리소스그룹 이름}" "${REPO:?REPO=깃허브계정/저장소}"
NAME="${NAME:-gh-dsv-deploy}"
SUB=$(az account show --query id -o tsv); TENANT=$(az account show --query tenantId -o tsv)
APPID=$(az ad app list --display-name "$NAME" --query "[0].appId" -o tsv)
[ -z "$APPID" ] && APPID=$(az ad app create --display-name "$NAME" --query appId -o tsv)
az ad sp show --id "$APPID" -o none 2>/dev/null || az ad sp create --id "$APPID" -o none
OBJ=$(az ad app show --id "$APPID" --query id -o tsv)
if ! az ad app federated-credential list --id "$OBJ" --query "[?name=='github-dev']" -o tsv | grep -q .; then
  az ad app federated-credential create --id "$OBJ" -o none --parameters "{\"name\":\"github-dev\",\"issuer\":\"https://token.actions.githubusercontent.com\",\"subject\":\"repo:${REPO}:environment:dev\",\"audiences\":[\"api://AzureADTokenExchange\"]}"
fi
# 권한은 이 리소스 그룹 안으로만(이미지 빌드·앱 설정·슬롯 교체에 필요)
az role assignment create --assignee "$APPID" --role Contributor --scope "$(az group show -n "$RG" --query id -o tsv)" -o none 2>/dev/null || echo "(권한은 이미 있음)"
echo "---- GitHub 저장소 Settings → Secrets and variables → Actions ----"
echo "Secrets   AZURE_CLIENT_ID=$APPID"
echo "Secrets   AZURE_TENANT_ID=$TENANT"
echo "Secrets   AZURE_SUBSCRIPTION_ID=$SUB"
echo "Variables RG=$RG   APP=(앱 이름, 예: app-dsv20733)   ACR=(레지스트리 이름, 예: dsv20733acr)"
