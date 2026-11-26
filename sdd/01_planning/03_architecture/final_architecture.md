# 최종 아키텍처

```
[어르신 휴대폰 브라우저]
  ├─ 3D 마을(Three.js+Spark, Marble 스플랫/코드 마을)  ├─ 연습(키오스크·택시: 고정 흐름)  ├─ 물어보세요·말벗·복실이
        │ HTTPS (SSE 스트리밍)
[App Service 컨테이너 · FastAPI]  ── Managed Identity ──> Azure OpenAI (선택, 없으면 결정적 대체)
  ├─ 사기 통화 coordinator: Director(NL2SQL 툴) → Scammer(RAG+LLM) → Guard(L4 훅) → Judge
  ├─ 물어보세요 coordinator: L1 가드(PII·인젝션) → 위기 우선 → 명확화 → 병렬 서브에이전트
  │      guide · scam · life · companion · handoff (각 ≤3 툴, 구조화 에러, 커버리지 문구)
  ├─ RAG: 수법 코퍼스(26) + 도움말 코퍼스(23, 출처·날짜) — 쿼리 재작성 · 하이브리드 BM25(RRF) · 메타 필터 · 재순위 · 근거 임계값
  ├─ NL2SQL: SELECT만 · 허용 테이블 · LIMIT · 읽기전용 연결 · clarification_needed · empty≠error
  └─ SQLite 플레이 로그(/home/data) ──> 운영자 /admin
[운영] ACR · DEV/PROD 슬롯 · /healthz 스모크 · App Insights · Key Vault · CI(OIDC)
```

| 계층 | 결정 | ADR |
|---|---|---|
| 연습 흐름 | 키오스크·택시 고정 워크플로, 사기 통화만 에이전트 | ADR-001 |
| 호스팅 | App Service 컨테이너(AKS 아님) | ADR-002 |
| 출력 안전 | 프롬프트가 아닌 코드 훅 | ADR-003 |
| 토폴로지 | 허브앤스포크 coordinator–subagent | ADR-004 |
| 지식 | 파인튜닝 대신 RAG | ADR-005 |
| 생성 에셋 | 라이선스 등급별 사용 범위 | ADR-006 |
