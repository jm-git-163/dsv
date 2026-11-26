# 정책: main 푸시 → proof → DEV 배포
1. main에 머지되면 CI가 data_gate → proof(테스트·평가)를 돌린다. 실패 시 배포 단계는 실행되지 않는다.
2. DEV 슬롯 배포 후 /healthz 스모크가 통과해야 PROD swap.
3. PROD 배포 승인은 사람이 GitHub environment에서 한다.
