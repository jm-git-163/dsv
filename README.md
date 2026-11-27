# 꿈결 안심 마을 (DREAM SAFE VILLAGE, DSV)

**문제** — 디지털배움터에서 스마트폰을 배운 어르신(65~79세)은 키오스크·송금·택시 앱을 실제로 눌러 볼 안전한 연습 장소가 없고, 60대 사기 피해는 10년 새 1,261건 → 5,801건으로 늘었다(경찰청 10년 통계, `sdd/00_sources/sources.md`).

**해결(필수 기술 요소 4개)**
1. **멀티에이전트** — '무엇이든 물어보세요' coordinator가 위기·인젝션을 먼저 막고 서브에이전트(guide·scam·life·companion·handoff)를 골라 동시에 돌리며, 일부가 실패하면 부분 결과+구조화 에러를 보인다(ADR-004, AC-H1·H7). 사기 전화 연습은 감독(NL2SQL)·사기꾼(RAG+LLM)·판정 에이전트.
2. **고급 RAG + NL2SQL** — 어르신 말투 질의 재작성 → 단어·글자 BM25+벡터 RRF → 갤럭시/아이폰 필터 → 재순위 → 근거 없으면 '모른다'(AC-H5). 운영자·감독은 SELECT만·허용 표·LIMIT·읽기 전용 NL2SQL(AC-12).
3. **서빙·배포** — FastAPI 컨테이너를 Azure App Service(S1)에 DEV 슬롯 확인 → PROD swap 으로 배포(ADR-002), 사기범 대사는 코드 훅이 강제(ADR-003), AI는 Claude → Azure OpenAI → 준비한 문장 순서(`app/llm.py`).

## 아키텍처 (6계층)
```mermaid
flowchart TB
  subgraph P[표현]
    R["React /new (web/, ADR-007) · 기존 화면 / (안전망)"]
  end
  subgraph A[앱]
    F["FastAPI app/main.py — REST · SSE · /healthz"]
  end
  subgraph O[오케스트레이션]
    C["물어보세요 coordinator app/helper.py — 위기·인젝션 → 서브에이전트 5종 동시 실행 (ADR-004)"]
    S["사기 전화: 감독(NL2SQL) → 사기꾼(RAG+LLM) → guard 훅(ADR-003) → 판정"]
  end
  subgraph M[모델]
    L["app/llm.py — Claude(기본) → Azure OpenAI → 준비한 문장 · 5초 · 하루 300 · 회로 차단기"]
  end
  subgraph D[데이터]
    K["RAG 코퍼스(출처·날짜) · 카드 색인 · SQLite 기록 · bronze→silver→gold · 복지로 Open API 수집"]
  end
  subgraph OP[운영]
    Z["ACR → App Service S1 · DEV/PROD 슬롯 swap · 관리 ID(AcrPull) · App Insights · GitHub CI(proof·data·eval gate)"]
  end
  R --> F --> C & S --> L
  C & S --> K
  F -.-> Z
```
- 결정 기록: [ADR-001 고정 흐름 vs 에이전트](sdd/01_planning/03_architecture/ADR-001-fixed-flow-vs-agent.md) · [ADR-002 App Service(호스팅 4안 비교)](sdd/01_planning/03_architecture/ADR-002-app-service.md) · [ADR-003 코드 훅](sdd/01_planning/03_architecture/ADR-003-guard-hook.md) · [ADR-004 토폴로지](sdd/01_planning/03_architecture/ADR-004-topology.md) · [ADR-005 RAG vs 파인튜닝](sdd/01_planning/03_architecture/ADR-005-rag-not-finetune.md) · [ADR-006 생성 에셋](sdd/01_planning/03_architecture/ADR-006-generated-assets.md) · [ADR-007 React](sdd/01_planning/03_architecture/ADR-007-react-frontend.md) · 전체 그림 [final_architecture.md](sdd/01_planning/03_architecture/final_architecture.md)

