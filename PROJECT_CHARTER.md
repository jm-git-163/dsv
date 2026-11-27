# 프로젝트 헌장 — 꿈결 안심 마을 (DREAM SAFE VILLAGE)
## 목표
어르신이 실제와 같은 흐름의 화면에서 휴대폰 사용·키오스크·택시·송금(그리고 약간의 사기 예방)을 반복 연습하고, 막힐 때 언제든 물어볼 수 있는 안전한 AI 도우미를 제공한다.
## 범위
포함(v30 생활 중심 — 2026-11-26 사용자 판단): 휴대폰 따라 하기(배움 교실)·카페 심부름·키오스크·병원·송금·택시 연습, 꿈결 스텝·산책 게임, 무엇이든 물어보세요 AI 비서(멀티에이전트)·말벗·반려동물, 사기 예방(사기 전화 10장면·문자 퀴즈 5문제 — '약간만'), 운영자 NL2SQL, 복지 목록 자동 수집, Azure 배포.
제외: 실제 송금·결제·개인 금융정보 처리, 의료 판단, 실제 앱 로고·상표 사용, 자격 판정.
## 성공 지표
AC 게이트 100% PASS, 도우미 Recall@3 ≥ 85%·'모름' 100%·위기 감지 100%, 연습 1회 중앙값 10분 이내, 부모님 시연 후 "다시 해 보고 싶다" 응답.
## 리스크 (가능성 · 영향 · 대응)
| 리스크 | 가능성 | 영향 | 대응 |
|---|---|---|---|
| LLM 환각(틀린 사용법 안내) | 중 | 상 | 근거 임계값·'모른다'(AC-H5), 사용법은 안내 카드만 |
| 사기 대본 오용(실제 범죄 정보) | 하 | 상 | `app/guard.py` 차단 훅 + eval gate 유출 0 |
| 연습이 어르신을 겁줌 | 중 | 중 | `guard.frightening()`(AC-SF) |
| 사기 탐지 놓침(AI 비서) | 중 | 상 | 안전망 '판단 어려움·직접 확인' 먼저, 보류 세트로 정직하게 공개 |
| 3D 성능(저사양 폰) | 중 | 중 | 간단히 보기·그림 마을 대체 |
| 생성 그림 라이선스 | 하 | 중 | ADR-006 |
| 클라우드 요금 계속 나감 | 중 | 중 | 발표 뒤 1주 안 정리(`deploy/teardown_azure.sh`, 사람 실행) |
## 일정 (실제)
11/24 구현 · 11/26 Azure 첫 배포(v1→v2 swap) · 11/27 CD 자동 배포·평가 보강 · 11/28 발표 · 발표 뒤 1주 안 리소스 정리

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
