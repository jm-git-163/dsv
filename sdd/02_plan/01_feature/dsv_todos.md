# DSV todos — 작업 분할(비중첩)

> 1주 3차시 p.12 todos 5섹션 형식. 한 도메인 = 한 파일(날짜 사본 금지). 상태 전이 planned → active → done. T번호는 개인 기여 기술서(`portfolio/contrib/`)와 같은 번호다.

## Domain Summary
- Domain: DSV(꿈결 안심 마을) — 어르신 생활 디지털 연습·사기 예방 연습·생활 도우미
- Owner: 1인 개발자(PM·데이터·AI·백엔드 역할 겸임, 역할 ↔ role agent 짝은 `PROJECT_CHARTER.md` 역할 절) · Status: active
- 정본 링크: spec `sdd/01_planning/01_feature/dsv_feature_spec.md` · ADR `sdd/01_planning/03_architecture/` · 검증 `sdd/04_verify/dsv_verify.md` · 런북 `sdd/05_operate/01_runbooks/app.md` · 배포 상태 `sdd/05_operate/02_delivery_status/README.md`

## Feature Items
| 코드 | T번호 · 작업 | 주 파일 | 관련 AC | 상태 |
|---|---|---|---|---|
| DSV-F001 | T1 도우미 coordinator·서브에이전트·SSE | app/helper.py, app/main.py | AC-H1~H10 | done |
| DSV-F002 | T2 도움말 코퍼스·RAG 고도화 | data/raw/guides.jsonl, app/kb.py | AC-H4·H5 | done |
| DSV-F003 | T3 사기 시나리오(4 → v28 10장면)·감독 추천 | data/scenarios.json, app/agents.py | AC-S1·S2·EX·SF | done |
| DSV-F004 | T4 UI: 물어보세요·말벗·복실이·3D 마을 | static/* | AC-U1·3D | done |
| DSV-F005 | T5 하네스·CI·인프라·거버넌스 문서(앱 계측 코드는 커밋 41e2e1d) | .claude/, .github/workflows/ci.yml, infra/, sdd/04_verify/01_feature/ | 6 거버넌스 게이트 | active(AI-Review·Observability 부분) |
| DSV-F006 | T6 통합 카드 인덱스(BM25+2-gram+벡터 RRF)·A2UI 답변 부품 | app/cards.py | AC-R1·R2 | done |
| DSV-F007 | T7 공공정보 유효기간·주민센터 지도 연결 | tools/build_public.py, app/learn.py | AC-P2 | done |
| DSV-F008 | T8 몸 풀기·걷기, 절기 요리 놀이(v30에서 걷기는 만보기로) | web/src/pages/life/Move.tsx, web/src/lib/pedometer.ts | AC-M1·C1·PD | done |
| DSV-F009 | T9 홈 개편·접근성 검수 | tools/ux_audit.py | AC-HP·AC-01 | done |
| DSV-F010 | T10 E2E 증빙을 레포로 이관 | proof/e2e, run_e2e.py | — | done |
| DSV-F011 | T11 일레븐랩스 목소리 자동 선택, '받지 않기' 정답화, 택시 12단계 | app/tts.py | AC-V1·S3·T2 | done |
| DSV-F012 | T12 장면 그림·펫 포즈·배경음악·효과음 | static/scenes, static/audio | AC-PF·AU | done |
| DSV-F013 | T13 카카오 공유 진단·음량 3종·반려동물 15종·상용 품질 점검 | tools/qa_commercial.py | AC-K4·VOL·PA·SC·QA | done |
| DSV-F014 | T14 영상 기법을 UI 움직임에 | static/app.js | AC-CN·FL·MO | done |
| DSV-F015 | T15 안심 송금·병원 키오스크·내 돈 지킴이 | needs_gap_v22.md | AC-BK·HK·GD | done |
| DSV-F016 | T16 안심이 TV 7편 영상화 | tools/make_episode.py | AC-T1 | done |
| DSV-F017 | T17 ElevenLabs 내레이션 47개 생성 후 재렌더 | tools/make_episode.py, tools/sync_tv_durations.py | AC-T1 | planned(키·크레딧 필요) |
| DSV-F018 | T18 펫 컷아웃 60장 연결 | static/pets | AC-PA | done |
| DSV-F019 | T19 꿈결 산책 게임 | static/walkgame.js | AC-PR | done |
| DSV-F020 | T20 화면을 React로 점진 전환 | web/ | AC-LR·TVR·PR·RX·LF·IN·PV·TR | active(`/` 교체·기존 앱 `/classic` 이동은 사람 확인 대기) |
| DSV-F021 | T21 휴대폰 따라 하기(갤럭시·아이폰) | web/src/components/PhoneSim.tsx | AC-PS·DV | done |
| DSV-F022 | T22 꿈결 스텝(3D 게임) 연결 | static/dreamstep/js/dsv.js | AC-GM | done |
| DSV-F023 | T23 카페 심부름(결제 5종 × 돌발 5종) | web/src/pages/kiosk/CafeKiosk.tsx | AC-ER·MS | done |
| DSV-F024 | T24 v30 생활 중심 재정비·만보기·기기 짐작 | web/src/lib/pedometer.ts, web/src/lib/device.ts | AC-LC·PD·DV·M1·EX | done |
| DSV-F025 | T25 오늘의 한마디 | web/src/components/DailySaying.tsx | AC-DS | done |
| DSV-F026 | T26 복지 서비스 자동 수집(공공데이터포털) | app/collect_welfare.py | AC-DC | active(코드·테스트 있음, 배포본 인증키 등록은 사람이 — 확인 필요) |
| DSV-F027 | T27 Azure 배포(v1 → v2 슬롯 swap) | deploy/azure_deploy.sh, deploy/release.sh | AC-10 | active(배포 done, 의도적 되돌리기 1회 planned) |
| DSV-F028 | T28 GitHub 저장소·CI·CD | .github/workflows/ci.yml, deploy/setup_github_oidc.sh, deploy/prepare_dev_slot.sh | AC-10 | done(CI 통과 · CD run 45909294244 재실행 성공 → PROD swap) |

## Acceptance
- [x] `python proof/run_proof.py` PASS(build → data_gate → 단위 테스트 → eval)
- [x] `python -m evals.run_eval --gate` 통과(레드팀 유출 0 · 판정 ≥ 0.90 · 카드 hit@3 ≥ 0.90)
- [x] Azure DEV/PROD 배포 — 2026-11-26 v1 배포, v2 DEV 슬롯 `/healthz` 확인 뒤 swap
- [x] GitHub CI(proof·data gate·eval gate) green — 2026-11-27
- [ ] 의도적 되돌리기(swap back) 1회와 스모크 캡처 — 사람이 Cloud Shell에서
- [ ] 화면 점검 E2E 48개를 한 번에 다시 돌린 기록(지금은 바꾼 화면만 따로 실행)
- [ ] 앱 계측(App Insights) 배포 반영 확인·경보·대시보드 캡처(코드는 커밋 41e2e1d)
- [x] CD(deploy-dev) 성공 1회 — CD 첫 실행 run 45909294244(커밋 631b9e8): 처음엔 azure/login 실패 — 원인: GitHub OIDC 토큰의 subject 가 ID 포함 새 형식(repo:jm-git-163@190200893/dsv@1473752068:environment:dev)이라 등록한 연동 자격(repo:jm-git-163/dsv:environment:dev)과 불일치. 새 형식 연동 자격(github-dev-ids)을 추가하고 실패 잡만 재실행 → **성공**(2026-11-27 08:2x KST): DEV 슬롯 준비 → ACR 빌드 → DEV /healthz 스모크 → PROD swap. 확인: PROD /healthz = {status: ok, telemetry: on}, PROD 번들 = 로컬 최신(index-C1-GUomW.js), DEV 슬롯 = 이전 번들(swap 됨).

## Current Notes
- 의존성: T2 → T1, T3 독립, T4는 T1 API 확정 후. T20(React)은 서버·AI·데이터를 건드리지 않는다(ADR-007).
- 결정·제약: 클라우드 리소스 생성·배포는 사람이 실행(CLAUDE.md). 테스트·E2E는 `DSV_LLM=mock`(진짜 AI 호출 금지). 사기 연습은 '약간만'(v30 사용자 판단 — 같은 사기 이야기 반복·나쁜 습관 우려).
- 위험: 3D 성능(그림 마을로 대체), 배포본이 AI 키 없이 mock 으로 동작 중(2026-11-27 `/api/llm/status` 확인), 평가셋이 작음.

## Latest Verification
- proof: `tmp/proof-results.json` — 2026-11-27 로컬 PROOF PASS(build·data_gate·tests·eval, 단위 테스트 198 PASSED). 이 PC의 `./lab.sh verify` 는 기본 파이썬에 pytest 가 없어 tests FAIL — `sdd/04_verify/dsv_verify.md` Status.
- CD 첫 실행 run 45909294244(커밋 631b9e8): 처음엔 azure/login 실패 — 원인: GitHub OIDC 토큰의 subject 가 ID 포함 새 형식(repo:jm-git-163@190200893/dsv@1473752068:environment:dev)이라 등록한 연동 자격(repo:jm-git-163/dsv:environment:dev)과 불일치. 새 형식 연동 자격(github-dev-ids)을 추가하고 실패 잡만 재실행 → **성공**(2026-11-27 08:2x KST): DEV 슬롯 준비 → ACR 빌드 → DEV /healthz 스모크 → PROD swap. 확인: PROD /healthz = {status: ok, telemetry: on}, PROD 번들 = 로컬 최신(index-C1-GUomW.js), DEV 슬롯 = 이전 번들(swap 됨).
- 배포: PROD·DEV `/healthz` 200(`{"status":"ok","llm_mode":"mock","scenarios":10}`), 2026-11-27 확인.
