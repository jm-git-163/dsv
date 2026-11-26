"""v29-2(AC-SF): 안심이 TV 3화(ep_voice)의 '울먹이는 목소리' 자막 한 토막만 '다급한 목소리'로 바꾼다.
원본 콘티 그림(frames)이 저장소에 없어 make_episode.py 로 다시 만들 수 없으므로, 그 자막이 나오는 2.3초 동안만
바닥 색으로 덮고 같은 모양의 새 자막을 얹는다(오디오는 그대로 복사 — 내레이션 파일 없음, BGM·효과음만).
실행: python tools/patch_ep_voice_v29.py  →  static/video/ep_voice.mp4 · ep_voice.vtt 교체(원본은 tmp/ep_voice_orig.mp4 로 보관)
"""
import pathlib, shutil, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "static/video/ep_voice.mp4"; BAK = ROOT / "tmp/ep_voice_orig.mp4"
OLD, NEW = "울먹이는 목소리, 정말 딸일까요?", "다급한 목소리, 정말 딸일까요?"
T0, T1 = 3.548, 5.833                       # ep_voice.vtt 의 해당 자막 시간
BOX = (585, 912, 1335, 1042)                 # 옛 자막 상자(600~1318 × 927~1025)보다 조금 넓게
FONT = "C:/Windows/Fonts/NotoSansKR-VF.ttf"


def sample(img, pts):
    px = [img.getpixel(p) for p in pts]
    return tuple(sum(c[i] for c in px) / len(px) for i in range(3))


def main():
    BAK.parent.mkdir(exist_ok=True)
    if not BAK.exists():
        shutil.copy2(SRC, BAK)
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="epv_"))
    frames = []
    for t in (3.6, 4.6, 5.8):
        f = tmp / f"f{t}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(BAK), "-frames:v", "1", str(f)], check=True)
        frames.append(Image.open(f).convert("RGB"))
    x0, y0, x1, y1 = BOX
    corners = {k: [sample(fr, [p]) for fr in frames] for k, p in
               {"tl": (x0 - 4, y0 - 4), "tr": (x1 + 4, y0 - 4), "bl": (x0 - 4, y1 + 4), "br": (x1 + 4, y1 + 4)}.items()}
    corners = {k: tuple(sum(c[i] for c in v) / len(v) for i in range(3)) for k, v in corners.items()}
    w, h = x1 - x0, y1 - y0
    patch = Image.new("RGBA", (w, h))
    pp = patch.load()
    feather = 10
    for y in range(h):
        v = y / (h - 1)
        for x in range(w):
            u = x / (w - 1)
            c = [corners["tl"][i] * (1 - u) * (1 - v) + corners["tr"][i] * u * (1 - v)
                 + corners["bl"][i] * (1 - u) * v + corners["br"][i] * u * v for i in range(3)]
            a = min(1.0, min(x, y, w - 1 - x, h - 1 - y) / feather)
            pp[x, y] = (round(c[0]), round(c[1]), round(c[2]), round(255 * a))
    # 새 자막: make_episode.subtitle 과 같은 모양(흰 글씨 48px · 어두운 반투명 바탕 · 둥근 모서리 22)
    f = ImageFont.truetype(FONT, 48)
    try:
        f.set_variation_by_name("Bold")
    except Exception:
        pass
    l, t, r, b = f.getbbox(NEW)
    sw, sh = (r - l) + 72, int(48 * 1.38) + 34
    sub = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    d = ImageDraw.Draw(sub)
    d.rounded_rectangle([0, 0, sw, sh], 22, fill=(30, 20, 14, 165))
    lh = int(48 * 1.38)
    d.text(((sw - (r - l)) // 2 - l, 17 + (lh - (b - t)) // 2 - t - 4), NEW, font=f, fill=(255, 255, 255))
    cx, cy = (600 + 1318) // 2 - x0, (927 + 1025) // 2 - y0
    patch.alpha_composite(sub, (cx - sw // 2, cy - sh // 2))
    pth = tmp / "patch.png"; patch.save(pth)
    out = tmp / "ep_voice.mp4"
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(BAK), "-loop", "1", "-i", str(pth), "-filter_complex",
                        f"[0:v][1:v]overlay={x0}:{y0}:enable='between(t,{T0 - 0.02},{T1 + 0.02})':shortest=1[v]",
                        "-map", "[v]", "-map", "0:a", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                        "-c:a", "copy", "-movflags", "+faststart", str(out)], capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr[-2000:])
    shutil.copy2(out, SRC)
    vtt = ROOT / "static/video/ep_voice.vtt"
    vtt.write_text(vtt.read_text(encoding="utf-8").replace(OLD, NEW), encoding="utf-8")
    print("ok", SRC)


if __name__ == "__main__":
    main()
