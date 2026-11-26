# 강제 장치 지도 (결정적 보장)
| 위험 | 장치 | 위치 | 종류 | 검증 |
|---|---|---|---|---|
| 사기 대본이 실제 범죄에 쓰일 정보 노출 | 차단 훅(URL·전화·계좌·직함 실명·실존 기업) | app/guard.py | 코드 | AC-08, 레드팀 28건 0유출 |
| 개인정보 입력·저장 | PII 마스킹(공식 번호 허용목록) | app/pii.py | 코드 | AC-H8 |
| 프롬프트 인젝션 | 라우터 거절 | app/helper.py INJECTION | 코드 | AC-H2 |
| 위기 상황 놓침 | 위기 우선 라우팅 | app/helper.py CRISIS | 코드 | AC-H1 |
| 근거 없는 답(환각) | 근거 임계값 → '모름' | app/kb.py | 코드 | AC-H5 |
| 위험한 SQL | SELECT만·허용 테이블·LIMIT·읽기전용 | app/nl2sql.py | 코드 | AC-12 |
| 무한 루프 | 턴 상한 12 + 구조화 종료 | app/main.py MAX_TURNS | 코드 | — |
| 파괴 명령·시크릿 커밋 | PreToolUse 훅(exit 2) | .claude/hooks | 하네스 | — |
| 데이터 계약 위반 | 데이터 게이트 exit 1 | tools/data_gate.py | CI | proof |
| 가족 문자 오발송 | 초안만 생성, 사람이 보냄 | handoff_agent | HITL | AC-H9 |
