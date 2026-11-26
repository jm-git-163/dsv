# 벤치 실측 카드 — 듀오링고 캐릭터(Rive) / 앱 마스코트 G2 대조용

실측일: 2026-11-25 · 실측자: qc-bench · 대상: 앱 마스코트(영상 아님) · 재실측 기한: 2027-02

## A. 검증됨 (1차 출처, 대조 근거로 사용 가능)

### 듀오링고 월드 캐릭터 (공식 블로그, 2022-11-10, Jasmine Vahidsafa · Kevin Lenzo)
출처: https://blog.duolingo.com/world-character-visemes/
- 입 모양(비즘): **"20+ mouths"** — 정확한 개수는 공개하지 않았다.
- 캐릭터 수: "ten World Characters".
- 립싱크: 음성을 만든 뒤 사내 음성인식·발음 모델로 **단어·음소마다 시간 정보**를 뽑고, 음소마다 비즘 1개를 붙인다. 그 시간 정보가 **음성에 맞춰 상태머신을 구동**한다.
- 상태머신 구조: 자세(포즈) 상태 + 그와 **나란히 도는 입 상태**. 엔지니어에게는 런타임 파일 1개로 넘긴다.
- 상호작용: 단어를 누르면 캐릭터가 그 단어를 말하며 움직인다. 학습자가 먼저 끝내면 말을 멈춘다.
- 대기 동작: **"idle behavior like head nods, blinking, and eyebrows moving"** (고개 끄덕임·눈 깜빡임·눈썹 움직임).
- 정답·오답 반응: 맞히거나 틀리면 결과에 따라 **마지막 상태로 이동**해 반응한다(반응별 세부는 공개 안 함).
- 용량·성능 수치: 공개 안 함. "Android·iOS·웹에서 돌 만큼 작게", "짧은 영상 보내는 것보다 훨씬 적은 전송량"이라고만 씀.

### 듀오링고 영상통화 캐릭터 Lily (Rive 공식 블로그, 2025-03-20, Valerie Veteto)
출처: https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life
- 상태머신이 **입 모양·표정·카메라 이동·그 밖의 모든 애니메이션**을 구동.
- 표정 예시: 흥미로우면 몸을 기울임, 헷갈리면 미심쩍은 표정, 시큰둥하면 눈 굴리기.
- 듣기·생각 상태: 듣는다, 다가가거나 미간을 찌푸린다. 응답 지연 동안 **고개 갸웃·골똘히 생각**으로 공백을 메운다.
- 대기 동작: **머리 8종 × 몸 8종 조합 → 64가지 이상**의 중립 움직임.
- 구조: 중첩 아트보드로 머리·몸을 따로 움직임. 이벤트로 AI 응답과 표정을 동기화.
- 학습자가 또렷하게 말하든, 웅얼거리든, 멈추든 표정이 따라 바뀐다.
- 비즘 개수·입력 이름: 공개 안 함.

### 듀오링고 × Rive 제작 체계 (Rive 공식 블로그, 2024-07-25)
출처: https://rive.app/blog/creative-technologists-duolingo-s-solution-to-the-designer-to-developer-handoff
- 출발점은 보상 애니메이션(상자가 흔들리고 보석이 튀어나옴) → 이후 캐릭터 **음소 립싱크**로 확장.
- 애니메이터가 상태머신까지 다루고, 고급 상태머신은 크리에이티브 테크놀로지스트가 맡아 입력 명세서를 써서 엔지니어에게 넘긴다.
- 애니메이션 개수·캐릭터 수·용량 수치: 없음.

## B. 미확인 / VERIFY (대조 근거로 쓰지 말 것)
- `VERIFY:` **Jason Lee "Claude Fable 5.2 Builds Super Smooth Mobile App Animations (It's too good)"** (youtu.be/3pgGmuN0Kc8, 채널 @jasonleefinance — oEmbed로 제목·채널만 확인). 길이·조회수·설명란·자막·프레임 **전부 미확보.** 영상 속 캐릭터가 어떤 상태(깜빡·립싱크·시선 추적·탭 반응)를 갖췄는지 **확인 못 함.** 이 세션에서는 Bash 훅 오류로 yt-dlp·ffmpeg를 쓰지 못했다.
- `VERIFY:` 듀오링고 메인 마스코트(Duo 부엉이) 앱 안 상태 목록 — 1차 출처 미발견.
- `VERIFY:` 듀오링고 캐릭터 화면 점유 크기(dp/px) — 1차 출처에 수치 없음.
- `VERIFY:` "깜빡임 2~5초 무작위", "비즘 15~20개", 입력 이름 `isSpeaking`/`mouthShape` — 전부 dev.to의 Rive 외주 홍보 글(2차·영업용)이다. 사용 금지.

## C. 우리 것 실측 (코드·프레임 근거)
- 나가는 버전: PNG 3장(`static/icons/mascot_{smile,wow,think}.png`) + CSS(`web/src/index.css` 95–100행): 숨쉬기 3.2초(Y −2px, 크기 1.5%), 말할 때 ±2.5° 까딱 0.32초, 폴짝 0.62초. **눈 깜빡임 없음, 입 움직임 없음, 표정은 그림 즉시 교체.**
- Rive 버전(`design/rive/ansimi/scene.rml`, 검증 0 errors 0 warnings, **미배포**): 층 5개(Body·Blink·Mood·Pose·Talk), 입력 3개(mood 0/1/2, cheer 트리거, talk 참/거짓). 깜빡 240프레임마다 **고정 주기 1회**, 말하기 = 웃는 입 하나의 scaleY를 36프레임 루프로 여닫음(**음성 내용과 무관**), 생각할 때 갸웃, 새싹 흔들림, 그림자 연동. 눈썹·팔다리 없음. 표정 전환(mood) 블렌드 시간 0(즉시 교체).
- 말하기 연동: `Ansimi.tsx`의 `listen` → 음성 출력 시작·끝(`onSpeaking`)에만 맞춘다. 음소 시간 정보 없음.
- 화면 크기: 홈 카드 48px(`Home.tsx:51`), 송금 연습 안내 48px(`TaskKit.tsx:25`, size-12), 결과 화면 112px(size-28), TV 144px(size-36).
