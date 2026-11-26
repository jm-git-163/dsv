#!/usr/bin/env bash
# 새 버전 배포: DEV 슬롯에 올림 -> /healthz 스모크 -> 통과 시 PROD 와 swap, 실패 시 swap 하지 않음 (AC-10)
# 사용법: RG=... APP=... ACR=... TAG=v2 bash deploy/release.sh
set -euo pipefail
: "${RG:?}" "${APP:?}" "${ACR:?}" "${TAG:?}"
az acr build -r "$ACR" -t "dsv:$TAG" . -o none
az webapp config container set -g "$RG" -n "$APP" --slot dev --container-image-name "$ACR.azurecr.io/dsv:$TAG" -o none
DEV="https://$(az webapp show -g "$RG" -n "$APP" --slot dev --query defaultHostName -o tsv)"
for i in $(seq 1 30); do curl -fsS "$DEV/healthz" >/dev/null && OK=1 && break; sleep 10; done
if [[ "${OK:-}" != 1 ]]; then echo "❌ DEV 스모크 실패 — PROD 는 그대로 유지"; exit 1; fi
az webapp deployment slot swap -g "$RG" -n "$APP" --slot dev --target-slot production -o none
PROD="https://$(az webapp show -g "$RG" -n "$APP" --query defaultHostName -o tsv)"
if ! curl -fsS "$PROD/healthz" >/dev/null; then
  echo "❌ PROD 스모크 실패 — 즉시 되돌림(swap back)"; az webapp deployment slot swap -g "$RG" -n "$APP" --slot dev --target-slot production -o none; exit 1
fi
echo "✅ $TAG 배포 완료: $PROD"
