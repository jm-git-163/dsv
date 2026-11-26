"""꿈결 안심 마을 효과음 합성기 — 한 가족처럼 들리도록 같은 조(C장조)·같은 공간(잔향)·같은 악기 모델.
모달 합성: 실제 악기의 배음 비율과 감쇠를 흉내 낸다(마림바·칼림바·첼레스타·유리 종). 저작권 없음(직접 생성)."""
import numpy as np, subprocess, sys, pathlib
SR = 44100
rng = np.random.default_rng(7)
def N(name):  # 음 이름 → 주파수
    names = {"C":-9,"D":-7,"E":-5,"F":-4,"G":-2,"A":0,"B":2}
    n, o = name[:-1], int(name[-1]); return 440 * 2 ** ((names[n] + (o - 4) * 12) / 12)
def env_t(d): return np.arange(int(SR * d)) / SR
def modal(f, d, partials, amp=1.0, strike=0.0, bright=1.0):
    t = env_t(d); y = np.zeros_like(t)
    for ratio, a, dec in partials:
        fr = f * ratio
        if fr > SR / 2.2: continue
        y += a * (bright ** (ratio - 1)) * np.sin(2 * np.pi * fr * t + rng.uniform(0, 6.28)) * np.exp(-t / dec)
    atk = np.minimum(1, t / 0.0025); y *= atk
    if strike:  # 말렛이 닿는 '톡' 소리
        n = rng.standard_normal(len(t)) * np.exp(-t / 0.004); n = np.convolve(n, np.ones(6) / 6, "same"); y += strike * n
    rel = min(len(t) // 3, int(SR * .08)); y[-rel:] *= np.linspace(1, 0, rel) ** 2   # 끝을 부드럽게(딸깍 잡음 없음)
    return amp * y / (np.max(np.abs(y)) + 1e-9)
MARIMBA  = [(1, 1, .32), (3.93, .32, .07), (9.24, .10, .025), (2.0, .05, .2)]
KALIMBA  = [(1, 1, .55), (5.95, .22, .09), (2.0, .08, .3), (11.2, .05, .03)]
CELESTA  = [(1, 1, .9), (2.0, .45, .5), (3.0, .18, .25), (4.0, .08, .15), (5.4, .05, .1)]
GLASS    = [(1, 1, 1.2), (2.32, .4, .6), (4.25, .2, .3), (6.63, .1, .15)]
WOOD     = [(1, 1, .09), (2.57, .35, .04), (4.4, .1, .02)]
def lp(y, k=3):  # 부드럽게(고역 깎기)
    return np.convolve(y, np.ones(k) / k, "same")
def place(dst, src, at):
    i = int(at * SR); j = min(len(dst), i + len(src)); dst[i:j] += src[: j - i]; return dst
def reverb(y, size=1.1, mix=.18):
    t = env_t(size); ir = rng.standard_normal(len(t)) * np.exp(-t / (size / 5)); ir = lp(lp(ir, 9), 5); ir[0] = 0
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    wet = np.convolve(y, ir)[: len(y) + int(SR * size * .6)]
    out = np.zeros(len(wet)); out[: len(y)] += y
    return out * (1 - mix) + wet * mix
def finish(y, name, out_dir, tail=.6, fade=.04):
    y = reverb(y, mix=.16 if tail < .8 else .22)
    # 앞뒤 정리
    nz = np.where(np.abs(y) > 1e-4)[0]; y = y[: nz[-1] + 1] if len(nz) else y
    f = int(SR * fade); y[-f:] *= np.linspace(1, 0, f)
    y = y / (np.max(np.abs(y)) + 1e-9) * .89
    st = np.stack([y, np.roll(y, int(SR * .0007))], 1)   # 아주 살짝 넓게
    raw = (st * 32767).astype("<i2").tobytes(); p = pathlib.Path(out_dir) / f"{name}.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "highpass=f=60,lowpass=f=12000,loudnorm=I=-20:TP=-2:LRA=7",
                    "-c:a", "libmp3lame", "-b:a", "160k", str(p)], input=raw, check=True)
