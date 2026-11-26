# 통제 매핑 — 요구(법·규정) ↔ 통제 ↔ 강제 수단 ↔ 증거 경로

> 위치: `sdd/01_planning/09_security/`(5주 5-4 S5 — 통제 매핑은 09_security). 증거 칸은 저장소 안 경로만 적는다.
> 조항 번호는 법률 검토로 확인하지 않았다 — '조항' 칸의 "확인 필요"는 지어내지 않기 위해 비워 둔 것이다(법률 자문 아님).

| 요구(법·규정) | 조항 | 통제 | 강제 수단(훅·게이트·권한) | 증거 위치 |
|---|---|---|---|---|
| AI 기본법 — 생성형 AI 사용 고지·표시(투명성) | 확인 필요 | 사기 통화 "AI가 만든 가상 대화", 말벗 "저는 AI 말벗" 상시 표시, 생성 그림 'AI 생성·가상 인물' 표시 | 화면 고정 문구 + E2E | `tests/test_acceptance.py`(test_ac13), `proof/e2e/s43_react_scam.py`(스크롤해도 표시, AC-EX), `sdd/01_planning/03_architecture/ADR-006-generated-assets.md` |
| AI 기본법 — 고영향 AI 사전 점검·영향평가 | 확인 필요 | 고영향 아님 판단 + 재검토 조건 4가지 | 문서 게이트(Compliance) | `sdd/04_verify/01_feature/ai_impact_assessment.md` §2 |
| AI 기본법 — 안전성·신뢰성(출력 통제) | 확인 필요 | 사기범 대사 차단 훅, 겁주는 말 대체, 근거 없으면 '모름' | 코드 훅(결정적) + CI eval gate | `app/guard.py`, `tests/test_acceptance.py`(test_ac08), `tests/test_scenarios.py`, `evals/results.md`, `.github/workflows/ci.yml` |
| 개인정보보호법 — 최소 수집·처리 | 확인 필요 | 별명만 저장, 질문 PII 가림(공식 번호 유지), 사진 미저장, 걸음·지킴이 기록은 기기에만 | 코드(`app/pii.py`) + 테스트 | `app/pii.py`, `tests/test_helper.py`(test_ach8), `proof/e2e/s53_react_life.py`(지킴이가 서버로 안 보냄) |
| 개인정보보호법 — 안전성 확보(전송·기록) | 확인 필요 | 질문은 POST 본문만(GET 405), 접속 기록에서 ? 뒤 가림 | 코드 + 테스트 | `app/main.py`(NoQueryInAccessLog), `tests/test_helper.py`(test_question_never_travels_in_url) |
| 사람의 개입(HITL) | 확인 필요 | 가족 문자는 초안만, 사람이 확인 후 직접 보냄 / 배포는 사람이 실행 | 화면 승인 단계 / 하네스 규칙 | `tests/test_helper.py`(test_ach9), `CLAUDE.md`, `deploy/release.sh` |
| 시크릿 관리(과정 공통 규칙) | — | 키는 환경변수·앱 설정만, `.env*` 읽기 금지, 커밋 전 시크릿 스캔 | permissions deny + PreToolUse·커밋 훅 | `.claude/settings.json`, `.claude/hooks/pre_commit_secret_scan.py`, `.dockerignore` |
| 운영 복구(과정 운영 규칙) | — | DEV 슬롯 스모크 → swap, PROD 실패 시 swap back | 배포 스크립트 | `deploy/release.sh`, `sdd/05_operate/01_runbooks/app.md` |
| 비용·리소스 정책(과정 공통 규칙) | — | 모든 리소스 team·week·owner 태그 | 배포 스크립트 | `deploy/azure_deploy.sh`, `infra/main.bicep` |

- 결정적 강제 장치의 전체 목록은 같은 폴더의 `gates.md`(강제 장치 지도).
