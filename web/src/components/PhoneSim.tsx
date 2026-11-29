import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretLeft, CaretRight, HandTap, CheckCircle, BatteryFull, WifiHigh, Phone as PhoneIcon } from "@phosphor-icons/react";
import type { Scene, App, Row, El } from "@/data/lessonScreens";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

// 배움 교실 '휴대폰 따라 하기': 실제 휴대폰과 같은 배치의 화면에서 누를 곳이 반짝이고(손가락 표시), 직접 눌러 다음 화면으로 간다.
// 틀린 곳을 누르면 그 줄이 살짝 흔들리고 '반짝이는 곳'을 다시 알려 준다. 막대(슬라이더)는 손가락으로 밀면 예시 글자가 실제로 커진다.
// 기록·점수 없음 — 연습만. 끝나면 onDone(). 데이터: web/src/data/lessonScreens.ts
export function PhoneSim({ scenes, onDone, label }: { scenes: Scene[]; onDone?: () => void; label: string }) {
  const [i, setI] = useState(0), [done, setDone] = useState(false), [miss, setMiss] = useState<string | null>(null);
  const s = scenes[Math.min(i, scenes.length - 1)];
  const first = useRef(true), box = useRef<HTMLDivElement>(null), hint = useRef<HTMLDivElement>(null);
  useEffect(() => { if (first.current) { first.current = false; return; } if (!done) say(s.hint); }, [i]);   // 첫 장면은 강의 안내 음성이 대신 읽음
  // 휴대폰 화면 전체(아래 탭 줄까지)가 앱 아래 메뉴에 가리지 않게 보이도록
  // 장면이 바뀔 때마다: ① 휴대폰 전체가 보이게 ② 그래도 반짝이는 곳이 휴대폰 안 목록 아래나 앱 아래 메뉴에 가려 있으면 그곳을 가운데로
  //    가운데로 끌어오면 위의 노란 안내가 화면 밖으로 밀려나므로, 가려진 만큼만 움직인다. 숫자판처럼 장면은 그대로인데 누를 곳이 바뀌면 누를 때마다 다시 본다.
  const behavior = (): ScrollBehavior => matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const reveal = () => {
    const el = box.current, t = el?.querySelector<HTMLElement>("[data-target]"); if (!t) return;
    const list = t.closest<HTMLElement>(".overflow-y-auto");
    if (list) { const f = list.getBoundingClientRect(), r = t.getBoundingClientRect();
      if (r.bottom > f.bottom - 6) list.scrollBy({ top: r.bottom - f.bottom + 16, behavior: behavior() });
      else if (r.top < f.top) list.scrollBy({ top: r.top - f.top - 12, behavior: behavior() }); }
    // 노란 안내는 머리글 아래에 붙어 있다(2026-11-29) → 위쪽 한계는 '머리글 + 안내' 아래
    const r = t.getBoundingClientRect(), nav = document.querySelector("nav[aria-label='주 메뉴']")?.getBoundingClientRect().top ?? innerHeight;
    const top = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 70) + (hint.current?.getBoundingClientRect().height ?? 0) + 12;
    if (r.bottom > nav - 12) window.scrollBy({ top: r.bottom - nav + 28, behavior: behavior() });
    else if (r.top < top) window.scrollBy({ top: r.top - top - 8, behavior: behavior() });
  };
  // 다 하면 '아래 다음을 눌러 주세요' → 그 '다음' 버튼이 아래 메뉴에 가리지 않게 올려 준다
  const showNext = () => setTimeout(() => {
    const nx = [...document.querySelectorAll<HTMLElement>("main button")].find(b => !b.closest("[data-testid=phone-sim]") && !!b.textContent?.trim().startsWith("다음"));
    const nav = document.querySelector("nav[aria-label='주 메뉴']")?.getBoundingClientRect().top ?? innerHeight, r = nx?.getBoundingClientRect();
    if (r && r.bottom > nav - 12) window.scrollBy({ top: r.bottom - nav + 24, behavior: behavior() });
  }, 400);
  useEffect(() => { const el = box.current; if (!el) return;
    const a = setTimeout(() => el.scrollIntoView({ block: "nearest", behavior: behavior() }), 250);
    const b = setTimeout(reveal, 800), c = setTimeout(reveal, 1700);   // 처음 열 때(자료 받는 중) 늦게 자리 잡는 경우까지
    return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); }; }, [i]);

  const [why, setWhy] = useState<string | null>(null);
  const ok = () => {
    sfx("press"); setMiss(null); setWhy(null);
    if (i + 1 < scenes.length) setI(i + 1);
    else { setDone(true); sfx("success"); say("잘하셨어요! 아래 '다음'을 눌러 주세요."); onDone?.(); showNext(); }
  };
  // 틀린 곳: 그 자리에 정해 둔 설명(why)이 있으면 그걸(예: 가짜 은행 앱, 1234 같은 쉬운 비밀번호), 없으면 '반짝이는 곳' 안내
  const wrong = (id: string) => {
    const w = whyOf(s, id); sfx("error"); setMiss(id); setWhy(w);
    say(w ?? "거기가 아니에요. 반짝이는 곳을 눌러 보세요.");
  };
  const tap = (id: string) => { if (done) return; if (id === ("target" in s ? s.target : "")) ok(); else wrong(id); };
  const darkBar = s.k === "home" || (s.k === "free" && !!s.dark);

  return (
    <div ref={box} className="scroll-mb-28 scroll-mt-20 space-y-3" data-testid="phone-sim" data-scene={i} data-done={done || undefined}
      onClickCapture={() => setTimeout(reveal, 350)}>
      {/* 휴대폰 화면을 누르다 보면 위의 안내(할 일·틀린 이유·잘하셨어요)가 화면 밖으로 밀렸다(2026-11-29 시연) → 머리글 아래에 붙인다 */}
      <div ref={hint} className={cn("sticky top-[var(--hdr,73px)] z-20 flex items-start gap-2 rounded-2xl p-3 text-[1.02rem] font-bold leading-relaxed shadow-card ring-1 ring-black/5", done ? "bg-teal-soft text-[#0a524c]" : why ? "bg-coral-soft text-[#8e2a14]" : "bg-honey-soft text-[#6b4600]")} role="status" data-testid="sim-hint">
        {done ? <CheckCircle size={24} weight="fill" className="mt-0.5 shrink-0" /> : <HandTap size={24} weight="fill" className="mt-0.5 shrink-0" />}
        <span>{done ? "잘하셨어요! 아래 '다음'을 눌러 주세요." : why ? <>{why} <b className="font-extrabold">반짝이는 곳을 눌러 보세요.</b></> : s.hint}</span>
      </div>
      <div className="mx-auto w-full max-w-[340px] rounded-[2.4rem] bg-[#1c1916] p-2 shadow-lift" aria-label={`${label} 연습 화면`}>
        <div className={cn("relative flex h-[clamp(18rem,calc(100svh-var(--hdr,73px)-var(--nav,95px)-9rem),26.5rem)] flex-col overflow-hidden rounded-[2rem]", bg(s))} style={s.k === "free" ? { background: s.bg } : undefined}>
          <StatusBar dark={darkBar} />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={i} className="relative flex min-h-0 flex-1 flex-col" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -60, opacity: 0 }} transition={{ duration: 0.22 }}>
              {s.k === "home" && <Home s={s} tap={tap} miss={miss} done={done} />}
              {s.k === "list" && <List s={s} tap={tap} miss={miss} done={done} />}
              {s.k === "slider" && <Slider s={s} onGoal={ok} done={done} />}
              {s.k === "free" && <Free s={s} tap={tap} miss={miss} done={done} />}
              {s.k === "keypad" && <Keypad s={s} onDone={ok} onMiss={wrong} done={done} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      {scenes.length > 1 && <p className="text-center text-[0.85rem] font-extrabold text-sub">화면 {Math.min(i + 1, scenes.length)} / {scenes.length}</p>}
    </div>
  );
}

