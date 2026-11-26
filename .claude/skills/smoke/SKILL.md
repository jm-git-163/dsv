---
name: smoke
description: 배포 URL 스모크 테스트(/healthz, /api/scam/scenarios, /api/helper/catalog)
allowed-tools: Bash(curl*), Read
disallowed-tools: Write, Edit
argument-hint: <base-url>
---
1. `curl -fsS $ARGUMENTS/healthz` → status ok
2. `curl -fsS $ARGUMENTS/api/scam/scenarios` → 4개 이상
3. `curl -fsS $ARGUMENTS/api/helper/catalog` → apps 배열
세 개 모두 성공이면 PASS, 아니면 실패 항목과 응답 본문 첫 200자를 보고한다.
