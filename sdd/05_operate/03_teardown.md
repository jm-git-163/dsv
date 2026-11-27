# 발표 뒤 Azure 정리 체크리스트 (요금 0 만들기)

목표: 발표(2026-11-28) 직후, 늦어도 **2026-12-05** 까지 Azure 에서 요금이 나오는 것을 하나도 남기지 않는다.
과정 규칙(심화 포트폴리오 가이드 #16): **정리 전에 캡처부터**, 정리 뒤 본인 태그 리소스 0건.

## 지금 요금이 나오는 것
| 무엇 | 어디 | 요금 방식 | 앱을 '중지'하면? |
|---|---|---|---|
| App Service 플랜 S1 (PROD 웹앱 + DEV 슬롯이 같이 씀) | rg-dsv20733 | 시간당, 켜 둔 동안 계속 | **계속 나옴** — 플랜을 지워야 멈춤 |
| 컨테이너 레지스트리 ACR Basic | rg-dsv20733 | 하루 단위 | 계속 나옴 |
| Application Insights | rg-dsv20733 | 들어온 기록 양 | 앱을 지우면 거의 0 |
| Log Analytics 작업 영역(App Insights 가 자동 생성) | **rg 밖** — 보통 DefaultResourceGroup-<지역> | 기록 양·보관 | rg 를 지워도 **남음** |
| Cloud Shell 저장소 계정 | **rg 밖** — cloud-shell-storage-<지역> | 저장 용량(소액) | 남음 |
| Entra 앱 등록 gh-dsv-deploy | 디렉터리 | 무료(권한만 남음) | — |
| NetworkWatcherRG | 자동 생성 | 무료 | — |

## 순서
### 0. 발표 직후 — 캡처 먼저 (지우면 다시 못 찍음)
파일 이름 규칙 `W{주}_S{차시}-{단계}_내용.png`, 저장 위치 `portfolio/captures/`.
- [ ] 포털 rg-dsv20733 리소스 목록(태그 team·week·owner 보이게)
- [ ] 웹앱 배포 슬롯 화면(production / dev)
- [ ] App Insights 개요(요청·실패·응답 시간)
- [ ] GitHub Actions 성공 실행 1개(proof → data gate → eval gate → deploy-dev)
- [ ] PROD `/healthz` 응답 화면
- [ ] 비용 관리 > 비용 분석(이번 과정 동안 쓴 금액)

### 1. Cloud Shell 에서 확인만
```bash
bash deploy/teardown_azure.sh check
```
→ 목록에서 **rg-dsv20733 · DefaultResourceGroup-… 의 작업 영역 · cloud-shell-storage-…** 를 확인. 다른 과제·다른 사람 리소스가 같은 구독에 있으면 그것은 지우지 않는다.

### 2. 지우기 (단계마다 y 로 확인)
```bash
bash deploy/teardown_azure.sh delete
```
1) rg-dsv20733 전체 삭제 → 2) 작업 영역 즉시 삭제(--force) + 빈 그룹 삭제 → 3) 태그 team=dsv 남은 것 → 4) Entra 앱 gh-dsv-deploy 삭제 → 5) 안내만: Cloud Shell 저장소는 **Cloud Shell 을 닫은 뒤 포털에서** 삭제.

### 3. GitHub 자동 배포 끄기 (로컬 PowerShell — Azure 를 지운 뒤 푸시하면 배포 단계가 실패하므로)
```powershell
gh variable delete APP --repo jm-git-163/dsv
```
```powershell
gh variable delete RG --repo jm-git-163/dsv; gh variable delete ACR --repo jm-git-163/dsv
```
```powershell
gh secret delete AZURE_CLIENT_ID --repo jm-git-163/dsv; gh secret delete AZURE_TENANT_ID --repo jm-git-163/dsv; gh secret delete AZURE_SUBSCRIPTION_ID --repo jm-git-163/dsv
```
`vars.APP` 이 없으면 `.github/workflows/ci.yml` 의 deploy-dev 는 건너뛰고, 테스트·게이트(proof·data·eval)는 그대로 돈다.

### 4. 확인
```bash
bash deploy/teardown_azure.sh verify
```
- [ ] "요금이 나올 리소스가 없습니다" 가 나온다(NetworkWatcher 는 무료라 남아도 됨)
- [ ] **2~3일 뒤** 포털 > 비용 관리 > 비용 분석에서 일별 비용이 0 (요금은 1~2일 늦게 반영 — 지운 날까지 쓴 만큼은 청구됨)
- [ ] 구독이 무료 체험·학생 크레딧이면 남은 크레딧 화면도 캡처

## 정리하면 안 되는 것 / 따로 볼 것
- 발표·시연이 끝나기 전에는 아무것도 지우지 않는다(PROD 주소가 시연에 필요).
- Azure 밖 유료 서비스: ElevenLabs·Higgsfield 구독이 자동 갱신인지 각 사이트에서 확인(이 스크립트 범위 밖).
- 저장소(GitHub)와 로컬 코드는 지우지 않는다 — 포트폴리오 증빙.