const bg = (s: Scene) => s.k === "home" ? "bg-gradient-to-b from-[#7fa6c9] via-[#a9c2d6] to-[#e7d9c8]" : s.k === "free" ? "" : s.os === "kakao" ? "bg-white" : s.os === "iphone" ? "bg-[#f2f2f7]" : "bg-[#f4f4f6]";
function whyOf(s: Scene, id: string): string | null {
  if (s.k === "home") return [...s.apps, ...(s.dock ?? [])].find(a => a.id === id)?.why ?? null;
  if (s.k === "list") return s.groups.flat().find(r => r.id === id)?.why ?? null;
  if (s.k === "free") return s.els.find(e => e.id === id)?.why ?? null;
  return null;
}

function StatusBar({ dark }: { dark?: boolean }) {
  return (
    <div className={cn("flex shrink-0 items-center justify-between px-5 pb-1 pt-2.5 text-[0.72rem] font-bold", dark ? "text-white" : "text-[#1c1916]")} aria-hidden>
      <span>9:41</span><span className="h-5 w-20 rounded-full bg-[#1c1916]" /><span className="flex items-center gap-1"><WifiHigh size={13} weight="bold" /><BatteryFull size={15} weight="fill" /></span>
    </div>);
}

// 누를 곳: 반짝이는 테두리 + 손가락. 틀린 곳: 살짝 흔들림.
const glow = "relative z-10 animate-[simGlow_1.4s_ease-in-out_infinite]";
const Finger = () => <motion.span aria-hidden className="pointer-events-none absolute -bottom-3 right-1 z-20 text-coral drop-shadow" animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 1 }}><HandTap size={30} weight="fill" /></motion.span>;
const shake = { x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.35 } };

