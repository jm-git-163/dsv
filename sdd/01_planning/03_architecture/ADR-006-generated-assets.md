# ADR-006 생성 에셋(3D·사진·영상)의 라이선스 등급
- 상황: 3D 마을(World Labs Marble), 실사 장면(Higgsfield)을 쓰고 싶다. 요금제마다 상업적 이용 권리가 다르다.
- 결정: 에셋마다 생성 도구·요금제·권리를 `static/world/config.json`과 README에 기록한다. Marble 표준 요금제·Atlas 프로모션 크레딧 생성물은 비상업(수업 발표)용으로만 쓰고, 공모전·판매 빌드는 코드로 만든 '그림 마을'로 대체한다. Higgsfield는 상업적 이용이 포함된 유료 요금제로 만든 결과물만 쓴다.
- 근거: World Labs 약관 — Low-Tier(무료·Standard·프로모션) 생성물은 World Labs 소유·비상업 라이선스, Pro 이상만 고객 소유. Higgsfield 무료 요금제는 상업적 이용 미포함.
- 결과: 실존 상표·로고·인물은 생성 프롬프트에서 금지(no text, no logos). 생성 인물은 가상 인물임을 화면에 표시.
