import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowCounterClockwise, PersonSimpleWalk, Play, Pause, ArrowLeft, ArrowRight, HandPointing, ListBullets } from "@phosphor-icons/react";
import { FOOD, caller } from "@art";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Art } from "@/components/Kiosk";
import { Go } from "@/components/Rows";
import { EPISODES, type Episode, type Scene } from "@/data/episodes";
import { practiceTo } from "@/lib/learn";
import { store } from "@/lib/store";
import { addStar, markDaily } from "@/lib/progress";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// 안심이 TV 재생(AC-TVR·AC-T1): 영상(큰 버튼·큰 자막·천천히) → 끝나면 '다 보셨어요' + 직접 해 보기. 영상을 못 불러오면 그림 슬라이드로.
export default function TvPage() {
  const { id = "" } = useParams(); const [run, setRun] = useState(0);
  const E = EPISODES.find(e => e.id === id);
  if (!E) return <Card className="p-6 text-center"><p className="text-[1.1rem] font-bold">없는 영상이에요.</p><Link to="/tv" className="mt-4 block font-extrabold text-coral underline">안심이 TV로</Link></Card>;
  return <TvRun key={`${id}-${run}`} E={E} onAgain={() => setRun(r => r + 1)} />;
}

const CtlBtn = ({ onClick, label, children, main, testId }: { onClick: () => void; label: string; children: React.ReactNode; main?: boolean; testId?: string }) => (
  <button onClick={onClick} aria-label={label} data-testid={testId}
    className={cn("flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl text-[0.85rem] font-extrabold", main ? "bg-coral text-[1.1rem] text-white shadow-[0_5px_0_#9e341c] active:translate-y-0.5" : "bg-white ring-1 ring-line")}>{children}</button>);

function TvRun({ E, onAgain }: { E: Episode; onAgain: () => void }) {
  const [mode, setMode] = useState<"video" | "slides" | "done">("video"), [first, setFirst] = useState<boolean | null>(null);
  const finish = () => {
    const s = store.get<string[]>("tv_seen", []), f = !s.includes(E.id);
    if (f) { store.set("tv_seen", [...s, E.id]); addStar(1); }
    markDaily("learn"); setFirst(f); setMode("done"); sfx("achievement"); say("다 보셨어요! 배운 대로 직접 해 볼까요?");
  };
  if (mode === "done") return <Done E={E} first={!!first} onAgain={onAgain} />;
  return (
    <div className="space-y-3">
      <p className="px-1 text-[1.1rem] font-extrabold leading-snug">{E.title}</p>
      {mode === "video" ? <Video E={E} onEnd={finish} onFail={() => setMode("slides")} /> : <Slides E={E} onEnd={finish} />}
      <p className="px-1 text-[0.8rem] font-semibold leading-relaxed text-sub" data-testid="tv-source">출처: {E.src}</p>
    </div>
  );
}

function Video({ E, onEnd, onFail }: { E: Episode; onEnd: () => void; onFail: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true), [slow, setSlow] = useState(false), [pct, setPct] = useState(0), [cap, setCap] = useState("");
  useEffect(() => {
    const el = v.current; if (!el) return;
    try { speechSynthesis.cancel(); } catch { /* 없음 */ }
    // 휴대폰에서는 영상 속 자막이 작아서, 지금 자막을 영상 아래에 크게 한 번 더 보여 준다
    const tr = el.textTracks[0]; if (tr) { tr.mode = "hidden"; tr.oncuechange = () => { const c = tr.activeCues?.[0] as VTTCue | undefined; setCap(c ? c.text : ""); }; }
    el.play().catch(() => setPaused(true));
    return () => { try { el.pause(); } catch { /* 이미 닫힘 */ } };
  }, []);
  const toggle = () => { const el = v.current!; sfx("press"); el.paused ? el.play().catch(() => {}) : el.pause(); };
  return (
    <>
      <div className="overflow-hidden rounded-[var(--radius-card)] bg-black shadow-lift">
        <video ref={v} src={E.video} playsInline preload="auto" crossOrigin="anonymous" data-testid="tv-video" className="aspect-video w-full"
          onPlay={() => setPaused(false)} onPause={() => setPaused(true)} onEnded={onEnd} onError={onFail} onClick={toggle}
          onTimeUpdate={e => { const el = e.currentTarget; if (el.duration) setPct((el.currentTime / el.duration) * 100); }}>
          <track kind="subtitles" srcLang="ko" label="한국어" src={E.video.replace(/\.mp4$/, ".vtt")} default />
        </video>
      </div>
      <span className="block h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-coral" style={{ width: `${pct}%` }} /></span>
      <p aria-live="polite" data-testid="tv-cap" className="min-h-[4.6rem] rounded-2xl bg-ink px-4 py-3 text-center text-[1.2rem] font-extrabold leading-relaxed text-white">{cap}</p>
      <div className="grid grid-cols-3 gap-2">
        <CtlBtn label="10초 뒤로" testId="tv-back" onClick={() => { sfx("press"); const el = v.current!; el.currentTime = Math.max(0, el.currentTime - 10); }}><ArrowCounterClockwise size={26} weight="bold" />10초 뒤로</CtlBtn>
        <CtlBtn label={paused ? "재생" : "멈춤"} testId="tv-toggle" main onClick={toggle}>{paused ? <><Play size={28} weight="fill" />재생</> : <><Pause size={28} weight="fill" />멈춤</>}</CtlBtn>
        <CtlBtn label={slow ? "보통 속도" : "천천히"} testId="tv-slow" onClick={() => { sfx("press"); const el = v.current!; const s = !slow; el.playbackRate = s ? 0.85 : 1; setSlow(s); }}><PersonSimpleWalk size={26} weight="bold" />{slow ? "보통 속도" : "천천히"}</CtlBtn>
      </div>
    </>
  );
}