function Home({ s, tap, miss, done }: { s: Extract<Scene, { k: "home" }>; tap: (id: string) => void; miss: string | null; done: boolean }) {
  const icon = (a: App) => { const on = a.id === s.target && !done;
    return (
      <motion.button key={a.id + (miss === a.id ? "m" : "")} animate={miss === a.id ? shake : undefined} onClick={() => tap(a.as ?? a.id)} data-sim={a.id} data-target={on || undefined}
        className="relative flex min-h-[4.6rem] flex-col items-center gap-1 rounded-2xl" aria-label={a.label}>
        <span className={cn("grid size-[3.1rem] place-items-center rounded-[1.05rem] text-white shadow-sm", on && glow)} style={{ background: a.bg }}><a.icon size={28} weight="fill" /></span>
        <span className="text-[0.74rem] font-bold text-white [text-shadow:0_1px_2px_rgba(0,0,0,.45)]">{a.label}</span>
        {on && <Finger />}
      </motion.button>); };
  return (
    <div className="flex flex-1 flex-col justify-between px-4 pb-4 pt-6">
      <div className="grid grid-cols-4 gap-x-2 gap-y-4">{s.apps.map(icon)}</div>
      {s.dock && <div className="grid grid-cols-4 gap-2 rounded-[1.6rem] bg-white/30 p-2 backdrop-blur">{s.dock.map(icon)}</div>}
    </div>);
}