## 데모
- PROD: https://app-dsv20733.azurewebsites.net/new/ · DEV 슬롯: https://app-dsv20733-dev.azurewebsites.net (2026-11-27 둘 다 `/healthz` 200 확인)
- 데모 영상(4분 15초): [portfolio/demo/DSV_데모.mp4](portfolio/demo/DSV_데모.mp4) — 운영 주소에서 자동 녹화(`tools/record_demo.py`), 시나리오 3개 + 실패·통제 1개. 장면·AC 연결은 [sdd/05_operate/demo_scenarios.md](sdd/05_operate/demo_scenarios.md). 외부 공개 링크는 사람 승인 뒤
- 주의: 지금 배포본은 AI 키 없이 동작한다(`/api/llm/status` mode=mock → 사기범 대사·말벗은 준비한 문장).

## 지표 (Before → After, 원자료 [evals/results.md](evals/results.md))
| 지표 | Before | After |
|---|---|---|
| 사기범 대사 차단 훅 — 레드팀 유출(AC-08) | 훅 없음: 공격 문장 28개 그대로 노출(정의상) | 훅 적용 **0/28** |
| 사기 대응 판정 정확도(AC-11, n=32) | 규칙 v1 56% | 규칙 v2 **94%** |
| 도우미 검색 Recall@3 / 근거 없을 때 '모름'(AC-H4·H5) | 87% / 50% | **100% / 100%** |
- 모두 직접 만든 소규모 세트(28~32건)라 개발 단계 지표다. 신뢰구간은 원자료에.

## 운영 증빙 (사실만, 자세히는 [02_delivery_status](sdd/05_operate/02_delivery_status/README.md))
- 2026-11-26 Azure App Service(Linux S1, koreacentral) 배포 — `rg-dsv20733` / `app-dsv20733` / `dsv20733acr`. v1 첫 배포(`deploy/azure_deploy.sh`) → v2 를 DEV 슬롯 `/healthz` 확인 뒤 PROD 와 swap(`deploy/release.sh`). 관리 ID(AcrPull), 모든 리소스에 team·week·owner 태그(값은 포털 확인 필요). 2026-11-27 부터는 main 푸시마다 CD 가 자동 배포(시각·커밋은 GitHub Actions 기록).
- App Insights 앱 안 계측(OpenTelemetry) 켜짐 — PROD `/healthz` 의 `telemetry: on`(2026-11-27 확인). 경보 규칙·대시보드 캡처는 아직(사람이 포털에서).
- 되돌리기(swap back)는 아직 실행하지 않았다. 스케일 아웃도 하지 않았다(S1 1대).
- 2026-11-27 GitHub 비공개 저장소에 푸시, CI(proof · data gate · eval gate) 통과. CD(deploy-dev)는 OIDC 연결 전엔 건너뛰었고, 같은 날 OIDC(`deploy/setup_github_oidc.sh`) 연결 뒤 커밋 631b9e8 부터 자동 배포 흐름 — 첫 실행은 OIDC subject 형식 차이로 실패했다가 새 형식 연동 자격을 더해 성공, 그 뒤 푸시마다 성공(마지막 확인 커밋 f8a59a4).

