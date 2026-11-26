# 최종 아키텍처

```
[어르신 휴대폰 브라우저]
  ├─ 3D 마을(Three.js+Spark, Marble 스플랫/코드 마을)  ├─ 연습(키오스크·택시: 고정 흐름)  ├─ 물어보세요·말벗·복실이
        │ HTTPS (SSE 스트리밍)
[App Service 컨테이너 · FastAPI]  ── app/llm.py 한 곳 ──> Claude(ANTHROPIC_API_KEY, 기본 claude-opus-5-5·effort low)
        │                                 → 없으면 Azure OpenAI(키 또는 Managed Identity) → 없으면 준비한 문장(mock)
        │                                 (5초·재시도 0·하루 300회·회로 차단기 3회/60초 — model_card.md)
  ├─ 사기 통화 coordinator: Director(NL2SQL 툴) → Scammer(RAG+LLM) → Guard(L4 훅) → Judge
  ├─ 물어보세요 coordinator: L1 가드(PII·인젝션) → 위기 우선 → 명확화 → 병렬 서브에이전트
  │      guide · scam · life · companion · handoff (각 ≤3 툴, 구조화 에러, 커버리지 문구)
  ├─ RAG: 수법 코퍼스(26) + 도움말 코퍼스(23, 출처·날짜) — 쿼리 재작성 · 하이브리드 BM25(RRF) · 메타 필터 · 재순위 · 근거 임계값
  ├─ NL2SQL: SELECT만 · 허용 테이블 · LIMIT · 읽기전용 연결 · clarification_needed · empty≠error
  └─ SQLite 플레이 로그(/home/data) ──> 운영자 /admin
[화면] React(/new, web/ → static/new, ADR-007) + 기존 화면(/, 안전망)
[운영] ACR · DEV/PROD 슬롯 · /healthz 스모크 · App Insights(앱 계측은 커밋 41e2e1d, 배포 반영 확인 필요) · CI(OIDC) — 배포 사실은 05_operate/02_delivery_status
```

| 계층 | 결정 | ADR |
|---|---|---|
| 연습 흐름 | 키오스크·택시 고정 워크플로, 사기 통화만 에이전트 | ADR-001 |
| 호스팅 | App Service 컨테이너(AKS 아님) | ADR-002 |
| 출력 안전 | 프롬프트가 아닌 코드 훅 | ADR-003 |
| 토폴로지 | 허브앤스포크 coordinator–subagent | ADR-004 |
| 지식 | 파인튜닝 대신 RAG | ADR-005 |
| 생성 에셋 | 라이선스 등급별 사용 범위 | ADR-006 |
| 화면 | React 점진 전환(기존 화면은 안전망) | ADR-007 |
| AI 모델 | Claude 기본 → Azure OpenAI → 준비한 문장, 호출은 app/llm.py 한 곳 | AC-LLM · `sdd/04_verify/01_feature/model_card.md` |
