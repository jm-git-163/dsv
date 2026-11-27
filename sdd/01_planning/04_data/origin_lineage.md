# Origin & Lineage · Datasheet

## Origin (어디서 왔나)
| 데이터 | 출처 | 이용 조건 | 개인정보 |
|---|---|---|---|
| phishing_cases.jsonl (26) | 금감원·경찰청·KISA 공식 경보·보도 | 공공기관 공개 자료 — 사람이 요약·재구성(원문 복제 없음) | 없음(데이터 게이트) |
| guides.jsonl (30) | 제조사 도움말, 공식 누리집, 보도 | 요약·단계화(원문 복제 없음), 항목마다 source·date | 없음(PII 게이트, 공식 번호만) |
| scenarios.json (10장면 × 2~4단계) | 금감원 소비자경보(2026.11.12 주민센터, 카드배송 사칭, 2026.10.6 대출빙자, 2026-3호 불법 리딩방), 경찰청 메신저피싱 안내, 제주경찰청 발표(2026.7 기관사칭), 국민건강보험공단 사칭 주의, 금감원·경찰청 가족 사칭 합의금 안내, AI 딥보이스·가수 사칭 보도 | 수법만 재구성한 연습 대본(실제 번호·계좌·URL·실존 기업 없음, ADR-003) | 없음 |
| lessons.json (5과정 35강 + 문자 퀴즈 39개, 진짜 17) | 금융위·금감원 보이스피싱 10계명(2026.2.10), 경찰청·KISA 안내, 제조사 공통 사용법, AI 기본법 보도 등(강의마다 source·date) | 요약·단계화, review_by 2027-02-28 | 없음(가짜 문자에 실제 번호·주소 금지, AC-L4) |
| health.json (절기 시각 2026·27년 48개·무료 접종 2종) | 한국천문연구원 절기 시각, 질병관리청 보도참고자료(2026.10.2), 기상청 특보 기준, 환경부 미세먼지 예보 등급 | 공공 기준값 인용, review_by 2027-02-28 | 없음(위치는 브라우저 안에서만) |
| public_info.json (혜택 16종 + 공식 안내서 6종) | 보건복지부·복지로·금감원·과기정통부·중앙치매센터 등 공식 안내(항목마다 source·checked·valid_until) | 공공 안내 요약, review_by 2027-02-28 | 없음(공식 대표번호만) |
| 복지 서비스 자동 수집 (<data>/raw·gold/welfare) | 공공데이터포털 '한국사회보장정보원_중앙부처복지서비스' Open API(65세) | 공공데이터포털 이용허락범위 제한 없음 — 공식 API만(웹페이지 긁지 않음) | 없음(제도 정보만) |
| sql_catalog.json (질의 10) · evals/*.jsonl | 직접 작성(평가셋 일부는 검수관·규칙을 안 본 에이전트 작성 — 파일 note 에 표시) | 저장소 안 | 없음 |
| play.db | 앱 사용 로그(별명·선택 라벨만) | 서버 안(/home/data) | 실명·연락처 저장 안 함 |

## Processing (어떻게 가공했나)
- 사람이 정리한 자료: `tools/build_lessons.py` · `tools/build_health.py` · `tools/build_public.py` → `python -m app.pipeline` 이 스키마·중복·카테고리·PII·차단 훅을 검사해 `data/gold/` 로.
- 데이터 게이트(`tools/data_gate.py`): 계약 위반이면 exit 1 → CI 에서 배포가 멈춘다.
- 자동 수집(`app/collect_welfare.py`): 브론즈(받은 XML 그대로, 날짜별) → 실버(필수 칸·공백·servId 중복·복지로 링크만, 버린 줄은 이유와 함께 dropped) → 골드(원자적 쓰기, 실패·빈 결과면 이전 골드 유지). 지수 백오프 3회 → 서킷(3회·60초).
- 상충 검사(`app/conflict.py`): 골드와 정리한 혜택 카드의 같은 제도 금액·나이·문의 번호가 겹치지 않으면 양쪽 값·출처·날짜를 골드 `conflicts` 와 `<data>/logs/conflicts.jsonl` 에 남긴다.

## Lineage (어디로 흘러가나)
- `data/gold/manifest.json`: 빌드 시각·건수·제외 사유. 원문을 갱신하면 date 필드와 함께 교체한다.
- 골드 → 화면/API: guides·chunks → AI 비서·사기범 근거(`app/kb.py`·`app/rag.py`) · lessons → `/api/learn` · health → `/api/health/today` · public_info → `/api/public` · welfare 골드 → `/api/welfare/latest`(raw_sha256 앞 16자로 원본 추적).
- 평가: `evals/run_eval.py` → `evals/results.md`·`results.json`(CI eval gate).

## Known Limitations (알려진 한계)
- 소규모·한국어 전용, 서울 중심 서비스(120 동행콜택시) 포함.
- 사람이 정리한 자료는 review_by(2027-02-28) 전에 다시 확인해야 한다(지나면 화면에 '예전 기준' 경고, AC-P2).
- 평가셋이 작고 직접 만든 것이 많다(결과표에 n·95% CI·'낙관적' 표시). 실제 어르신 사용 데이터는 아직 없다.
- 계층 청킹(부모-자식 조각, 대조표 #76)은 쓰지 않는다: 안내 카드 30장이 한 장에 한 주제이고 길이가 가운데값 573자·최대 874자(2026-11-27 `data/gold/guides.json` 측정)라 카드 한 장이 곧 한 조각이다. 긴 문서(수천 자 이상)가 코퍼스에 들어오면 다시 검토.
- 자동 수집은 인증키(DATA_GO_KR_API_KEY)가 있어야 돌고, 지금 운영 서버에는 키가 없다.