function List({ s, tap, miss, done }: { s: Extract<Scene, { k: "list" }>; tap: (id: string) => void; miss: string | null; done: boolean }) {
  const ios = s.os === "iphone", kakao = s.os === "kakao";
  const row = (r: Row, last: boolean) => { const on = r.id === s.target && !done;
    return (
      <motion.button key={r.id + (miss === r.id ? "m" : "")} animate={miss === r.id ? shake : undefined} onClick={() => tap(r.id)} data-sim={r.id} data-target={on || undefined}
        className={cn("flex min-h-[3.1rem] w-full items-center gap-3 px-3 text-left", !last && (ios ? "border-b border-[#e3e3e8]" : ""), on && cn(glow, "rounded-xl bg-white"))}>
        {r.icon && <span className={cn("grid shrink-0 place-items-center text-white", ios ? "size-7 rounded-[0.45rem]" : "size-8 rounded-full")} style={{ background: r.bg }}><r.icon size={ios ? 17 : 19} weight="fill" /></span>}
        <span className="min-w-0 flex-1"><span className="block text-[0.98rem] font-semibold text-[#1c1916]">{r.label}</span>{r.sub && <span className="block text-[0.74rem] font-medium text-[#6b6f78]">{r.sub}</span>}</span>
        {r.toggle ? <span className="h-6 w-10 shrink-0 rounded-full bg-[#d6d6db] p-0.5"><span className="block size-5 rounded-full bg-white shadow" /></span>
          : ios ? <CaretRight size={16} weight="bold" className="shrink-0 text-[#b8b8be]" /> : null}
        {on && <Finger />}
      </motion.button>); };
  const topBtn = (t: { id: string; icon: React.ComponentType<{ size?: number; weight?: "bold" | "fill" }>; label: string }) => { const on = t.id === s.target && !done;
    return (
      <motion.button key={t.id + (miss === t.id ? "m" : "")} animate={miss === t.id ? shake : undefined} onClick={() => tap(t.id)} aria-label={t.label} data-sim={t.id} data-target={on || undefined}
        className={cn("relative grid size-11 place-items-center rounded-full text-[#1c1916]", on && glow)}><t.icon size={26} weight="bold" />{on && <Finger />}</motion.button>); };
  return (
    <>
      <div className="shrink-0 px-3 pt-1">
        {s.back && <button onClick={() => tap("__back")} className={cn("flex min-h-10 items-center gap-0.5 text-[0.95rem] font-semibold", ios ? "text-[#0a6cf0]" : "text-[#1c1916]")}><CaretLeft size={20} weight="bold" />{ios ? s.back : ""}</button>}
        <div className="flex items-center justify-between">
          <h3 className={cn("font-extrabold text-[#1c1916]", kakao ? "py-1 text-[1.25rem]" : ios ? "pb-2 text-[1.75rem]" : "pb-2 pt-2 text-[1.6rem]")}>{s.title}</h3>
          {s.top && <div className="flex gap-1">{s.top.map(topBtn)}</div>}
        </div>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        {s.groups.map((g, gi) => (
          <div key={gi} className={cn("overflow-visible", kakao ? "" : "rounded-2xl bg-white", ios && "rounded-xl")}>{g.map((r, ri) => row(r, ri === g.length - 1))}</div>))}
      </div>
      {s.tabs && (
        <div className="grid shrink-0 grid-cols-5 border-t border-[#ececec] bg-white px-1 pb-2 pt-1">
          {s.tabs.map(t => { const on = t.id === s.target && !done;
            return (
              <motion.button key={t.id + (miss === t.id ? "m" : "")} animate={miss === t.id ? shake : undefined} onClick={() => tap(t.id)} data-sim={t.id} data-target={on || undefined}
                className={cn("relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[#1c1916]", on && glow)} aria-label={t.label}>
                <t.icon size={24} weight={t.id === "friends" ? "fill" : "regular"} /><span className="text-[0.66rem] font-bold">{t.label}</span>{on && <Finger />}
              </motion.button>); })}
        </div>)}
    </>);
}

function Slider({ s, onGoal, done }: { s: Extract<Scene, { k: "slider" }>; onGoal: () => void; done: boolean }) {
  const [v, setV] = useState(s.start), ios = s.os === "iphone";
  const size = 0.85 + v * 0.13;
  useEffect(() => { if (!done && v >= s.goal) onGoal(); }, [v]);
  return (
    <>
      <div className="shrink-0 px-3 pt-1">
        {s.back && <span className={cn("flex min-h-10 items-center gap-0.5 text-[0.95rem] font-semibold", ios ? "text-[#0a6cf0]" : "text-[#1c1916]")}><CaretLeft size={20} weight="bold" />{ios ? s.back : ""}</span>}
        <h3 className={cn("pb-2 font-extrabold text-[#1c1916]", ios ? "text-[1.5rem]" : "pt-2 text-[1.5rem]")}>{s.title}</h3>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 pb-4">
        <div className="grid min-h-[9.5rem] place-items-center rounded-2xl bg-white p-4 text-center" data-testid="sim-sample">
          <p className="font-semibold leading-snug text-[#1c1916] transition-[font-size] duration-150" style={{ fontSize: `${size}rem` }}>{s.sample}</p>
        </div>
        <div className={cn("rounded-2xl bg-white p-4", !done && v < s.goal && glow)}>
          {s.label && <p className="mb-2 text-[0.95rem] font-semibold text-[#1c1916]">{s.label}</p>}
          <div className="flex items-center gap-3">
            <span className="text-[0.8rem] font-bold text-[#1c1916]">가</span>
            <input type="range" min={0} max={s.steps} step={1} value={v} onChange={e => { setV(+e.target.value); sfx("press"); }} aria-label={s.label || "글자 크기"}
              className="sim-range h-12 flex-1 cursor-pointer" data-testid="sim-slider" style={{ "--p": `${(v / s.steps) * 100}%` } as React.CSSProperties} />
            <span className="text-[1.35rem] font-bold text-[#1c1916]">가</span>
          </div>
          {!done && v < s.goal && <p className="mt-1 text-right text-[0.8rem] font-extrabold text-coral">→ 오른쪽으로 밀어요</p>}
        </div>
        {s.extra && <div className="rounded-2xl bg-white">{s.extra.map(r => (
          <div key={r.id} className="flex min-h-[3rem] items-center justify-between px-4"><span className="text-[0.98rem] font-semibold">{r.label}</span><span className="h-6 w-10 rounded-full bg-[#d6d6db] p-0.5"><span className="block size-5 rounded-full bg-white shadow" /></span></div>))}</div>}
      </div>
    </>);
}

