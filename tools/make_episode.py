"""안심이 TV 에피소드 후반 작업: 글자 없는 콘티 그림 + 모션그래픽 자막 + 내레이션 + BGM + 효과음 → MP4.

사용:  python3 tools/make_episode.py sdd/05_media/ep_sms  [--out static/video/ep_sms.mp4]
입력:  <ep>/episode.json, <ep>/frames/s{n}.png (16:9, 글자 없음), 선택 <ep>/narr/s{n}.mp3
규칙:  그림에는 글자를 넣지 않고, 글자는 여기서 벡터 폰트로 얹는다(영상화 중 글자 깨짐 방지).
       어르신용: 자막 46px 이상, 고대비, 한 줄 22자 안팎, 화면 전환은 부드럽게.
"""
from __future__ import annotations
import json, math, pathlib, subprocess, sys, tempfile, re
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[1]
W, H, FPS, T = 1920, 1080, 30, 0.6          # 전환 길이 T초
FONT_B = "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
FONT_R = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
if not pathlib.Path(FONT_R).exists():
    FONT_R = FONT_B
KR = 1  # ttc 안 한국어(KR) 글꼴 번호
CREAM, INK, CORAL, MINT, HONEY = (255, 248, 238), (58, 42, 32), (240, 120, 100), (120, 200, 170), (250, 200, 90)
XFADES = ["fade", "smoothleft", "dissolve", "smoothup", "fade", "circleopen", "fadewhite"]


def font(px, black=True):
    return ImageFont.truetype(FONT_B if black else FONT_R, px, index=KR)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit("ffmpeg 실패:\n" + r.stderr[-2500:])
    return r


def dur(p):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                                capture_output=True, text=True).stdout.strip() or 0)


