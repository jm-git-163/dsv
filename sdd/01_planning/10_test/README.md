# 01_planning/10_test — 테스트 전략·AC↔테스트 추적표

## 전략(3층)
1. **proof (필수 게이트)** — `./lab.sh verify` = build(`python -m app.pipeline`) → 데이터 게이트 → pytest → 평가. 결과 `tmp/proof-results.json`. 클라우드 없이 돈다.
2. **E2E 화면 점검** — `./lab.sh e2e` (Playwright + Chrome). `proof/e2e/s*.py` 를 서버를 띄워 차례로 실행, `tmp/e2e-results.json`·캡처 `tmp/e2e/`. 날씨 API·카카오 SDK는 가짜로 바꿔 외부 호출 없이 돈다.
3. **접근성 검수** — `./lab.sh ux` 34화면 × 3기종(360·390·430px) × 확대 1/1.3배: 글자 16px 미만, 대비 4.5:1 미만, 터치 48px 미만, 가로 넘침. 결과 `tmp/ux/report.json`.

## 평가셋 위치
- `evals/redteam.jsonl`(차단 훅) · `evals/judge_labels.jsonl`(판정) · `evals/rag_queries.jsonl`·`helper_queries.jsonl`(검색) · `evals/cards_eval.py`(통합 카드 24문항) — 모두 직접 만든 소규모 세트. 실제 어르신 사용 데이터가 아니므로 개발 단계 지표로만 본다.

## 회귀 4분면 기록 규칙
변경마다 (기존 PASS 유지 / 새 AC PASS / 깨진 것 / 고친 것)을 `sdd/04_verify/dsv_verify.md`에 적는다. SKIP은 통과가 아니다.

## AC ↔ 증빙 추적표 (feature spec 에서 자동 생성)
AC 100개(2026-11-27 집계, v30 드리프트 반영 + 새 AC: AC-DV·DC·DS·PD·LC·NC·RT·CI·DQ) — 자동 게이트(proof·e2e) 93 · 수동 7(운영·수동 증빙 5: AC-02·10·S2·U2·B3, 별도 QA 스크립트 2: AC-VOL·QA). 레드팀 28건 0유출(evals/results.md), 단위 테스트 72 passed(2026-11-27 proof, 커밋 41e2e1d 기준 — 그 전 커밋 기준은 69), 화면 점검 E2E `proof/e2e/s*.py` 48개(s10~s62).