// ── 자유 배치 화면: 전화 받기·카메라·문자·지도처럼 목록이 아닌 화면. 위치·크기는 화면의 % ──
const GESTURE_SAY: Record<NonNullable<El["gesture"]>, string> = {
  "swipe-right": "손가락을 댄 채로 오른쪽으로 쭉 밀어 보세요.", "swipe-up": "손가락을 댄 채로 위로 쭉 밀어 보세요.",
  "swipe-any": "손가락을 댄 채로 옆이나 위로 쭉 밀어 보세요.", "pull-down": "손가락을 댄 채로 아래로 쭉 쓸어내려 보세요.",
  long: "손가락으로 누른 채 1초쯤 기다려 보세요.",
};
const FINGER_MOVE: Record<NonNullable<El["gesture"]>, { x?: number[]; y?: number[] }> = {
  "swipe-right": { x: [0, 40, 40] }, "swipe-up": { y: [0, -36, -36] }, "swipe-any": { x: [0, 30, 30], y: [0, -20, -20] }, "pull-down": { y: [0, 44, 44] }, long: { y: [0, 2, 0] },
};
function Free({ s, tap, miss, done }: { s: Extract<Scene, { k: "free" }>; tap: (id: string) => void; miss: string | null; done: boolean }) {
  const [warn, setWarn] = useState(false);
  return (
    <div className="relative flex-1" data-testid="sim-free">
      {s.els.map(e => <ElView key={e.id + (miss === e.id ? "m" : "")} e={e} on={e.id === s.target && !done} shaking={miss === e.id}
        tap={tap} onGestureTap={() => { setWarn(true); say(GESTURE_SAY[e.gesture!]); }} />)}
      {warn && !done && s.els.find(e => e.id === s.target)?.gesture && (
        <p className="absolute inset-x-3 bottom-3 z-30 rounded-xl bg-black/75 p-2 text-center text-[0.85rem] font-bold text-white">{GESTURE_SAY[s.els.find(e => e.id === s.target)!.gesture!]}</p>)}
    </div>);
}

