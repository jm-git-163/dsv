# 02_plan — 작업 분할 (비중첩)
## 목표
11/26 발표 전 AC 전부 PASS + Azure DEV/PROD 배포
## 작업
- T1 도우미 coordinator·서브에이전트·SSE (app/helper.py, app/main.py) — AC-H1~H10
- T2 도움말 코퍼스·RAG 고도화 (data/raw/guides.jsonl, app/kb.py) — AC-H4·H5
- T3 사기 시나리오 4종(v28 에서 10장면으로 늘림)·감독 추천 (data/scenarios.json, app/agents.py) — AC-S1·S2
- T4 UI: 물어보세요·말벗·복실이·3D 마을 (static/*)
- T5 하네스·CI·인프라·거버넌스 문서
## 수용 기준
`python proof/run_proof.py` PASS, evals/results.md 기준 충족
## 의존성
T2 → T1, T3 독립, T4는 T1 API 확정 후
## 위험
3D 성능, LLM 미연결 시 말벗 단조로움(대체 응답)

## v16~v17 추가 작업 (2026-11-24)
- T6 통합 카드 인덱스(BM25+2-gram+벡터 RRF)·A2UI 답변 부품 (app/cards.py, static/app.js) — AC-R1·R2
- T7 공공정보 유효기간·주민센터 지도 연결 (tools/build_public.py, app/learn.py) — AC-P2
- T8 몸 풀기·걷기, 절기 요리 놀이 (static/app.js) — AC-M1·C1
- T9 홈 개편(오늘의 추천·4묶음)·접근성 검수 (static/*, tools/ux_audit.py) — AC-HP·AC-01
- T10 E2E 증빙을 레포로 이관(proof/e2e, run_e2e.py) — 포트폴리오 패키지 #2·#3
- T11 일레븐랩스 목소리 자동 선택·진단, 모르는 번호 '받지 않기' 정답화, 택시 실제 앱 흐름 12단계 재현 — AC-V1·S3·T2
- T12 힉스필드 장면 10장·복실이 4포즈, Suno 배경음악 2곡·펫 소리 3종, CC0 효과음, 밥 주기 연출 — AC-PF·AU
- T13 v20: 카카오 공유 진단·고치는 순서, 음량 3종, 반려동물 15종 3D·장면 8장(힉스필드), 첫 화면 2.5MB(3D 지연 로딩), 상용 품질 점검 14항목 — AC-K4·VOL·PA·SC·QA
- T14 v21: 유튜브 2편 반영 — 영상 기법(디졸브·달리 인·아이리스·랙 포커스+셀렉티브 컬러·인서트 숏)을 UI 움직임에, 에이전트 운영 교훈(중복 실행 방지·허위 완료 금지·사람 확인)을 연습·문자 퀴즈에 — AC-CN·FL·MO
- T15 v22: 리서치 기반 공백 분석(needs_gap_v22.md) → 안심 송금·병원 키오스크·내 돈 지킴이·강의 3강(+모바일 신분증 갱신) — AC-BK·HK·GD

## v24 (2026-11-25)
- [x] T16 안심이 TV 7편 영상화: NotebookLM 글자 없는 콘티(47장면) → tools/make_episode.py 모션그래픽·큰 자막·BGM·효과음 → tvVideo 플레이어(10초 뒤로·천천히·큰 자막, 실패 시 슬라이드 대체) · E2E s39, s24 갱신
- [ ] T17 ElevenLabs 내레이션 47개 생성 후 재렌더(서버 재시작 필요) → `python3 tools/make_episode.py sdd/05_media/ep_*` → `tools/sync_tv_durations.py`
- [x] T18 펫 컷아웃(60장) 연결: 숨쉬기·살랑·점프 모션, 그림자, 움직이는 구름·풀잎 배경(움직임 줄이기 존중)
- [x] T19 꿈결 산책(시니어 꿈결 스텝): 자동 걷기·한 번 눌러 폴짝·실패 없음·쉼터 3곳(O/X·제자리 걷기 10번·겨울 건강)·완주 보상(별·걷기 5분·돌보기) · E2E s40