def buf(d): return np.zeros(int(SR * d))
S = {}
# ---- 짧은 조작음
S["press"] = place(buf(.5), modal(N("G5"), .4, MARIMBA, .55, strike=.18, bright=.7), 0)
S["select"] = place(buf(.5), modal(N("C6"), .4, MARIMBA, .5, strike=.15, bright=.7), 0)
S["toggle-on"] = place(place(buf(.6), modal(N("G5"), .35, MARIMBA, .5, .12, .7), 0), modal(N("C6"), .45, MARIMBA, .55, .12, .7), .07)
S["progress-step"] = place(buf(.8), modal(N("E6"), .7, KALIMBA, .6, .06), 0)
S["drop"] = place(buf(.35), lp(modal(N("A5"), .25, WOOD, .7, .3)), 0)
# ---- 정답 / 오답 (오답은 겁주지 않게: 부드러운 나무 두 음, 내려가되 단조로 날카롭지 않게)
y = buf(1.2); place(y, modal(N("C6"), .9, KALIMBA, .75, .05), 0); place(y, modal(N("G6"), 1.0, KALIMBA, .85, .05), .09); place(y, modal(N("C7"), .9, CELESTA, .22), .16); S["success"] = y
y = buf(.8); place(y, lp(modal(N("E4"), .4, WOOD, .8, .15), 5), 0); place(y, lp(modal(N("C4"), .5, WOOD, .8, .15), 5), .13); S["error"] = y
y = buf(.8); place(y, lp(modal(N("A4"), .35, WOOD, .7, .15), 5), 0); place(y, lp(modal(N("A4"), .35, WOOD, .7, .15), 5), .16); S["warning"] = y
# ---- 알림·열기·닫기
y = buf(1.8); place(y, modal(N("E6"), 1.5, GLASS, .7), 0); place(y, modal(N("B5"), 1.5, GLASS, .6), .18); S["notification"] = y
def whoosh(d, up=True):
    t = env_t(d); n = rng.standard_normal(len(t)); out = np.zeros_like(t); a = 0.0
    cut = np.linspace(.006, .05, len(t)) if up else np.linspace(.05, .006, len(t))
    for i in range(len(t)): a += cut[i] * (n[i] - a); out[i] = a
    out = lp(out, 9); return out / (np.max(np.abs(out)) + 1e-9) * np.sin(np.pi * t / d) ** 2 * .9
y = buf(.7); place(y, whoosh(.28, True) * .5, 0); place(y, modal(N("G5"), .45, MARIMBA, .45, .08, .7), .2); S["open"] = y
y = buf(.7); place(y, whoosh(.25, False) * .45, 0); place(y, modal(N("C5"), .45, MARIMBA, .45, .08, .7), .18); S["close"] = y
# ---- 보너스(뽁) · 보상(반짝)
def bubble(d=.12, f0=420, f1=1300):
    t = env_t(d); f = f0 + (f1 - f0) * (t / d) ** .6; ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-t / .045) * np.minimum(1, t / .003); r = int(SR * .02); y[-r:] *= np.linspace(1, 0, r); return y
y = buf(1.0); place(y, bubble() * .8, 0); place(y, modal(N("E7"), .6, CELESTA, .25), .05); S["bonus"] = y
y = buf(2.0)
for k, n in enumerate(["C6", "E6", "G6", "C7", "E7"]): place(y, modal(N(n), 1.4, CELESTA, .55 + k * .05), k * .07)
place(y, modal(N("G7"), 1.2, GLASS, .18), .36); S["reward"] = y; S["chime"] = y.copy()
# ---- 큰 성공(팡파르): 마림바 상승 → 종 화음 길게
def fanfare(root="C"):
    y = buf(3.2)
    for k, n in enumerate(["C5", "E5", "G5", "C6"]): place(y, modal(N(n), .5, MARIMBA, .6, .1, .8), k * .09)
    for n, a in [("C5", .5), ("E5", .45), ("G5", .45), ("C6", .55), ("E6", .3)]: place(y, modal(N(n), 2.6, CELESTA, a), .42)
    for k, n in enumerate(["G6", "C7", "E7"]): place(y, modal(N(n), 1.6, GLASS, .16), .5 + k * .12)
    return y
S["achievement"] = fanfare(); S["level-up"] = fanfare(); S["complete"] = fanfare(); S["fanfare"] = fanfare()
y = buf(1.6)
for k, n in enumerate(["G5", "C6", "E6", "G6"]): place(y, modal(N(n), 1.0, KALIMBA, .6 + k * .06, .05), k * .08)
place(y, modal(N("C7"), 1.0, CELESTA, .3), .32); S["streak"] = y
out = sys.argv[1]
for k, v in S.items(): finish(v, k, out, tail=len(v) / SR)
print(len(S), "sounds")