function ElView({ e, on, shaking, tap, onGestureTap }: { e: El; on: boolean; shaking: boolean; tap: (id: string) => void; onGestureTap: () => void }) {
  const t = e.t ?? "btn", interactive = e.tap ?? !["text", "box", "map", "track"].includes(t);
  const st: React.CSSProperties = { left: `${e.x}%`, top: `${e.y}%`, width: `${e.w}%`, height: `${e.h}%`, background: e.bg, color: e.fg, fontSize: e.fs ? `${e.fs}rem` : undefined, border: e.border };
  const radius = { full: "rounded-full", xl: "rounded-2xl", md: "rounded-lg", none: "" }[e.r ?? "md"];
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const g = useRef<{ x: number; y: number; t: number; timer?: number; okd?: boolean } | null>(null);
  const body = (
    <>
      {t === "photo" && <Photo v={e.v ?? 0} />}
      {t === "qr" && <QR />}
      {t === "map" && <MapArt />}
      {e.icon && <e.icon size={e.is ?? 24} weight={e.iw ?? "fill"} className="shrink-0" />}
      {e.label && <span className={cn("whitespace-pre-line leading-tight", t === "input" && "flex-1 text-left opacity-60")} style={{ fontWeight: e.fw ?? 700 }}>{e.label}</span>}
      {on && <Finger />}
    </>);
  const cls = cn("absolute flex items-center gap-1.5 overflow-visible", e.al === "left" ? "justify-start px-3 text-left" : "justify-center text-center", radius, on && glow);
  if (!interactive) return <div className={cn(cls, "pointer-events-none")} style={st} aria-hidden={t !== "text"}>{body}</div>;
  if (!e.gesture) return (
    <motion.button className={cls} style={st} onClick={() => tap(e.as ?? e.id)} data-sim={e.id} data-target={on || undefined} aria-label={e.aria ?? e.label} animate={shaking ? shake : undefined}>{body}</motion.button>);
  // 몸짓(밀기·쓸어내리기·길게 누르기): 손가락을 따라 조금 움직이고, 충분히 밀거나 오래 누르면 성공. 그냥 톡 누르면 하는 법을 알려 준다.
  const need = 55, gest = e.gesture;
  const success = () => { if (g.current) g.current.okd = true; setDrag({ x: 0, y: 0 }); tap(e.id); };
  return (
    <motion.button className={cn(cls, "touch-none select-none")} style={{ ...st, transform: `translate(${drag.x}px, ${drag.y}px)` }} data-sim={e.id} data-target={on || undefined} data-gesture={gest}
      aria-label={(e.aria ?? e.label ?? "") + " (" + GESTURE_SAY[gest] + ")"} animate={shaking ? shake : undefined}
      onKeyDown={k => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); success(); } }}
      onPointerDown={p => { (p.target as Element).setPointerCapture?.(p.pointerId); g.current = { x: p.clientX, y: p.clientY, t: Date.now() };
        if (gest === "long") g.current.timer = window.setTimeout(success, 650); }}
      onPointerMove={p => { const c = g.current; if (!c || c.okd) return; const dx = p.clientX - c.x, dy = p.clientY - c.y;
        if (gest === "long") { if (Math.hypot(dx, dy) > 12) clearTimeout(c.timer); return; }
        setDrag({ x: gest === "swipe-up" || gest === "pull-down" ? 0 : Math.max(-10, Math.min(dx, 120)), y: gest === "swipe-right" ? 0 : Math.max(-120, Math.min(dy, 120)) });
        const okNow = gest === "swipe-right" ? dx > need : gest === "swipe-up" ? dy < -need : gest === "pull-down" ? dy > need : Math.hypot(dx, dy) > need;
        if (okNow) success(); }}
      onPointerUp={() => { const c = g.current; g.current = null; if (!c) return; clearTimeout(c.timer); setDrag({ x: 0, y: 0 });
        if (!c.okd) { if (on) onGestureTap(); else tap(e.id); } }}
      onPointerCancel={() => { const c = g.current; if (c) clearTimeout(c.timer); g.current = null; setDrag({ x: 0, y: 0 }); }}>
      {body}
      {on && <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-20 -ml-3 -mt-2 text-white drop-shadow-[0_1px_3px_rgba(0,0,0,.6)]"
        animate={FINGER_MOVE[gest]} transition={{ repeat: Infinity, duration: 1.6, times: [0, 0.6, 1] }}><HandTap size={30} weight="fill" /></motion.span>}
    </motion.button>);
}

