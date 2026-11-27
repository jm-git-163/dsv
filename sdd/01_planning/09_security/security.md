# 보안 요구 (SEC-ID)

> 위치: `sdd/01_planning/09_security/`(1주차 09_security 초안 형식, 대조표 #54). 각 줄은 **지금 실제로 그렇게 되어 있는 것**만 적고, 아닌 것은 '아직'으로 적는다.
> 결정적 강제 장치 전체는 `gates.md`, 법·규정과의 연결은 `control_mapping.md`.

| SEC-ID | 요구 | 지금 상태 | 강제 수단 | 증거 |
|---|---|---|---|---|
| SEC-01 | 비밀값은 코드·저장소·브라우저에 두지 않는다 | 키는 App Service 앱 설정(PROD·DEV 슬롯)과 로컬 `.env` 에만. 브라우저에 가는 키는 도메인 제한 공개 키(카카오 JS) 1개뿐 | `.claude/settings.json` `Read(./.env*)` deny · 커밋 전 시크릿 스캔 훅 · `.gitignore` | `.claude/hooks/pre_commit_secret_scan.py`, `/api/config` 는 `kakao_js_key` 만 |
| SEC-02 | Key Vault 로 비밀값 보관 | **아직(앱 설정 사용)**. 지금 PROD 에 넣은 비밀값이 ElevenLabs 키 1개뿐이고(AI·공공데이터 키는 아직 안 넣음) 1인 운영이라 앱 설정으로 두었다. 키가 늘거나 교대 주기가 생기면 Key Vault 참조(`@Microsoft.KeyVault(...)`)로 옮긴다 | — | `deploy/prepare_dev_slot.sh`(슬롯 간 설정 복사) |
| SEC-03 | 서비스 간 인증은 관리 ID(키 없음) | App Service 시스템 할당 관리 ID → ACR `AcrPull`(이미지 당김), Azure OpenAI 는 연결할 때만(`AOAI_NAME` 을 주고 배포할 때) `Cognitive Services OpenAI User`(키리스) — **지금 PROD 는 미연결(llm_mode mock)** | 배포 스크립트가 역할 부여 | `deploy/azure_deploy.sh:31-41`, `deploy/prepare_dev_slot.sh:11`(acrUseManagedIdentityCreds) |
| SEC-04 | CI/CD 는 비밀번호 없이 | GitHub Actions → Azure 는 OIDC 연동 자격(Entra 앱 `gh-dsv-deploy`), 저장된 클라이언트 비밀 없음 | 연동 자격 subject 를 이 저장소·환경으로 한정 | `.github/workflows/ci.yml`, 런북 Deployment 절 |
| SEC-05 | 최소 권한 | CD 의 Entra 앱은 `rg-dsv20733` 한 곳에만 Contributor. 앱 관리 ID 는 AcrPull 만. 에이전트(Claude Code)는 클라우드 리소스 생성·삭제를 하지 않는다(CLAUDE.md, `az group delete` deny) | 역할 범위 · permissions deny · 파괴 명령 훅 | `.claude/settings.json`, `.claude/hooks/guard_destructive.py` |
| SEC-06 | 개인정보 최소 수집 | 별명(≤20자)만 받는다. 질문은 PII 를 가린 뒤 처리, 사진은 메모리에서만, 걸음·지킴이 기록은 기기 안(localStorage) | 코드 | `app/pii.py`, API 명세 원칙 줄, AC-H8 |
| SEC-07 | 개인정보가 주소·기록에 남지 않게 | 질문은 POST 본문만(GET 405), 접속 기록에서 `?` 뒤 가림 | 코드 + 테스트 | `app/main.py` NoQueryInAccessLog, AC-PV |
| SEC-08 | 출력 안전(사기 대본 오용·겁주기) | 실제 번호·계좌·URL·실존 기업명·겁주는 말이 나가지 않게 차단 | 코드 훅(결정적) + CI eval gate(유출 0) | `app/guard.py`, `evals/run_eval.py --gate` |
| SEC-09 | 프롬프트 인젝션 | 라우터가 인젝션 문장을 거절하고 서브에이전트를 부르지 않음 | 코드 | `app/helper.py` INJECTION, AC-H2 |
| SEC-10 | 운영자 질의(NL2SQL) 안전 | SELECT만·허용 표·시스템 표 거부·LIMIT 100·읽기 전용 연결·2초 | 코드 | `app/nl2sql.py` validate·execute·check_sql |
| SEC-11 | 개발 도구 권한 | 문서 MCP(filesystem)는 읽기 전용 — 쓰기 툴 6종 deny | permissions deny | `.claude/settings.json`, `.mcp.json`(로컬) |
| SEC-12 | 고영향 AI 사전 점검 | 고영향 아님 판단(결정하지 않고 공식 기관으로 연결) + 재검토 조건 4가지 | 문서 게이트 | `sdd/04_verify/01_feature/ai_impact_assessment.md` 2절 |
| SEC-13 | 발표 뒤 리소스·자격 정리 | 정리 스크립트와 점검표 준비(실행은 사람) — Entra 앱·GitHub 비밀·리소스 그룹·RG 밖 Log Analytics 포함 | 사람이 실행 | `deploy/teardown_azure.sh`, `sdd/05_operate/03_teardown.md` |
