# 6개 거버넌스 게이트 점검
| 게이트 | 질문 | 상태 |
|---|---|---|
| 1 Spec | 모든 기능이 EARS AC로 정의됐나 | ✅ dsv_feature_spec.md |
| 2 Data | 출처·계보·개인정보 검사가 있나 | ✅ origin_lineage + data_gate |
| 3 Eval | Before/After 지표가 있나 | ✅ evals/results.md |
| 4 Safety | 결정적 강제 장치가 있나 | ✅ gates.md |
| 5 Agent Access | 에이전트 툴 화이트리스트·권한 모드 | ✅ .claude/agents(permissionMode: default), 서브에이전트 ≤3 툴 |
| 6 Operate | 배포·롤백·모니터링 런북 | ✅ 05_operate/01_runbooks/app.md (클라우드 증거 캡처는 배포 후 첨부) |
