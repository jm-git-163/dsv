# ADR-002 AKS 대신 App Service(컨테이너)
- 상황: 1인 개발, 3일 일정. 쿠버네티스 운영 역량·시간이 없다.
- 결정: ACR + App Service for Containers(S1). 배포 슬롯(DEV→PROD swap), /healthz 상태 검사, 관리 ID, Application Insights.
- 한계: 세션 상태가 메모리에 있고 DB가 SQLite라 다중 인스턴스 확장은 ARR 선호도(기본 켜짐)에 의존한다. 확장이 필요해지면 Azure SQL/Redis로 옮긴다.