def pill(text, px=54, fg=INK, bg=CREAM, accent=CORAL, pad=(34, 18), radius=28, shadow=True):
    """둥근 카드 한 장(RGBA). 왼쪽에 색 점 강조."""
    f = font(px)
    l, t, r, b = f.getbbox(text)
    tw, th = r - l, b - t
    dot = int(px * .42) if accent else 0
    gap = int(px * .45) if accent else 0
    w = tw + pad[0] * 2 + dot + gap
    h = th + pad[1] * 2
    m = 24
    im = Image.new("RGBA", (w + m * 2, h + m * 2), (0, 0, 0, 0))
    if shadow:
        sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle([m, m + 8, m + w, m + h + 8], radius, fill=(60, 30, 10, 70))
        im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([m, m, m + w, m + h], radius, fill=bg + (242,))
    x = m + pad[0]
    if accent:
        cy = m + h // 2
        d.ellipse([x, cy - dot // 2, x + dot, cy + dot // 2], fill=accent)
        x += dot + gap
    d.text((x - l, m + pad[1] - t), text, font=f, fill=fg)
    return im


def subtitle(text, px=48):
    """하단 자막: 흰 글씨 + 어두운 반투명 바탕, 최대 2줄."""
    f = font(px, black=False)
    lines = wrap(text, 24)
    lh = int(px * 1.38)
    widths = [f.getbbox(s)[2] - f.getbbox(s)[0] for s in lines]
    w, h = max(widths) + 72, lh * len(lines) + 34
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w, h], 22, fill=(30, 20, 14, 165))
    for i, s in enumerate(lines):
        l, t, r, b = f.getbbox(s)
        d.text(((w - (r - l)) // 2 - l, 17 + i * lh + (lh - (b - t)) // 2 - t - 4), s, font=f, fill=(255, 255, 255))
    return im


def wrap(text, n):
    words, lines, cur = text.split(" "), [], ""
    for w in words:
        if len((cur + " " + w).strip()) > n and cur:
            lines.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur:
        lines.append(cur)
    return lines


def chunks(narr):
    """내레이션을 자막 덩어리로(문장 단위, 길면 쉼표에서 더 나눔). 덩어리당 2줄 이내."""
    sents = [s.strip() for s in re.split(r"(?<=[.?!])\s+", narr) if s.strip()]
    out = []
    for s in sents:
        if len(s) <= 46:
            out.append(s); continue
        parts, cur = re.split(r"(?<=,)\s+", s), ""
        for p in parts:
            if len(cur) + len(p) > 44 and cur:
                out.append(cur); cur = p
            else:
                cur = (cur + " " + p).strip()
        if cur:
            out.append(cur)
    return out


def caption_layers(sc, tmp, i):
    """(png경로, x, y, 등장시각, 방향) 목록. kind별 모션그래픽."""
    kind, cap, warn = sc.get("kind", "step"), sc["cap"], sc.get("tone") == "warn"
    acc = CORAL if warn else MINT
    L = []
    if kind == "title":
        lab = pill(sc.get("_label", ""), px=36, bg=(255, 236, 214), accent=HONEY, pad=(26, 12))
        big = pill(cap, px=92, accent=CORAL, pad=(48, 26), radius=40)
        p1, p2 = tmp / f"c{i}_0.png", tmp / f"c{i}_1.png"
        lab.save(p1); big.save(p2)
        y = 560  # 인물 얼굴(화면 위쪽)을 가리지 않게 아래 1/2 지점
        L.append((p1, (W - lab.width) // 2, y, .35, "up"))
        L.append((p2, (W - big.width) // 2, y + lab.height - 6, .6, "up"))
        return L
    if kind == "cta":
        im = pill(cap, px=72, fg=(255, 255, 255), bg=CORAL, accent=None, pad=(56, 26), radius=44)
        p = tmp / f"c{i}_0.png"; im.save(p)
        L.append((p, (W - im.width) // 2, H - 330, .7, "pop"))  # 얼굴 아래, 자막 위
        return L
    sep = " → " if kind == "flow" else " · "
    parts = cap.split(sep) if kind in ("chips", "flow") else [cap]
    ims = []
    for k, part in enumerate(parts):
        a = acc
        if kind == "flow" and k == len(parts) - 1:
            a = CORAL
        ims.append(pill(part, px=50 if len(parts) > 1 else 60, accent=a))
    # 화살표 칩
    gap = 6
    arrow = None
    if kind == "flow":
        f = font(54); arrow = Image.new("RGBA", (70, ims[0].height), (0, 0, 0, 0))
        ImageDraw.Draw(arrow).text((10, ims[0].height // 2 - 40), "→", font=f, fill=(255, 255, 255), stroke_width=3, stroke_fill=(90, 60, 40))
    # 줄 배치(최대 폭 W-180)
    x0, y, x, rowh, t0 = 90, 70, 90, 0, .55
    for k, im in enumerate(ims):
        if x + im.width > W - 90 and x > x0:
            x, y = x0, y + rowh - 14
        p = tmp / f"c{i}_{k}.png"; im.save(p)
        L.append((p, x, y, t0 + k * .38, "left"))
        x += im.width - 30 + gap; rowh = max(rowh, im.height)
        if arrow is not None and k < len(ims) - 1:
            pa = tmp / f"c{i}_a{k}.png"; arrow.save(pa)
            L.append((pa, x - 6, y + 2, t0 + k * .38 + .2, "left"))
            x += arrow.width - 8
    return L


def kenburns_expr(i, n):
    """장면마다 다른 방향의 느린 줌·이동. 워터마크(오른쪽 아래)가 보이지 않도록 1.10배 이상 유지."""
    zin = i % 2 == 0
    z = f"(1.10+0.08*on/{n})" if zin else f"(1.18-0.08*on/{n})"
    dx = [0.010, -0.010, 0.006, -0.006][i % 4]
    x = f"(iw-iw/zoom)/2+iw*{dx}*(on/{n}-0.5)"
    y = f"(ih-ih/zoom)/2-ih*0.006*(on/{n})"
    return z, x, y


def build(ep_dir, out):
    ep_dir = pathlib.Path(ep_dir)
    ep = json.loads((ep_dir / "episode.json").read_text("utf-8"))
    scenes = ep["scenes"]
    scenes[0]["_label"] = ep.get("label", "")
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="ep_"))
    narr = []
    for i, sc in enumerate(scenes, 1):
        p = ep_dir / "narr" / f"s{i}.mp3"
        narr.append(p if p.exists() and p.stat().st_size > 1000 else None)
    D, NL = [], []
    for sc, p in zip(scenes, narr):
        nl = dur(p) if p else len(sc["narr"].replace(" ", "")) / 6.0
        NL.append(nl); D.append(round(nl + 1.5, 2))
    D[-1] += 1.8  # 마지막 장면 여운
    clips = []
    for i, sc in enumerate(scenes):
        n = int(D[i] * FPS)
        z, x, y = kenburns_expr(i, n)
        src = ep_dir / "frames" / f"s{i+1}.png"
        layers = caption_layers(sc, tmp, i)
        # 자막 덩어리 타이밍(내레이션 길이 비례)
        cs = chunks(sc["narr"]); tot = sum(len(c) for c in cs); t = .5
        subs = []
        for k, c in enumerate(cs):
            d = NL[i] * len(c) / tot
            im = subtitle(c); p = tmp / f"s{i}_{k}.png"; im.save(p)
            subs.append((p, (W - im.width) // 2, H - im.height - 54, t, t + d))
            t += d
        ins = ["-loop", "1", "-framerate", str(FPS), "-t", str(D[i]), "-i", str(src)]
        fg = [f"[0:v]scale=3840:-2:flags=lanczos,zoompan=z='{z}':x='{x}':y='{y}':d=1:s={W}x{H}:fps={FPS},trim=duration={D[i]},format=rgba[b0]"]
        cur, k = "b0", 1
        for (p, X, Y, a, mode) in layers:
            ins += ["-loop", "1", "-framerate", str(FPS), "-t", str(D[i]), "-i", str(p)]
            out_at = D[i] - .45
            fg.append(f"[{k}:v]format=rgba,fade=in:st={a}:d=0.45:alpha=1,fade=out:st={out_at:.2f}:d=0.4:alpha=1[l{k}]")
            if mode == "left":
                xe, ye = f"{X}-60*pow(max(0\\,1-(t-{a})/.5)\\,3)", str(Y)
            elif mode == "up":
                xe, ye = str(X), f"{Y}+50*pow(max(0\\,1-(t-{a})/.55)\\,3)"
            else:  # pop: 살짝 떠오르며 등장 후 천천히 숨쉬기
                xe, ye = str(X), f"{Y}+40*pow(max(0\\,1-(t-{a})/.5)\\,3)-6*sin(2*PI*max(0\\,t-{a}-.6)/1.6)"
            fg.append(f"[{cur}][l{k}]overlay=x='{xe}':y='{ye}':eval=frame[v{k}]"); cur = f"v{k}"; k += 1
        for (p, X, Y, a, b) in subs:
            ins += ["-loop", "1", "-framerate", str(FPS), "-t", str(D[i]), "-i", str(p)]
            fg.append(f"[{k}:v]format=rgba,fade=in:st={a:.2f}:d=0.25:alpha=1,fade=out:st={max(a, b - .2):.2f}:d=0.2:alpha=1[l{k}]")
            fg.append(f"[{cur}][l{k}]overlay=x={X}:y={Y}:eval=frame[v{k}]"); cur = f"v{k}"; k += 1
        fg.append(f"[{cur}]format=yuv420p[out]")
        clip = tmp / f"clip{i}.mp4"
        run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fg), "-map", "[out]",
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-r", str(FPS), str(clip)])
        clips.append(clip)
        print(f"장면 {i+1}: {D[i]:.1f}s")
    # 전환 이어 붙이기
    ins, fg, off, cur = [], [], 0.0, "0:v"
    for c in clips:
        ins += ["-i", str(c)]
    starts = [0.0]
    for i in range(1, len(clips)):
        off += D[i - 1] - T
        starts.append(off)
        fg.append(f"[{cur}][{i}:v]xfade=transition={XFADES[(i-1) % len(XFADES)]}:duration={T}:offset={off:.3f}[x{i}]"); cur = f"x{i}"
    total = starts[-1] + D[-1]
    fg.append(f"[{cur}]fade=in:st=0:d=0.6,fade=out:st={total-1.0:.2f}:d=1.0[vout]")
    # 오디오: BGM(덕킹) + 내레이션 + 효과음
    a_in, a_fg, ai = [], [], len(clips)
    bgm = ROOT / "static/audio/bgm_home.mp3"
    a_in += ["-stream_loop", "-1", "-i", str(bgm)]; b = ai; ai += 1
    a_fg.append(f"[{b}:a]atrim=0:{total:.2f},volume=0.30,afade=in:st=0:d=1.5,afade=out:st={total-2.5:.2f}:d=2.5[bgm]")
    mix = ["bgm"]
    nar_labels = []
    for i, p in enumerate(narr):
        if p:
            a_in += ["-i", str(p)]
            ms = int((starts[i] + .5) * 1000)
            a_fg.append(f"[{ai}:a]aresample=48000,adelay={ms}|{ms},apad[n{i}]"); nar_labels.append(f"n{i}"); ai += 1
    sfx = []
    for i, sc in enumerate(scenes):
        if sc.get("sfx"):
            sfx.append((ROOT / f"static/sfx/{sc['sfx']}.mp3", starts[i] + .25, .55))
        for (_, _, _, a, _) in caption_layers(sc, tmp, i):
            sfx.append((ROOT / "static/sfx/press.mp3", starts[i] + a, .16))
        if i:
            sfx.append((ROOT / "static/sfx/open.mp3", starts[i], .10))
    for j, (p, at, vol) in enumerate(sfx):
        if p.exists():
            ms = int(at * 1000)
            a_in += ["-i", str(p)]
            a_fg.append(f"[{ai}:a]aresample=48000,volume={vol},adelay={ms}|{ms},apad[e{j}]"); mix.append(f"e{j}"); ai += 1
    if nar_labels:
        a_fg.append("".join(f"[{l}]" for l in nar_labels) + f"amix=inputs={len(nar_labels)}:normalize=0,atrim=0:{total:.2f},asplit=2[nar][key]")
        a_fg.append("[bgm][key]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=500[bgmd]")
        mix[0] = "bgmd"; mix.append("nar")
    a_fg.append("".join(f"[{m}]" for m in mix) + f"amix=inputs={len(mix)}:normalize=0,atrim=0:{total:.2f},loudnorm=I=-16:TP=-1.5:LRA=9[aout]")
    out = pathlib.Path(out); out.parent.mkdir(parents=True, exist_ok=True)
    run(["ffmpeg", "-y", "-v", "error", *ins, *a_in, "-filter_complex", ";".join(fg + a_fg),
         "-map", "[vout]", "-map", "[aout]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "160k", str(out)])
    # 자막 파일(WebVTT): 앱 플레이어·접근성용
    vtt = ["WEBVTT", ""]
    def ts(s): return f"{int(s//3600):02d}:{int(s%3600//60):02d}:{s%60:06.3f}"
    for i, sc in enumerate(scenes):
        cs = chunks(sc["narr"]); tot = sum(len(c) for c in cs); t = starts[i] + .5
        for c in cs:
            d = NL[i] * len(c) / tot; vtt += [f"{ts(t)} --> {ts(t+d)}", c, ""]; t += d
    out.with_suffix(".vtt").write_text("\n".join(vtt), "utf-8")
    print(f"완료 {out} {total:.1f}s, 내레이션 {'있음' if nar_labels else '없음(자리만)'}")


if __name__ == "__main__":
    a = sys.argv[1:]
    ep = a[0] if a else "sdd/05_media/ep_sms"
    out = a[a.index("--out") + 1] if "--out" in a else f"static/video/ep_{pathlib.Path(ep).name.replace('ep_','')}.mp4"
    build(ep, out)
