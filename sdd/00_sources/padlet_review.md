# 강사 패들릿 자료 검토 기록 (padlet_xai, 55개 파일 · 2026-11-24)

원본: 사용자 PC `Downloads/padlet_xai` (2026-11-21 다운로드). 원본·타 교육생 자료는 레포에 넣지 않는다(개인 자료 비공개 원칙). 아래는 '무엇을 읽었고 무엇을 반영했나'의 기록.

| 묶음 | 파일 | 검토 | 반영한 것 (위치) |
|---|---|---|---|
| 02 SelfStudy | 과제가이드.zip — **심화_포트폴리오_가이드** | 전부 | 패키지 8종 점검 → 빠진 것 보완: `lab.sh`, `.mcp.json`, `sdd/01_planning/10_test`, `sdd/03_build`, `sdd/05_operate/02_delivery_status`, `evals/`(이름 맞춤), `portfolio/`(demo.md·contrib). 데모 5분 구성은 `portfolio/demo.md` |
| 02 SelfStudy | 과제1~5_가이드 | 목차·산출물 확인 | 주차별 산출물은 기존 SDD와 같은 구조로 이미 존재 |
| 02 SelfStudy | adv-lab.zip — ref-project | 구조·contract·lab.sh | 레포 구조·`lab.sh verify` 동작을 레퍼런스와 같게. 차이(`services/`→`app/`)는 `sdd/03_build/INDEX.md`에 이유 기록 |
| 03 강의안 | 4주차 3차시 멀티에이전트·스트리밍 UI | AC-1~5·에러 전파 | 구조화 에러(errorCategory·isRetryable·attemptedQueries·partialResult·alternatives·coverageGap) + final 이벤트 coverage_gaps (`app/helper.py`, 테스트 `test_ach7b`) |
| 03 강의안 | 3주차 2차시 NL2SQL | AC-1~5 | 이미 충족: SELECT만·LIMIT 강제·0건/오류 구분·모호하면 되묻기 (`app/nl2sql.py`, `test_nl2sql_*`) |
| 03 강의안 | 2주차 3차시 Hybrid Search·고급 RAG (+ 화이트보드 사진) | 핵심 | BM25+벡터 RRF, 메타 인덱스(제목·의도·설명·질의·키워드·파라미터) → `app/cards.py`, 평가 `evals/cards_eval.py` |
| 03 강의안 | 나머지 13개 PDF | 제목·목차만 | 주차 주제는 기존 설계(ADR-001~006)에 반영돼 있음. 세부 문항은 인증평가 대비용으로 따로 읽기 권장 |
| 05 교수님 설계문서 | **디자인·AI 패턴 해설(22종)** | 전부 | 22종 ↔ DSV 적용표 `sdd/01_planning/03_architecture/pattern_mapping.md` (적용·일부·미적용 + 비례성 근거) |
| 05 교수님 설계문서 | API 명세서·챗봇 아키텍처·SDD·요구사항 xlsx | 텍스트 추출, 목차 확인 | 문서 형식 참고. 내용은 Claude Code Desktop 도메인이라 직접 이식하지 않음 |
| 06 교육생 설계문서 | 9명 문서 | **검토하지 않음** | 다른 교육생의 개인 산출물 — 참고·인용하지 않음 |
| 07 교수님 리테일챗봇 | retail-chatbot.zip | 구조만 | K8s·ES·Qdrant·Neo4j·AI 게이트웨이 구성. 우리는 사용자 규모에 맞춰 App Service 1개(ADR-002) — 기각 이유를 ADR에 유지 |
| 08 교육생 chatbot | 3명 zip | **검토하지 않음** | 위와 같은 이유 |
| 04 프로젝트주제 | 교육생 주제 md | 확인 | 해당 없음 |