// 영상 대신 그림 슬라이드(장면마다 자막 길이에 맞춰 넘어감, 이전·멈춤·다음)
function SceneArt({ s }: { s: Scene }) {
  if (s.k === "mascot") return <Ansimi mood={s.mood} listen className="size-36" />;
  if (s.k === "caller") return <Art svg={caller(s.who)} className="size-28" />;
  if (s.k === "food") return <Art svg={FOOD.latte()} className="size-36" />;
  if (s.k === "big") return <span className="text-[5rem] leading-none" aria-hidden="true">{s.emoji}</span>;
  if (s.k === "sms") return <span className="block w-full max-w-[300px] break-words rounded-3xl rounded-bl-md bg-white p-4 text-left text-[1.05rem] font-semibold leading-relaxed text-ink shadow-lift">{s.text}</span>;
  return (
    <span className="flex max-w-[320px] flex-col items-center gap-3 text-center">
      <span className="grid size-20 place-items-center rounded-full text-[2.2rem] font-black text-white" style={{ background: s.color ?? "#FF5A3C" }}>{s.n}</span>
      <b className="break-words text-[1.15rem] font-extrabold leading-snug text-white">{s.text}</b>
    </span>);
}
function Slides({ E, onEnd }: { E: Episode; onEnd: () => void }) {
  const [i, setI] = useState(0), [paused, setPaused] = useState(false), n = E.scenes.length;
  useEffect(() => {
    if (i >= n) { onEnd(); return; }
    const cap = E.scenes[i][1]; say(cap.replace(/·/g, ","));
    if (paused) return;
    const t = window.setTimeout(() => setI(x => x + 1), Math.max(4200, cap.length * 150));
    return () => window.clearTimeout(t);
  }, [i, paused]);
  if (i >= n) return null;
  const [scene, cap] = E.scenes[i];
  return (
    <>
      <div data-testid="tv-slide" className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-b from-[#2b2f55] to-[#151933] shadow-lift">
        <span className="absolute left-3 top-3 rounded-full bg-white/15 px-3 py-1 text-[0.75rem] font-extrabold text-white">안심이 TV · 그림으로 보기</span>
        <motion.div key={i} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="grid min-h-[240px] place-items-center px-5 pb-6 pt-12"><SceneArt s={scene} /></motion.div>
      </div>
      <span className="block h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-coral transition-[width]" style={{ width: `${((i + 1) / n) * 100}%` }} /></span>
      <p aria-live="polite" data-testid="tv-cap" className="min-h-[4.6rem] rounded-2xl bg-ink px-4 py-3 text-center text-[1.15rem] font-extrabold leading-relaxed text-white">{cap}</p>
      <div className="grid grid-cols-3 gap-2">
        <CtlBtn label="이전 장면" onClick={() => { sfx("press"); setI(x => Math.max(0, x - 1)); }}><ArrowLeft size={26} weight="bold" />이전</CtlBtn>
        <CtlBtn label={paused ? "재생" : "멈춤"} main onClick={() => { sfx("press"); setPaused(p => !p); }}>{paused ? <><Play size={28} weight="fill" />재생</> : <><Pause size={28} weight="fill" />멈춤</>}</CtlBtn>
        <CtlBtn label="다음 장면" testId="tv-next" onClick={() => { sfx("press"); setI(x => x + 1); }}><ArrowRight size={26} weight="bold" />다음</CtlBtn>
      </div>
    </>
  );
}

function Done({ E, first, onAgain }: { E: Episode; first: boolean; onAgain: () => void }) {
  const nav = useNavigate();
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="space-y-4">
      <Card className="overflow-hidden text-center">
        <div className="bg-gradient-to-b from-honey-soft to-white px-5 pb-6 pt-7">
          <Ansimi mood="joy" cheer={1} className="mx-auto size-28" />
          <p className="mt-2 text-[1.6rem] font-extrabold">다 보셨어요!</p>
          <p className="mt-1 text-[1rem] font-bold text-sub">{first ? "별 1개를 받았어요 ⭐ · 오늘의 '배우기' 완료" : "복습 최고예요!"}</p>
          <p className="mt-2 text-[0.95rem] font-semibold text-ink-2">{E.title}</p>
        </div>
      </Card>
      <Button className="w-full bg-honey text-ink shadow-[0_6px_0_#b9860f]" asChild><Go to={practiceTo(E.practice)} label="배운 대로 직접 해 보기"><HandPointing size={26} weight="fill" />배운 대로 직접 해 보기</Go></Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="md" onClick={onAgain}><ArrowCounterClockwise size={22} weight="bold" />다시 보기</Button>
        <Button variant="secondary" size="md" onClick={() => nav("/tv")}><ListBullets size={22} weight="fill" />다른 영상</Button>
      </div>
    </motion.div>
  );
}
