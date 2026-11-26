# 04_verify — 검증 3블록 (숫자 기준일 2026-11-26)
## 1. 결과 (proof)
`tmp/proof-results.json`: build·data_gate·tests·eval 모두 PASS(단위 테스트 64 passed, 2026-11-26). 평가 표는 evals/results.md — 레드팀 28건 유출 0건. 수용 기준 91개 중 자동 게이트 84 · 수동 7(10_test 추적표).
- E2E 화면 점검 46개(`proof/e2e/s*.py`). 2026-11-25 묶음 실행에서 s57 이 시간 초과(`tmp/e2e-results.json`) → 같은 날 23:10 개별 재실행으로 s43·s49·s57·s58·s59·s60 6개 PASS(`tmp/e2e/rerun_20261125_v29-2.txt`).
## 2. 회귀 4분면
| | 기존 기능 | 새 기능 |
|---|---|---|
| 의도한 변화 | 사기 통화가 대본형 시나리오로 바뀜(AC-04~07 재통과) → v28 에서 10장면으로 늘림(AC-EX, tests/test_scenarios.py) | 도우미·말벗·펫·NL2SQL clarification |
| 의도하지 않은 변화(확인) | 키오스크·택시 흐름 변화 없음(UI 테스트 캡처), guard 회귀 0 | 없음 확인: 공식 번호가 PII로 가려지지 않음(AC-H8) |
## 3. 잔여 위험
- 평가셋이 작다(도우미 27, 안전 11). 실제 질문 분포와 다를 수 있음 → 배포 후 '모름' 응답 로그로 코퍼스 보강.
- 말로 묻기(Web Speech)는 브라우저에 따라 미지원.
- 사진으로 앱 찾기는 AI 키(Claude 또는 Azure OpenAI 비전 배포)가 있어야 동작.
- 3D 스플랫은 저사양 폰에서 느릴 수 있음(그림 마을 대체).
