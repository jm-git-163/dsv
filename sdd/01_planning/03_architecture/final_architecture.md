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
[운영] ACR · DEV/PROD 슬롯 · /healthz 스모크 · App Insights(PROD /healthz telemetry:on) · CI(OIDC) — 배포 사실은 05_operate/02_delivery_status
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

## 6계층 × 횡단 관심사 점검표 (6주차 1차시 p.5 형식)
빈칸 대신 '없음'을 적고 이유를 남겼다. '없음'이 ARB 에서 먼저 질문받는 곳이다.

| 계층 | 우리 구성요소 (배운 차시) | 보안 · 비용 | 관측 · 거버넌스 |
|---|---|---|---|
| 표현 | React `/new`(web/) · SSE 단계 이벤트 · 확인 카드(사람 승인) · PWA [4-3] | 로그인 없음(개인 식별 정보를 받지 않는 설계) · 질문은 POST 본문만(주소에 안 남김) · 큰 글씨·자막 | 화면 단계 이벤트(감독의 tool_calls 그대로 표시) · E2E 48개 |
| 애플리케이션 | FastAPI(app/main.py) · 세션(메모리 hot) + SQLite 기록(/home/data cold) [1-2] | 관리 ID + AcrPull · 시크릿은 앱 설정·환경 변수만 · S1 1대(오토스케일 규칙 없음 — 아래 남은 위험) | App Insights(OpenTelemetry, `/healthz` telemetry:on) · 런북 · 접속 기록에서 ? 뒤 가림 |
| 오케스트레이션 | 사기 전화: 감독→사기범→차단 훅→판정 / AI 비서: coordinator → 서브 5종 동시 [4-3]·[5-1] | 에이전트별 최소 툴(0~2개, agents/*.yaml) · 턴 12 · 서브 6초 | 구조화 에러·커버리지 문구 · 강제 장치 지도(09_security/gates.md) |
| 모델 | app/llm.py 한 곳: Claude → Azure OpenAI → 준비한 문장 · 파인튜닝 안 함(ADR-005) [4-1]·[4-2]·[5-2] | 5초·재시도 0·하루 300회·회로 차단기 · GPU 없음 | model_card.md · evals/results.md(Before/After, n·95% CI) |
| 데이터 | 하이브리드 RAG(BM25+2-gram+벡터, RRF k=60) · NL2SQL 질의 카탈로그 · 복지 수집 메달리온 [2-2]·[2-3]·[3-1]·[3-2] | NL2SQL 읽기전용 연결·SELECT만 · PII 마스킹 · 공식 Open API만(약관) | origin_lineage.md · 데이터 게이트 · 골드는 원자적 쓰기 |
| 운영 | GitHub Actions: proof → data gate → eval gate → OIDC → DEV 슬롯 → 스모크 → PROD swap [2-1]·[5-3]·[5-4] | team·week·owner 태그 · 예산 경보는 구독 쪽(앱 밖) | 런북 Rollback 기준(5xx > 1% 5분) · ai_impact_assessment.md · governance_gates.md |

남은 빈칸(필수 보완 후보): 오토스케일 규칙·5xx 경보 규칙은 아직 사람이 포털에서 만들어야 함(런북에 기준만 있음) · 다중 인스턴스는 세션이 메모리라 ARR 선호도 의존(capacity.md).

## 사기 전화 한 턴 — 시퀀스 (교수님 특화 다이어그램 형식)
```mermaid
sequenceDiagram
  autonumber
  participant U as 어르신(화면)
  participant API as FastAPI /api/scam/turn
  participant D as 감독(Director)
  participant J as 판정(Judge)
  participant S as 사기범(Scammer)
  participant R as 수법 RAG
  participant L as llm.py
  participant G as 차단 훅(guard)
  U->>API: 대답 번호(GET SSE, 99 = 끊기)
  Note over API: 턴 12 초과면 loop_cap 구조화 종료
  API->>J: classify(대답) — 선택지의 대본 라벨이 정답, 판정 결과는 불일치 기록용
  J-->>API: safe / risky / neutral
  API->>D: is_over(상태)
  alt 끊음 / 위험 2번 / 대본 끝 / 턴 12 초과
    D-->>API: pass·fail + 이유(구조화 종료)
    API-->>U: 결과 화면
  else 계속
    API->>S: line(장면, 단계, 난이도)
    S->>R: search(수법) → 근거 2개
    S->>L: chat(시스템 프롬프트, 대본+근거)
    alt 5초 초과·오류·회로 차단
      L-->>S: 준비한 대본 대사
    else 성공
      L-->>S: AI 대사
    end
    S->>G: frightening() → 걸리면 대본으로
    S->>G: check() → 번호·계좌·URL·실존 기업 가림
    G-->>API: 안전한 대사 + 위반 목록
    API-->>U: 다음 대사 + 선택지
  end
```
