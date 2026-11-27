# 비기능 요구 (수치)

> NFR-ID 마다 측정 방법과 근거를 함께 적는다(대조표 #53). '측정 방법'이 비어 있으면 PASS 로 치지 않는다.

| NFR-ID | 항목 | 목표 | 측정 방법 | 근거·연결 |
|---|---|---|---|---|
| NFR-01 | 첫 응답(SSE 첫 이벤트) | p95 ≤ 2초 | `tests/test_sse_contract.py`(모의 AI, 10회 중 최댓값 < 2초) · 운영은 App Insights 요청 지연 | 4주 3차시 스트리밍 UI, AC-03 |
| NFR-02 | 다음 대사(사기 통화 한 턴) | p95 ≤ 3초 | `tests/test_acceptance.py::test_ac03_next_line_latency_p95` · 부하 `deploy/k6_load.js` | AC-03 |
| NFR-03 | AI 비서 답변 완료 | p95 ≤ 4초(LLM 사용 시), AI 5초 넘으면 준비한 문장 | **p95 미측정**(PROD 는 mock). 지금 있는 것은 장치: `app/llm.py` 타임아웃 5초·재시도 0, `tests/test_llm.py`(회로 차단기). 키를 넣으면 App Insights 요청 지연으로 잰다 | AC-LLM |
| NFR-04 | 가용성 | 수업·발표 시간 99%(월 오류 예산은 `capacity.md`) | App Service 상태 검사(`/healthz`), CD 스모크, 런북 Rollback ② 5xx > 1% 5분 | 4주 2차시 p.15·16 |
| NFR-05 | 준비 상태 | 색인을 다 올리기 전에는 질문을 받지 않음(`/readyz` 503) | `tests/test_sse_contract.py`(readyz) | 4주 1차시 startup·readiness·liveness |
| NFR-06 | 3D 첫 화면 | 4G에서 10초 이내(70만 점 10.7MB) / 실패 시 그림 마을 | **미측정**(기록 없음). 잴 방법: 휴대폰 4G 에서 로딩 화면 시작~첫 장면 시간, 3회 중앙값 | 사용성 |
| NFR-07 | 글자·버튼 | 새 화면(/new) 기본 글자 ≥ 19px·누르는 곳 ≥ 44px, 기존 화면(/) 본문 ≥ 22px·누르는 곳 ≥ 48px | 기존 화면(/): `tests/test_acceptance.py` test_ac01(22px·48px) + `tools/ux_audit.py`(전 화면 훑기, 16px·48px 기준) / 새 화면 누르는 곳 44px: E2E s44·s46·s47·s50(`proof/e2e/s44_react_smish.py` 등) / 새 화면 글자 19px 는 자동 측정 없음(디자인 토큰 `web/src/index.css`) | AC-01, WCAG 2.5.5 |
| NFR-08 | 비용 상한 | AI 호출 하루 ≤ 300회, 음성 하루 ≤ 400문장, 대체 모드 0원 | `/api/llm/status`·`/api/tts/status` 오늘 사용 횟수 | `capacity.md` 월 비용 식 |
| NFR-09 | 개인정보 | 저장·응답에 PII 0건(공식 번호 제외) | `tests/test_helper.py::test_ach8_pii_masked_before_agents`·AC-H8, eval gate 유출 0 | `09_security/security.md` SEC-06 |
