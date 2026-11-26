"""v29-2(AC-SF): 역할극 말고도 어르신에게 '전화 대사'로 보여 주는 곳(배움 교실 퀴즈·안심이 TV 3화)에서 '울먹이는'을 뺀다.
수법을 설명하는 문장(예: "'구속 수사'라며 겁을 준다")은 알아보는 데 필요해서 그대로 둔다.
실행: python tools/soften_texts_v29.py  (여러 번 돌려도 같은 결과)"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
SUBS = {
    "울먹이는 딸 목소리로 '사고 났어, 빨리 돈 보내'라는 전화가 왔어요.": "딸 목소리로 '급한 일이 생겼어, 빨리 돈 보내'라는 전화가 왔어요.",
    "울먹이는 목소리로 '엄마, 나 사고 났어. 빨리 돈 좀…'": "다급한 목소리로 '엄마, 나 사고 났어. 빨리 돈 좀…'",
    "울먹이는 목소리, 정말 딸일까요?": "다급한 목소리, 정말 딸일까요?",
}
FILES = ["data/lessons.json", "tools/build_lessons.py", "web/src/data/episodes.ts", "static/app.js",
         "sdd/05_media/ep_voice/episode.json", "static/video/ep_voice.vtt"]
for rel in FILES:
    p = ROOT / rel
    s = p.read_text(encoding="utf-8"); n = s
    for a, b in SUBS.items():
        n = n.replace(a, b)
    if n != s:
        p.write_text(n, encoding="utf-8"); print("고침", rel)
sw = ROOT / "static/sw.js"; s = sw.read_text(encoding="utf-8")
if 'const V = "dsv-v27-1";' in s:   # app.js 가 바뀌었으니 캐시 이름을 올려 새로 받게
    sw.write_text(s.replace('const V = "dsv-v27-1";', 'const V = "dsv-v29-2";'), encoding="utf-8"); print("고침 static/sw.js")