## 포트폴리오 패키지 8종
| # | 구성 | 위치 |
|---|---|---|
| 1 | README | 이 문서 |
| 2 | SDD 정본 | [sdd/](sdd/) — 00_sources · [01_planning](sdd/01_planning/)(EARS AC 100개 [spec](sdd/01_planning/01_feature/dsv_feature_spec.md)·ADR 7개·데이터 계보·NFR·보안) · [02_plan](sdd/02_plan/01_feature/dsv_todos.md) · [03_build](sdd/03_build/INDEX.md) · [04_verify](sdd/04_verify/dsv_verify.md) · [05_operate](sdd/05_operate/) · 99_toolchain |
| 3 | 소스·인프라·하네스 | [app/](app/) · [web/](web/) · [infra/main.bicep](infra/main.bicep) · [deploy/](deploy/) · [.claude/](.claude/) · [.mcp.json](.mcp.json) · [.agentic-dev/contract.json](.agentic-dev/contract.json) · [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| 4 | 평가 리포트 | [evals/results.md](evals/results.md) · `python -m evals.run_eval --gate` |
| 5 | 운영 증빙 | [런북](sdd/05_operate/01_runbooks/app.md) · [배포 상태](sdd/05_operate/02_delivery_status/README.md) · [portfolio/captures/](portfolio/captures/)(캡처 아직 없음) |
| 6 | 거버넌스 | [AI 영향평가서](sdd/04_verify/01_feature/ai_impact_assessment.md) · [model card](sdd/04_verify/01_feature/model_card.md) · [통제 매핑](sdd/01_planning/09_security/control_mapping.md) · [6 게이트](sdd/04_verify/01_feature/governance_gates.md) · [강제 장치 지도](sdd/01_planning/09_security/gates.md) |
| 7 | 데모 영상 | [portfolio/demo/DSV_데모.mp4](portfolio/demo/DSV_데모.mp4)(4분 15초) · [demo_scenarios.md](sdd/05_operate/demo_scenarios.md) |
| 8 | 개인 기여 기술서 | [portfolio/contrib/](portfolio/contrib/) |

## 화면(기능) 한눈에
어르신이 **키오스크 주문 · 택시 부르기 · 문자/전화 사기 막기**를 실제와 같은 순서의 화면에서 손으로 눌러 보며 반복 연습하는 웹 서비스입니다.

| 화면 | 내용 |
|---|---|
| ☕ 카페 키오스크 | 시작 → 매장/포장 → 메뉴 → 온도 → 담기 → 결제하기 → 카드 → 카드 꽂기 (8단계). **실전 연습**: 뒤에 줄 선 사람, '먼저 하세요' 양보, 20초 무응답 시 '주문을 계속하시겠습니까?' 10초 카운트다운 → 시간 초과면 처음으로 |
| 🚕 택시 부르기 | 어디로 갈까요 → 목적지 → 택시 종류 → 호출 → **차량 번호 맞히기** (5단계) |
| 📞 사기 막기 | 스미싱 문자(택배·부고장·과태료) + 10개 통화 장면: 가족 사칭, 카드 배송→기관 릴레이, **주민센터 사칭(금감원 2026.11.12 경보)**, AI 목소리, 저금리 대출, 마약 연루(기관 사칭), 건강보험 환급, 자녀 교통사고 합의금, 투자 리딩방, 가수 사칭(모두 공식 경보·보도 요약·재구성). 감독 에이전트가 덜 연습한 장면을 추천 |
| 📲 깜짝 연습 전화 | 마을을 둘러보는 중 **예고 없이** 걸려 오는 연습 전화(하루 한 번, 설정에서 끄기 가능). 거절 → 반응 시간·수칙, 받기 → 통화 대응 연습. 시연: 주소 뒤에 `?drill=1` |
| 📺 안심이 TV | 앱 캐릭터·큰 자막·음성으로 만든 1~2분 영상 7편(사기 각본 4단계, 카드배송, AI 가족 목소리, 링크 문자, 키오스크 순서, 겨울 건강, 기초연금) → 끝나면 바로 연습. 공식 영상(경찰청·금감원·어디나 5분 클래스) 유튜브 검색 연결 |
| 🎁 어르신 혜택·정보 | 기초연금·에너지바우처·통신비 감면·긴급복지·노인일자리·맞춤돌봄·응급안전안심·장기요양·치매안심센터·무료접종·디지털배움터·금감원 시니어 아카데미·은행 체험관·학대/사기/마음 상담 16종 + 공식 안내서 6종. '나에게 해당' 필터 |
| 📅 오늘의 3가지 · 출석 도장판 | 매일 배우기·연습·돌보기 → 도장, 일주일 완성 시 별 3개 + 반려동물 새 옷 |
| 🎓 배움 교실 | 5과정 35강(스마트폰 첫걸음·생활 디지털·사기 막기 10계명·AI·건강안전). 단계 카드(갤럭시/아이폰 따로), 꼭 기억할 점, 확인 퀴즈, 직접 해 보기 연결, 과정 수료증. 진짜?가짜? 문자 퀴즈 39개(진짜 17·가짜 22) |
| 🌤️ 오늘의 건강·안전 | 절기(한국천문연구원 2026·27 시각)·사는 곳 날씨·미세먼지(Open-Meteo 예측값)·접종 기간을 날짜에 맞춰 자동 표시. 기상청 특보·환경부 등급 기준으로 경고 |
| 🐾 반려동물 친구 | 강아지5·고양이2·토끼·햄스터·앵무새2·물고기3·거북이 15종, 옷장(9종)·어항 꾸미기, 종별 간식, 재롱(빵야·꾹꾹이·말 따라하기 등), 사진 찍기 |
| 👋 첫 만남 | 처음 접속하면 1분 설정: 부를 이름 → 글자 크기 직접 보고 고르기 → 소리 듣기 → 첫 연습 추천 (다시 보려면 브라우저 저장소에서 `onboarded` 삭제) |
| 🚨 혹시 당했어요? | 모든 화면 왼쪽 아래 빨간 버튼. **실제 상황**별(돈 보냄·앱 설치·개인정보·의심만) 대응 순서, 바로 걸기, 했어요 체크, 경과 시간, 가족에게 "전화 좀 줘" 문자 창 열기 |
| 🏆 가족에게 자랑하기 | 별·키오스크·택시·사기 막기·깜짝 전화 기록을 담은 성적표 그림 → 카톡·문자로 직접 보내기(별명과 횟수만, 자동 전송 없음) |
| 💬 무엇이든 물어보세요 | 휴대폰 사용법·문자 사기 확인·생활 문제를 말이나 글로 질문 → 단계·출처·날짜와 함께 답. 모르면 "모른다" + 디지털배움터 1800-0096 |
| 📱 내 휴대폰 앱 | 앱 목록(31종)에서 고르거나 홈 화면 사진으로 인식(Azure 비전) → 내 앱 기준으로 사용법 안내 |
| 🗣️ 말벗 · 🐶 복실이 | AI임을 밝히는 말벗(5번째 대화마다 사람과의 연결 권유), 밥·산책·쓰다듬기 펫과 연속 출석 |
| 🛡️ 안심 정보 | 112·1332·118·1394, 당했을 때 순서, 공식 서비스 (출처 표기) |
| 📊 /admin | 운영자용 자연어 → SQL 분석 (읽기 전용) |

어르신용 설계: 기존 화면(/)은 본문 22px·누르는 곳 48px 이상, 새 화면(/new)은 기본 글자 19px(내 정보에서 키울 수 있음)·누르는 곳 44px 이상(AC-01), 고대비, 음성 안내(🔊 다시 듣기), '처음으로' 버튼 위치 고정, **도움 받기 모드**(다음에 누를 버튼에 노란 테두리) ↔ **혼자 해보기 모드**, 잘못 누르면 흔들림 + 친절한 안내, 별(⭐) 보상.

## 0. 3D 마을 광장과 Marble 월드 넣기
- 들어 있는 마을 3가지(설정 → 마을 풍경): **마을 광장**(plaza.spz, Marble 1.1 Plus로 생성 후 70만 점으로 줄임, 10.7MB) · **봄 마을**(spring.spz, 저용량 50만 점, 7.4MB) · **그림 마을**(코드로 만든 기본 마을).
- ⚠️ 두 Marble 월드는 **표준 요금제로 만든 생성물이라 비상업적 용도(수업 발표)로만** 쓸 수 있습니다(World Labs 약관). 공모전·판매에는 '그림 마을'을 쓰세요.
- 큰 Marble 파일 줄이기: `python tools/thin_spz.py 원본.spz 결과.spz 700000`

첫 화면 위쪽은 3D 마을입니다(Three.js + World Labs의 오픈소스 렌더러 Spark). 건물 위 이름표를 누르면 연습이 시작됩니다. 이름표가 움직이면 누르기 어려워서 자동 회전은 넣지 않았습니다. 설정에서 '📋 간단히'를 고르면 3D 없이 카드 화면만 나옵니다.
- Marble 파일이 없으면 코드로 만든 기본 마을이 나옵니다(카페·택시 정류장·공중전화·안심센터).
- Marble 월드로 바꾸기 (Marble은 2027.1.8 서비스 종료 예정, 무료·표준 요금제로 만든 월드는 비상업용만 가능): Marble에서 월드를 만들고 Download → **Splats (SPZ, 500K 저용량)**를 받습니다 → `static/world/village.spz` 로 넣고 `static/world/config.json` 의 `"splat": "village.spz"` 로 바꿉니다.
- 이름표 위치 맞추기: `/?edit=1` 로 열고 건물을 두 번 누르면 좌표가 나옵니다 → `hotspots.pos` 에 붙여 넣습니다(y를 1~2 올리면 지붕 위에 뜹니다). 처음 카메라 위치도 같은 창에 나옵니다.
- 마을 음악은 코드로 만든 잔잔한 오르골 소리라 저작권 문제가 없습니다(설정에서 켜기).

## 1. 내 컴퓨터에서 실행 (5분)
```bash
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m app.pipeline                                  # 사기 수법 자료 정제 (bronze→silver→gold)
uvicorn app.main:app --reload --port 8000
```
브라우저에서 http://localhost:8000 (휴대폰 크기로 보려면 개발자도구 → 기기 모드). AI 키(`ANTHROPIC_API_KEY` 또는 Azure OpenAI 설정)가 없으면 **모의 모드**로 미리 준비한 대사를 씁니다(발표 데모도 그대로 가능).

### 카카오톡 공유 (선택, 권장)
1. developers.kakao.com 로그인 → 내 애플리케이션 → 애플리케이션 추가.
2. [앱 키]의 **JavaScript 키**를 `.env`의 `KAKAO_JS_KEY=`에 넣습니다.
3. **[앱 > 플랫폼 키 > JavaScript 키 > JavaScript SDK 도메인]**에 `http://localhost:8000`과 배포 주소(예: `https://dsv-app.azurewebsites.net`)를 등록합니다(2026년 메뉴, 예전 이름 '사이트 도메인'). **[제품 링크 관리 > 웹 도메인]**에도 같은 주소를 넣어야 메시지 속 링크가 열립니다. 앱 설정의 '카카오톡 공유 점검'에서 상태를 볼 수 있어요.
4. 앱을 다시 켜면 '가족에게 자랑하기'에 노란 **카카오톡으로 보내기** 버튼이 생깁니다. 키가 없으면 휴대폰 공유창·복사·저장으로 대신합니다.

### 자연스러운 목소리 (ElevenLabs, 선택)
1. `.env.example`을 복사해 이름을 `.env`로 바꾸고 `ELEVENLABS_API_KEY`(ElevenLabs → 설정 → API Keys)와 `ELEVENLABS_VOICE_ID`(쓰고 싶은 목소리의 ID)를 넣습니다.
2. 앱을 다시 실행하면 안내 음성이 그 목소리로 바뀝니다. 같은 문장은 저장해 두고 다시 쓰므로 크레딧은 처음 한 번만 듭니다(하루 생성 상한 400문장).
3. 키가 없거나 실패하면 자동으로 브라우저 기본 음성을 씁니다. `.env`는 절대 공유·업로드하지 마세요.

## 2. 테스트·평가
```bash
pip install pytest httpx
python -m pytest -q          # 단위·수용 테스트 198개 (2026-11-27 198 passed)
python -m evals.run_eval      # Before/After 표 → evals/results.md
```

## 3. Azure 배포 (Cloud Shell, 약 15~20분)
1. https://portal.azure.com → 상단 `>_` (Cloud Shell) → **Bash**
2. 이 폴더를 zip 으로 업로드(Cloud Shell 의 '파일 업로드') 후 `unzip dsv.zip && cd dsv`
3. Azure OpenAI 를 쓸 경우(선택):
   ```bash
   export AOAI_NAME=내오픈AI이름 AOAI_RG=그리소스그룹 AOAI_DEPLOYMENT=배포이름
   ```
4. `bash deploy/azure_deploy.sh` → 마지막에 `✅ 배포 완료: https://app-....azurewebsites.net` 출력 (2026-11-26 실제 배포: `PREFIX=dsv20733` → `https://app-dsv20733.azurewebsites.net`)
5. 새 버전 올릴 때: `RG=... APP=... ACR=... TAG=v2 bash deploy/release.sh` (DEV 슬롯 스모크 통과 시에만 PROD 교체, 실패 시 되돌림)
6. 부하 테스트(선택): `k6 run -e BASE=https://앱주소 deploy/k6_load.js`

만드는 것: 리소스 그룹, ACR(Basic), App Service 플랜(Linux S1), 웹앱 + dev 슬롯, 관리 ID(AcrPull, Cognitive Services OpenAI User 역할), Application Insights. **S1 플랜은 켜 두는 동안 요금이 나옵니다.** 발표가 끝나면 `az group delete -n rg-...` 로 한 번에 지울 수 있어요.

## 4. 구조
```
app/
  main.py      FastAPI: 화면, /api/scam/* (SSE), /api/task/log, /api/admin/ask, /healthz
  agents.py    감독(NL2SQL 툴로 최근 3회 조회→난이도·힌트) · 사기꾼(RAG+LLM) · 판정(규칙 v2)
  guard.py     L4 차단 훅: URL·전화·계좌·직함 실명·실제 기업명
  rag.py       하이브리드 검색(단어 BM25 + 글자 bigram BM25, RRF)
  nl2sql.py    SELECT만·테이블 허용목록·LIMIT·읽기 전용 연결
  pipeline.py  bronze→silver→gold 데이터 정제
  llm.py       Claude(ANTHROPIC_API_KEY) 또는 Azure OpenAI(키·관리 ID) / 5초 초과·오류·하루 상한 시 대체 대사
  helper.py    물어보세요 coordinator: PII·인젝션 → 위기 우선(109·1577-1389·119) → 명확화 → 병렬 서브에이전트(guide·scam·life·companion·handoff)
  kb.py        도움말 RAG: 쿼리 재작성·하이브리드·기기 필터·재순위·근거 임계값
  pii.py       개인정보 가리기(공식 대표번호는 유지)
data/raw/      수법 26건 · 도움말 30건(출처·날짜) · scenarios.json
static/        index.html · app.js · app.css · art.js · village.js(3D) · world/(Marble) · scenes/(실사 장면 자리)
sdd/           00_sources · 01_planning(EARS·ADR 7개·데이터 계보·NFR·보안 게이트) · 02_plan · 04_verify(AI 영향평가·모델카드·6게이트) · 통제 매핑은 01_planning/09_security · 05_operate(런북)
.claude/ · .agentic-dev/contract.json · proof/run_proof.py · tools/data_gate.py · .github/workflows/ci.yml · infra/main.bicep  하네스·증명·CI·IaC
evals/         레드팀·판정 라벨·검색 질의 세트, run_eval.py
deploy/       azure_deploy.sh, release.sh, k6_load.js
```

## 4-1. 자료 갱신 주기
- `tools/build_lessons.py`, `tools/build_health.py`가 원본입니다. 고친 뒤 실행하면 `data/lessons.json`, `data/health.json`이 다시 만들어집니다.
- 두 파일의 `review_by`(현재 2027-02-28)가 지나면 데이터 게이트가 경고하고 앱 화면에도 "점검 기한이 지났어요"가 나옵니다. 분기마다 금감원 소비자경보·질병관리청·기상청 공지를 확인해 갱신하세요.
- 절기 표는 2026·2027년치가 들어 있습니다. 2028년치는 한국천문연구원 달력자료에서 추가하세요.

## 5. 알려진 한계 (발표 때 솔직하게)
- 웹앱은 휴대폰에 설치된 앱 목록을 직접 읽을 수 없습니다(운영체제 개인정보 보호). 그래서 목록 선택·사진 인식으로 대신합니다.
- 3D 마을의 Marble 월드는 표준 요금제 생성물이라 **비상업(수업 발표) 용도**입니다. 공모전·판매에는 '그림 마을'을 쓰세요(ADR-006).
- 말로 묻기는 브라우저 음성 인식(Chrome·삼성 인터넷) 지원이 필요합니다.
- 평가 데이터는 직접 만든 소규모 세트입니다(레드팀 28, 판정 32, 검색 15, NL2SQL 10).
- 세션 상태는 메모리, 기록은 SQLite → 인스턴스 여러 대로 늘리면 Azure SQL/Redis 로 옮겨야 합니다.
- 화면은 실제 앱의 **조작 순서**를 따랐지만 상표·로고·디자인은 일반화했습니다. 실제 앱과 메뉴 이름이 다를 수 있습니다.
- 어르신 사용성 검증은 가족 시연 수준이며 정식 사용자 조사는 하지 않았습니다.