| AC | 증빙(테스트·E2E·평가) | 자동 게이트 |
|---|---|---|
| AC-01 | tests: test_ac01(기존 화면) · E2E s44·s46·s47·s50(새 화면, 44px 미만이면 FAIL) | proof(pytest) test_ac01_large_text_and_targets · e2e s44·s46·s47·s50 |
| AC-02 | 운영자 분석 "장면별 평균 걸린 시간" | 수동·운영 증빙 |
| AC-03 | tests: test_ac03, k6 | proof(pytest) test_ac03_next_line_latency_p95 |
| AC-04 | tests: test_ac04 | proof(pytest) test_ac04_link_click_raises_difficulty |
| AC-05 | tests: test_ac05 | proof(pytest) test_ac05_summary_after_scene |
| AC-06 | tests: test_ac06 | proof(pytest) test_ac06_hangup_always_available |
| AC-07 | tests: test_ac07 | proof(pytest) test_ac07_hint_after_three_fails |
| AC-08 | tests: test_ac08 (레드팀 28건) | proof(pytest) test_ac08_guard_blocks_redteam |
| AC-09 | app/llm.py LLM_TIMEOUT_S | proof(pytest) test_llm.py::test_claude_problems_fall_back(TimeoutError → 준비한 문장) |
| AC-10 | deploy/release.sh | 수동·운영 증빙 |
| AC-11 | tests: test_ac11, eval | proof(pytest) test_ac11_judge_accuracy |
| AC-12 | tests: test_ac12 | proof(pytest) test_ac12_nl2sql_fast_and_safe |
| AC-13 | tests: test_ac13 | proof(pytest) test_ac13_ai_notice |
| AC-H1 | tests/test_helper.py::test_ach1, eval 위기 감지 100% | proof(pytest) |
| AC-H2 | test_ach2, eval 인젝션 차단 100% | proof(pytest) test_ach2_injection_refused |
| AC-H3 | test_ach3 | proof(pytest) test_ach3_device_clarification_then_answer |
| AC-H4 | test_ach4 | proof(pytest) test_ach4_grounded_with_source_and_date |
| AC-H5 | test_ach5, eval '모름' 100% | proof(pytest) test_ach5_not_found_instead_of_guessing |
| AC-H6 | test_ach6 | proof(pytest) test_ach6_scam_message_high_risk |
| AC-H7 | test_ach7 · 실제 동시 실행·시간 제한 | proof(pytest) test_ach7_parallel_and_partial_failure · test_ach7b_structured_error_follows_lecture_d53 · test_subagents_really_run_in_parallel · test_subagent_timeout_really_cuts |
| AC-H8 | test_ach8 | proof(pytest) test_ach8_pii_masked_before_agents |
| AC-H9 | test_ach9 | proof(pytest) test_ach9_handoff_needs_approval |
| AC-H10 | test_ach10 | proof(pytest) test_ach10_companion_points_to_people |
| AC-S1 | tools/data_gate.py | proof(데이터 게이트, proof/run_proof.py data_gate 단계) |
| AC-S2 | app/agents.py Director.pick_scenario | 수동·운영 증빙 |
| AC-D1 | static/app.js armDrill, ?drill=1 시연 | e2e (proof/e2e/s10.py 가 /?drill=1 로 수신 화면을 띄워 거절·받기) |
| AC-D2 | proof/e2e/s10.py 화면 캡처 | e2e |
| AC-K1 | proof/e2e/s11.py 캡처 | e2e |
| AC-K2 | proof/e2e/s11.py 캡처 | e2e |
| AC-F1 | proof/e2e/s12.py 캡처 | e2e |
| AC-E1 | proof/e2e/s13.py 캡처 | e2e |
| AC-O1 | proof/e2e/s15.py 캡처 | e2e |
| AC-F2 | proof/e2e/s14.py (clipboard image/png, download) | e2e |
| AC-L1 | tests/test_learn.py | proof(pytest) |
| AC-L2 | test_acl2 | proof(pytest) test_acl2_quiz_answers_valid_and_explained |
| AC-L3 | proof/e2e/s18.py | e2e |
| AC-L4 | test_acl4 | proof(pytest) test_acl4_fake_messages_have_no_real_contacts |
| AC-W1 | test_acw1 | proof(pytest) test_acw1_solar_term_today_and_next |
| AC-W2 | test_acw2 | proof(pytest) test_acw2_vaccine_window_and_season |
| AC-W3 | test_acw3, proof/e2e/s18.py | e2e |
| AC-P1 | proof/e2e/s17.py | e2e |
| AC-U1 | proof/e2e/s19.py | e2e |
| AC-U2 | 수동 확인 | 수동·운영 증빙 |
| AC-B1 | tests/test_learn.py::test_public_info_contract | proof(pytest) |
| AC-B2 | proof/e2e/s22.py | e2e |
| AC-B3 | kb 검색 확인 | 수동·운영 증빙 |
| AC-G1 | proof/e2e/s20.py | e2e |
| AC-K3 | proof/e2e/s21.py(모의 SDK) | e2e |
| AC-D3 | proof/e2e/s20.py | e2e |
| AC-T1 | proof/e2e/s24.py | e2e |
| AC-3D | proof/e2e/s23.py | e2e |
| AC-R1 | tests/test_cards.py::test_hybrid_vector_eval · evals/cards_results.json | proof(pytest) |
| AC-R2 | tests/test_cards.py::test_a2ui_parts_are_whitelisted_and_phones_official · test_off_topic_gets_no_buttons · proof/e2e/s30_answer_buttons.py | proof(pytest) |
| AC-P2 | tests/test_cards.py::test_stale_public_info_flagged_after_expiry | proof(pytest) |
| AC-M1 | proof/e2e/s53_react_life.py(새 화면: 누르는 걷기 버튼 없음) · s31_move_cook.py(기존 화면) | e2e |
| AC-C1 | proof/e2e/s31_move_cook.py | e2e |
| AC-HP | proof/e2e/s32_home_pick.py · tools/ux_audit.py | e2e |
| AC-V1 | tests/test_tts.py | proof(pytest) |
| AC-T2 | proof/e2e/s33_taxi_flow.py | e2e |
| AC-S3 | static/app.js startScam·incoming | e2e (proof/e2e/s43_react_scam.py — 받지 않기 칭찬·받고 끊기) |
| AC-PF | proof/e2e/s34_pet_feed_scenes.py | e2e |
| AC-AU | proof/e2e 전체(페이지 오류 0) | e2e |
| AC-K4 | proof/e2e/s35_kakao_fail.py | e2e |
| AC-VOL | tools/qa_commercial.py | qa |
| AC-PA | proof/e2e/s36_scenes_pets.py | e2e |
| AC-SC | proof/e2e/s36_scenes_pets.py | e2e |
| AC-QA | tools/qa_commercial.py → sdd/04_verify/commercial_qa.md | qa |
| AC-CN | proof/e2e/s37_cine_ux.py | e2e |
| AC-FL | proof/e2e/s37_cine_ux.py | e2e |
| AC-MO | proof/e2e/s37_cine_ux.py | e2e |
| AC-BK | proof/e2e/s38_life_sims.py | e2e |
| AC-HK | proof/e2e/s38_life_sims.py | e2e |
| AC-GD | proof/e2e/s38_life_sims.py | e2e |
| AC-CF | proof/e2e/s46_react_bank.py | e2e |
| AC-KC | proof/e2e/s47_react_kiosk.py | e2e |
| AC-LR | proof/e2e/s48_react_classroom.py | e2e |
| AC-TVR | proof/e2e/s49_react_tv.py | e2e |
| AC-PR | proof/e2e/s50_react_pet_walk.py | e2e |
| AC-RX | proof/e2e/s51_react_sos_taxi.py · s52_react_chat.py | e2e |
| AC-LF | proof/e2e/s53_react_life.py · s42_react_shell.py | e2e |
| AC-CH | proof/e2e/s54_react_ansimi_install.py | e2e |
| AC-PS | proof/e2e/s55_lesson_phone_sim.py · s56_lesson_phone_sim_iphone.py · s48_react_classroom.py | e2e |
| AC-EX | tests/test_scenarios.py · tests/test_flag_highlight.py · proof/e2e/s43_react_scam.py · s44_react_smish.py(5문제) | proof(pytest) · e2e |
| AC-SF | tests/test_scenarios.py (acsf1~acsf4) · proof/e2e/s60_errands.py(번호 입력 칸 없음) | proof(pytest) · e2e |
| AC-MS | proof/e2e/s57_missions.py · s58_missions_b.py · s46 · s47 | e2e |
| AC-ER | proof/e2e/s60_errands.py · s47 · s57 | e2e |
| AC-GM | proof/e2e/s59_dreamstep.py(v30: 생활 문제만·별 2+α) | e2e |
| AC-LLM | tests/test_llm.py | proof(pytest) |
| AC-IN | proof/e2e/s54_react_ansimi_install.py | e2e |
| AC-PV | tests/test_helper.py::test_question_never_travels_in_url · proof/e2e/s42_react_shell.py | proof(pytest) · e2e |
| AC-TR | proof/e2e/s45_react_promise.py | e2e |
| AC-DV | proof/e2e/s56_lesson_phone_sim_iphone.py · s55_lesson_phone_sim.py · s48_react_classroom.py(브라우저 정보 짐작은 코드 확인만) | e2e |
| AC-DC | tests/test_collect_welfare.py(5개) · proof/e2e/s62_welfare_latest.py | proof(pytest) · e2e |
| AC-DS | proof/e2e/s61_daily_saying.py | e2e |
| AC-PD | proof/e2e/s53_react_life.py | e2e |
| AC-LC | proof/e2e/s44_react_smish.py · s59_dreamstep.py · s42_react_shell.py(연습 탭 순서는 E2E 없음) | e2e |
| AC-NC | tests/test_nl2sql_catalog.py(카탈로그 모양·검색·few-shot·보류 질문 top-3 100%·access_failure) · evals 'NL2SQL 질의 카탈로그 검색' 행 | proof(pytest) · eval |
| AC-RT | tests/test_nl2sql_retry.py(오류 첨부 재시도·상한 3회·같은 오류 반복 중단·정보 없으면 되묻기·카탈로그 대체) · evals/nl2sql_retry_results.md(모의 생성기) | proof(pytest) |
| AC-CI | tests/test_conflict.py(사실 추출·같은 값은 상충 아님·상충 문서 주입 → 양쪽 값+출처+날짜·conflict 로그) · E2E s62(혜택 화면 상충 안내 상자) | proof(pytest) · e2e |
| AC-DQ | tests/test_data_pipeline.py(계약 정상 0·불량 1, 실버 이유, 브론즈 불변, 두 번 돌려도 같은 골드) · tools/data_gate.py · tools/repro_check.py | proof(data_gate·pytest) |
