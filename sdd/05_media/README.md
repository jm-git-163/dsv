# 안심이 TV 영상 제작 파이프라인 (v24, 2026-11-25)

| 단계 | 도구 | 산출물 | 규칙 |
|---|---|---|---|
| 1. 리서치·대본 | 웹 검색(공식 기관 우선) | `ep_*/episode.json` (장면별 그림 설명·내레이션·화면 자막·출처·확인일) | 날짜·금액·전화번호는 검색으로 확인한 값만. 확인일 기록 |
| 2. 이미지 콘티 | NotebookLM(Gemini Notebook) 슬라이드 덱, 에피소드마다 노트북 1개(`notebooks.json`) | `ep_*/frames/s{n}.png` 1376×768 | 스타일 가이드(소프트 클레이 3D·파스텔·같은 할머니 캐릭터)를 소스에 넣고, **그림 안 글자 금지**로 생성 → PPTX 내려받아 원본 PNG 추출 |
| 3. 내레이션 | ElevenLabs(eleven_multilingual_v2, 앱 서버 `/api/tts`) | `ep_*/narr/s{n}.mp3` | 장면 하나에 파일 하나. 없으면 영상은 자막·BGM만으로 만들어짐 |
| 4. 후반 작업 | `tools/make_episode.py` (ffmpeg) | `static/video/ep_*.mp4` + `.vtt` | 느린 줌·이동(Ken Burns), 부드러운 전환 7종, 키워드 칩이 차례로 들어오는 모션그래픽, 어르신용 큰 자막, Suno BGM(내레이션 나올 때 자동으로 작아짐), 효과음, 라우드니스 −16 LUFS |
| 5. 앱 연결 | `static/app.js` `EPISODES[].video` → `tvVideo()` | 안심이 TV | 재생/멈춤·10초 뒤로·천천히(0.85×), 지금 자막을 영상 아래 크게, 영상 실패 시 그림 슬라이드로 자동 대체 |

- 글자는 그림 생성 단계에서 넣지 않는다(생성형 이미지·영상화 때 한글이 깨짐). 모든 글자는 5단계에서 벡터 폰트(Noto Sans CJK KR)로 얹는다.
- Gemini Notebook 워터마크는 줌 1.10배 이상 유지로 화면 밖으로 잘린다(오른쪽 아래).
- 다시 만들기: `python3 tools/make_episode.py sdd/05_media/ep_sms` (내레이션 파일을 넣은 뒤 다시 실행하면 길이가 자동으로 맞춰짐).
- 저작권: 그림은 사용자 계정 NotebookLM 생성물, BGM은 사용자 Suno 유료 계정 생성물(static/audio/LICENSE.md), 효과음은 자체 합성/CC0, 폰트 OFL.