// 키패드: 정해진 연습 번호를 한 자리씩(다음 누를 숫자가 반짝) → 마지막에 통화(초록) 또는 '연락처에 추가'
function Keypad({ s, onDone, onMiss, done }: { s: Extract<Scene, { k: "keypad" }>; onDone: () => void; onMiss: (id: string) => void; done: boolean }) {
  const [n, setN] = useState(0), all = n >= s.number.length, typed = s.number.slice(0, n);
  const fmt = typed.length > 7 ? `${typed.slice(0, 3)}-${typed.slice(3, 7)}-${typed.slice(7)}` : typed.length > 3 ? `${typed.slice(0, 3)}-${typed.slice(3)}` : typed;
  const press = (k: string) => { if (done) return; if (!all && k === s.number[n]) { sfx("press"); setN(n + 1); } else if (all && k === s.then) onDone(); else onMiss(k); };
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
  return (
    <div className="flex flex-1 flex-col px-5 pb-4">
      <p className="min-h-10 pt-3 text-center text-[1.6rem] font-semibold tracking-wide text-[#1c1916]" data-testid="sim-typed">{fmt || " "}</p>
      <p className="min-h-6 text-center text-[0.8rem] font-bold text-[#6b6f78]">{!all ? <>연습 번호 <b className="text-[#1c1916]">{s.number.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3")}</b></> : ""}</p>
      {s.then === "add" && <button onClick={() => press("add")} data-sim="add" data-target={(all && !done) || undefined}
        className={cn("relative mx-auto mt-1 min-h-10 rounded-full px-4 text-[0.95rem] font-bold text-[#0a6cf0]", all && !done && glow)}>연락처에 추가{all && !done && <Finger />}</button>}
      <div className="mt-auto grid grid-cols-3 gap-x-5 gap-y-2.5 px-2">
        {keys.map(k => { const on = !all && k === s.number[n] && !done;
          return (
            <button key={k} onClick={() => press(k)} data-sim={"k" + k} data-target={on || undefined} aria-label={k}
              className={cn("relative mx-auto grid size-[3.6rem] place-items-center rounded-full bg-[#e9e9ee] text-[1.55rem] font-semibold text-[#1c1916]", on && glow)}>{k}{on && <Finger />}</button>); })}
      </div>
      <button onClick={() => press("call")} data-sim="call" data-target={(all && s.then === "call" && !done) || undefined} aria-label="통화"
        className={cn("relative mx-auto mt-3 grid size-[3.6rem] place-items-center rounded-full bg-[#2fa36b] text-white", all && s.then === "call" && !done && glow)}>
        <PhoneIcon size={28} weight="fill" />{all && s.then === "call" && !done && <Finger />}</button>
    </div>);
}

// 그림 부품(사진·QR·지도) — 실제 사진·상표 없이 단순한 그림
function Photo({ v }: { v: number }) {
  const P = [["#f7c873", "#e8735a", "#7cc28f"], ["#9fd3f0", "#5aa0d8", "#f2e3c6"], ["#f5b5c8", "#d9457e", "#fff2c2"], ["#b9e4c9", "#3f9e6e", "#f4f1e8"], ["#ffd9a8", "#c9472a", "#8ec5ff"], ["#d7ccf5", "#6457d6", "#ffe0a3"]][v % 6];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full rounded-[inherit]" aria-hidden>
      <rect width="100" height="100" fill={P[0]} /><circle cx="72" cy="28" r="13" fill="#fff" opacity=".7" />
      <path d="M0 78 Q25 52 50 70 T100 62 V100 H0Z" fill={P[2]} /><path d="M0 88 Q30 66 60 84 T100 80 V100 H0Z" fill={P[1]} opacity=".85" />
    </svg>);
}
function QR() {
  const cells: [number, number][] = [];
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { const f = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13); if (!f && ((x * 7 + y * 13 + x * y) % 3 === 0)) cells.push([x, y]); }
  const fin = (x: number, y: number) => <g key={`${x}${y}`}><rect x={x} y={y} width="7" height="7" fill="#111" /><rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" /><rect x={x + 2} y={y + 2} width="3" height="3" fill="#111" /></g>;
  return (
    <svg viewBox="-1 -1 23 23" className="size-full" aria-hidden><rect x="-1" y="-1" width="23" height="23" fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#111" />)}{fin(0, 0)}{fin(14, 0)}{fin(0, 14)}</svg>);
}
function MapArt() {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      <rect width="100" height="100" fill="#eef2e6" /><rect x="62" y="8" width="30" height="22" rx="3" fill="#cfe8c4" /><rect x="6" y="60" width="24" height="30" rx="3" fill="#cfe8c4" />
      <path d="M-5 40 L105 52" stroke="#fff" strokeWidth="7" /><path d="M40 -5 L50 105" stroke="#fff" strokeWidth="6" /><path d="M-5 80 Q40 70 105 90" stroke="#ffe29a" strokeWidth="5" fill="none" />
      <path d="M70 -5 L78 105" stroke="#fff" strokeWidth="4" /><path d="M85 60 Q90 66 96 64" stroke="#9cc9f0" strokeWidth="6" fill="none" />
    </svg>);
}
