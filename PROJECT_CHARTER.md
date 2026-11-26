# 프로젝트 헌장 — 꿈결 안심 마을 (DREAM SAFE VILLAGE)
## 목표
어르신이 실제와 같은 흐름의 화면에서 키오스크·택시·사기 전화 대응을 반복 연습하고, 막힐 때 언제든 물어볼 수 있는 안전한 AI 도우미를 제공한다.
## 범위
포함: 키오스크·택시 고정 흐름 연습, 사기 통화 10개 장면(멀티에이전트)·진짜/가짜 문자 퀴즈 39개(진짜 17), 무엇이든 물어보세요 도우미, 말벗·펫, 운영자 NL2SQL, Azure 배포.
제외: 실제 송금·결제·개인 금융정보 처리, 의료 판단, 실제 앱 로고·상표 사용.
## 성공 지표
AC 게이트 100% PASS, 도우미 Recall@3 ≥ 85%·'모름' 100%·위기 감지 100%, 연습 1회 중앙값 10분 이내, 부모님 시연 후 "다시 해 보고 싶다" 응답.
## 리스크
LLM 환각 → 근거 임계값·모름 응답 / 사기 대본 오용 → 차단 훅 / 3D 성능 → 간단히 보기 / 생성 에셋 라이선스 → ADR-006
## 일정
11/24 구현 · 11/25 Azure 배포·평가 · 11/26 발표

## 역할 (팀 역할 ↔ role agent, 1주 3차시 p.18)
1인 프로젝트라 사람 한 명이 모든 역할을 맡고, 역할마다 권한이 좁은 role agent(`.claude/agents/`, 모두 `permissionMode: default` — 사람 승인 필요)를 짝지었다. 클라우드 리소스 생성·배포·결제·업로드는 role agent가 하지 않고 사람이 직접 한다(CLAUDE.md).

| 팀 역할 | 담당 | 짝 role agent(툴 화이트리스트) | 주 산출물 |
|---|---|---|---|
| PM·아키텍트 | 개발자 본인 | (role agent 없음 — 사람이 결정) | `PROJECT_CHARTER.md`, `sdd/01_planning/03_architecture/ADR-*.md`, `sdd/02_plan/01_feature/dsv_todos.md` |
| 데이터 | 개발자 본인 | `db-dev`(Read·Edit·pytest test_helper, DDL은 사람 승인) | `sdd/01_planning/04_data/origin_lineage.md`, `app/pipeline.py`, `app/nl2sql.py` |
| AI | 개발자 본인 | `ai-dev`(Read·Edit·Write·`python -m evals.run_eval`) | `app/helper.py`, `app/kb.py`, `app/guard.py`, `evals/` |
| 백엔드·인프라 | 개발자 본인 | `backend-dev`(Read·Edit·Write·pytest) | `app/main.py`, `Dockerfile`, `deploy/`, `sdd/05_operate/` |
| 테스트·검증 | 개발자 본인 | `test-dev`(Read·Write·pytest, 구현 코드 수정 금지) | `tests/`, `proof/`, `sdd/01_planning/10_test/README.md` |
| 화면(프론트엔드)·devops·github-ops | 개발자 본인 | 없음(과정의 role agent 8종 중 4종만 둠 — 1인 개발이라 나머지는 사람이 직접) | `web/`, `.github/workflows/ci.yml` |
