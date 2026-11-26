# 실사 장면 생성 프롬프트 (Higgsfield 등) — 모두 "가상 장면·가상 인물", 상표·글자 없음
| 키 | 쓰는 곳 | 프롬프트(영문) | 형식 |
|---|---|---|---|
| kiosk | 카페 키오스크 연습 위 배경 | Photorealistic interior of a bright modern Korean neighborhood cafe, a tall white self-order touchscreen kiosk near the entrance with a blank glowing screen, warm wood counter, soft afternoon light, shallow depth of field, no text, no logos, no people | 16:7 이미지 |
| taxi | 택시 연습 위 배경 | Photorealistic Korean city street taxi stand at a hospital entrance, a generic yellow taxi without any logo pulling over, clear license plate area blurred, daytime, no text, no logos | 16:7 이미지 |
| scam_center | 주민센터 사칭 시나리오 | Photorealistic warm-lit living room, an elderly Korean woman in her 70s (fictional person) holding a smartphone to her ear with a worried expression, documentary style, no text | 16:7 이미지 / 5초 영상 |
| scam_card | 카드 배송 시나리오 | Photorealistic apartment doorway, delivery envelope on a shoe cabinet, smartphone showing an incoming call screen with no readable text, tense mood, no logos | 16:7 이미지 |
| bank | 은행 창구에서 사실대로 말하기 | Photorealistic Korean bank counter, friendly teller (fictional) talking with an elderly man (fictional), safe and reassuring mood, no logos, no text | 16:7 이미지 |
| family | 끊고 가족에게 확인 | Photorealistic elderly Korean couple (fictional) video-calling their adult son on a smartphone at a kitchen table, relieved smiles, no text | 16:7 이미지 / 5초 영상 |

## 영상 프롬프트 쓰는 법 (v21 추가) — "효과 이름 + 무엇을 + 어떻게"
출처: 유튜브 '영상 기법 효과 프롬프트 50개 다 가져가세요 | 바이브 영상 코딩'(코드깎는노인). 용어만 빌려 쓰고, 영상 장면·문장을 그대로 옮기지 않는다.
장면 그림을 5초 영상으로 바꿀 때(안심이 TV 등) 막연히 "감성적으로" 대신 촬영 용어 + 대상 + 움직임을 붙인다. 어르신이 보는 화면이라 **빠른 움직임·흔들림은 쓰지 않는다**.

| 쓰는 곳 | 기법 | 프롬프트 예시(영문) | 쓰지 않는 기법(이유) |
|---|---|---|---|
| 첫 화면 마을(welcome) | 크레인 숏 | Slow crane shot rising from the waving grandparents to reveal the whole cozy village at golden hour | 크래시 줌·휩 팬(놀람·어지러움) |
| 말벗·가족(companion·family) | 달리 인 | Gentle slow dolly in toward the grandmother's smiling face as she talks on the phone | 핸드헬드(흔들림) |
| 사기 전화 장면(scamcall) | 랙 포커스 | Rack focus from the ringing phone in the foreground to the calm grandmother behind it | 더치 앵글·카메라 셰이크(불안 조장) |
| 걷기(walk) | 트래킹 숏 | Side tracking shot moving alongside the couple walking under ginkgo trees | 하이퍼랩스(빠름) |
| 절기 요리(cook_*) | 인서트 숏 + 슬로 모션 | Insert shot of steaming red bean porridge, slow motion as the rice cake drops in | 스피드 램프 |
| 장면 끝 | 페이드 아웃 / 디졸브 | Slowly fade out to warm cream, then dissolve into the next scene | 스매시 컷(깜짝 놀람) |

앱 화면 움직임에도 같은 용어를 쓴다(static/app.css 'v21'): 화면 전환=디졸브, 장면 그림=달리 인(켄 번스), 성공 화면=아이리스 인,
헤맬 때 안내=랙 포커스+셀렉티브 컬러, 사기 문자 해설=인서트 숏(수상한 부분만 형광). '움직임 줄이기' 설정이면 모두 끈다.
