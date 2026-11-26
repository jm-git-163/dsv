"""static/video/ep_*.mp4 실제 길이를 EPISODES의 dur 값에 맞춘다(목록의 '약 n초' 표시용).
기존 앱(static/app.js)과 새 React 앱(web/src/data/episodes.ts) 둘 다 고친다. React 쪽은 고친 뒤 `cd web && npm run build` 해야 반영된다."""
import pathlib, re, subprocess
ROOT = pathlib.Path(__file__).resolve().parents[1]
durs = {}
for mp4 in sorted((ROOT / "static/video").glob("ep_*.mp4")):
    durs[mp4.stem[3:]] = round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp4)], capture_output=True, text=True).stdout))
for p in (ROOT / "static/app.js", ROOT / "web/src/data/episodes.ts"):
    s = p.read_text("utf-8")
    for k, d in durs.items():
        pat = re.compile(r'(    video: "/static/video/ep_%s\.mp4")(, dur: \d+)?' % k)
        s, n = pat.subn(lambda m: f"{m.group(1)}, dur: {d}", s)
        print(p.name, k, d, "ok" if n else "없음")
    p.write_text(s, "utf-8")
print("React 화면에 반영하려면: cd web && npm run build")
