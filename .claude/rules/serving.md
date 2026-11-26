---
paths:
  - Dockerfile
  - deploy/**
---
- 멀티스테이지·비루트(USER)·HEALTHCHECK(/healthz) 유지
- 이미지에 시크릿·.env 금지, 설정은 앱 설정/Key Vault 참조
- 배포는 DEV 슬롯 스모크 통과 후 swap(deploy/release.sh)
