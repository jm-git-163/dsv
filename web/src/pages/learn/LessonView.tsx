import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, ShieldCheck, CheckCircle, HandPointing, Trophy, ListBullets, XCircle } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FbBox } from "@/components/Phone";
import { Go } from "@/components/Rows";
import { useLearn, finishLesson, practiceTo, type Lesson } from "@/lib/learn";
import { store } from "@/lib/store";
import { myDevice } from "@/lib/device";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { LoadOrFail, Bar } from "./Classroom";
import { Ansimi } from "@/components/Ansimi";
import { PhoneSim } from "@/components/PhoneSim";
import { LESSON_SCREENS as BASE_SCREENS } from "@/data/lessonScreens";
import { MORE_SCREENS } from "@/data/lessonScreensMore";
const LESSON_SCREENS = { ...BASE_SCREENS, ...MORE_SCREENS };

type Dev = "galaxy" | "iphone" | null;
// 강의 한 개: 단계(1~n) → 꼭 기억해요(출처·확인 날짜, 직접 해 보기) → 확인 퀴즈 → 완료(AC-LR·AC-L1·AC-L2)
export default function LessonPage() {
  const { cid = "", lid = "" } = useParams();
  return <LessonRun key={lid} cid={cid} lid={lid} />;
}

function LessonRun({ cid, lid }: { cid: string; lid: string }) {
  const nav = useNavigate(); const { d, err } = useLearn();
  const [step, setStep] = useState(0), [dev, setDev] = useState<Dev>(myDevice());
  const [ans, setAns] = useState<number | null>(null), [first, setFirst] = useState<boolean | null>(null);
  const L: Lesson | undefined = d?.lessons[lid], c = d?.courses.find(x => x.id === cid);
  const n = L?.steps.length ?? 0, qn = L?.quiz.length ?? 0, k = step - n - 1;
  const phase = !L ? "none" : step < n ? "step" : step === n ? "safety" : k < qn ? "quiz" : "done";

  useEffect(() => { window.scrollTo({ top: 0 }); setAns(null); }, [step]);
  useEffect(() => {
    if (!L) return;
    if (phase === "step") { const s = L.steps[step], t = pick(s, dev); say(`${step + 1}번. ${s.t}. ${t ?? [s.galaxy && "갤럭시는 " + s.galaxy, s.iphone && "아이폰은 " + s.iphone].filter(Boolean).join(" ")}`); }
    if (phase === "safety") say("꼭 기억해요. " + L.safety.join(" "));
    if (phase === "quiz") { const q = L.quiz[k]; say(q.q + " " + q.o.map((o, i) => `${i + 1}번, ${o}`).join(". ")); }
    if (phase === "done" && first === null) { const f = finishLesson(lid); setFirst(f); sfx("achievement"); say(`${L.title} 완료! 잘하셨어요.`); }
  }, [L, step]);

  if (!d) return <LoadOrFail err={err} />;
  if (!L || !c) return <Card className="p-6 text-center"><p className="text-[1.1rem] font-bold">없는 강의예요.</p><Link to="/classroom" className="mt-4 block font-extrabold text-coral underline">배움 교실로</Link></Card>;
  const next = () => { sfx("press"); setStep(s => s + 1); };
  const head = (label: string, pct?: number) => (
    <div className="flex items-center gap-3 px-1 text-[0.92rem] font-extrabold text-sub"><span className="shrink-0">{label}</span>{pct !== undefined && <Bar pct={pct} className="flex-1" />}</div>);

  if (phase === "step") {
    const s = L.steps[step], t = pick(s, dev), both = !dev && (s.galaxy || s.iphone);
    // 휴대폰 따라 하기 화면(있는 강의만): 기종을 안 골랐으면 갤럭시 화면(국내 어르신 다수)부터 보여 주고 아래에서 바꿀 수 있게
    const sc = LESSON_SCREENS[lid]?.[step], simDev: "galaxy" | "iphone" = dev === "iphone" ? "iphone" : "galaxy";
    const scenes = sc && (sc.both ?? sc[simDev] ?? sc.galaxy ?? sc.iphone);
    const picker = (s.galaxy || s.iphone || (sc && !sc.both)) && (
      <div>
        <p className="mb-2 px-1 text-[0.92rem] font-extrabold text-ink-2">내 휴대폰{scenes && !dev ? " — 지금은 갤럭시 화면이에요" : ""}</p>
        <div role="group" aria-label="내 휴대폰" className="grid grid-cols-3 gap-2">
          {([["galaxy", "갤럭시"], ["iphone", "아이폰"], [null, "둘 다 보기"]] as const).map(([v, label]) => (
            <button key={label} aria-pressed={dev === v} onClick={() => { setDev(v); store.set("device", v); sfx("press"); }}
              className={cn("min-h-14 rounded-2xl text-[0.95rem] font-extrabold ring-1", dev === v ? "bg-violet text-white ring-violet" : "bg-white ring-line")}>{label}</button>))}
        </div>
      </div>);
    return (
      <div className="space-y-4">
        <p className="px-1 text-[0.88rem] font-extrabold text-violet">{c.title} · {L.title}</p>
        {head(`${step + 1} / ${n}`, Math.round((step / n) * 100))}
        <motion.div key={step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          {scenes ? (   // 휴대폰 화면이 있으면 제목만 짧게 — 할 일은 화면 위 노란 안내와 음성이 말해 준다
            <Card className="flex items-center gap-3 p-4" data-testid="lesson-step">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-violet text-[1.2rem] font-extrabold text-white">{step + 1}</span>
              <h2 className="text-[1.3rem] font-extrabold leading-snug">{s.t}</h2>
            </Card>
          ) :
          <Card className="space-y-3 p-5" data-testid="lesson-step">
            <span className="grid size-11 place-items-center rounded-full bg-violet text-[1.2rem] font-extrabold text-white">{step + 1}</span>
            <h2 className="text-[1.35rem] font-extrabold leading-snug">{s.t}</h2>
            {t && <p className="text-[1.08rem] font-semibold leading-relaxed">{t}</p>}
            {both && <>
              {s.galaxy && <p className="rounded-2xl bg-sky-soft p-3 text-[1.02rem] font-semibold leading-relaxed" data-dev="galaxy"><b className="mr-1 font-extrabold text-sky">갤럭시</b>{s.galaxy}</p>}
              {s.iphone && <p className="rounded-2xl bg-paper p-3 text-[1.02rem] font-semibold leading-relaxed ring-1 ring-line" data-dev="iphone"><b className="mr-1 font-extrabold">아이폰</b>{s.iphone}</p>}
            </>}
          </Card>}
        </motion.div>
        {picker}
        {scenes && <PhoneSim key={`${lid}-${step}-${sc?.both ? "x" : simDev}`} scenes={scenes} label={s.t} />}
        {L.note && step === 0 && <p className="px-1 text-[0.85rem] font-semibold text-sub">{L.note}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => step ? setStep(step - 1) : nav(`/classroom/${cid}`)}><ArrowLeft size={24} weight="bold" />{step ? "이전" : "목록"}</Button>
          <Button onClick={next}>다음<ArrowRight size={24} weight="bold" /></Button>
        </div>
      </div>);
  }

  if (phase === "safety") return (
    <div className="space-y-4">
      <p className="px-1 text-[0.88rem] font-extrabold text-violet">{c.title} · {L.title}</p>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="space-y-3 bg-teal-soft p-5 ring-teal/20">
          <h2 className="flex items-center gap-2 text-[1.3rem] font-extrabold text-[#0a524c]"><ShieldCheck size={28} weight="fill" />꼭 기억해요</h2>
          <ul className="space-y-2">{(L.safety.length ? L.safety : ["오늘 배운 순서를 천천히 다시 해 보세요."]).map(x => (
            <li key={x} className="flex items-start gap-2 text-[1.05rem] font-semibold leading-relaxed"><CheckCircle size={24} weight="fill" className="mt-0.5 shrink-0 text-teal" /><span>{x}</span></li>))}</ul>
        </Card>
      </motion.div>
      {L.practice && <Button variant="secondary" className="w-full ring-2 ring-honey" asChild><Go to={practiceTo(L.practice)} label="직접 해 보기"><HandPointing size={26} weight="fill" className="text-[#c98a00]" />직접 해 보기</Go></Button>}
      <Button className="w-full" onClick={next}>{qn ? "확인 퀴즈 풀기" : "강의 마치기"}<ArrowRight size={24} weight="bold" /></Button>
      <p className="px-1 text-[0.82rem] font-semibold leading-relaxed text-sub" data-testid="lesson-source">출처: {L.source} · 확인 {L.date}</p>
    </div>);

  if (phase === "quiz") {
    const q = L.quiz[k], answered = ans !== null, ok = ans === q.a;
    return (
      <div className="space-y-4">
        {head(`퀴즈 ${k + 1} / ${qn}`)}
        <Card className="p-5"><h2 className="text-[1.3rem] font-extrabold leading-snug">{q.q}</h2></Card>
        <div className="grid gap-2.5">
          {q.o.map((o, i) => { const right = answered && i === q.a, wrong = answered && i === ans && !ok;
            return (
              <button key={i} disabled={answered} data-state={right ? "right" : wrong ? "wrong" : undefined}
                onClick={() => { setAns(i); sfx(i === q.a ? "success" : "error"); say((i === q.a ? "맞아요! " : "괜찮아요. ") + q.why); }}
                className={cn("flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3 text-left text-[1.05rem] font-extrabold leading-snug ring-2 transition",
                  right ? "bg-teal-soft text-[#0a524c] ring-teal" : wrong ? "bg-coral-soft text-[#8e2a14] ring-coral" : "bg-white ring-line", answered && !right && !wrong && "opacity-60")}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-paper text-[0.95rem] ring-1 ring-line">{i + 1}</span><span className="flex-1">{o}</span>
                {right && <CheckCircle size={26} weight="fill" className="shrink-0" />}{wrong && <XCircle size={26} weight="fill" className="shrink-0" />}
              </button>); })}
        </div>
        {answered && <div ref={el => { el && requestAnimationFrame(() => el.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); }} className="scroll-mb-32 space-y-3">
          <FbBox fb={{ label: ok ? "safe" : "risky", title: ok ? "맞아요!" : "괜찮아요, 정답은 초록색이에요.", text: q.why }} />
          <Button className="w-full" onClick={next}>다음<ArrowRight size={24} weight="bold" /></Button>
        </div>}
      </div>);
  }

  const idx = c.lessons.indexOf(lid), nx = c.lessons[idx + 1];
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="space-y-4">
      <Card className="overflow-hidden text-center">
        <div className="bg-gradient-to-b from-violet-soft to-white px-5 pb-6 pt-7">
          <Ansimi mood="joy" cheer={1} className="mx-auto size-28" />
          <p className="mt-2 text-[1.5rem] font-extrabold leading-snug">{L.title} 완료!</p>
          <p className="mt-1 text-[1rem] font-bold text-sub">{first ? "별 1개를 받았어요 ⭐" : "복습까지 하셨네요. 최고예요!"}</p>
        </div>
      </Card>
      {nx ? <Button className="h-auto w-full py-3 leading-snug" onClick={() => nav(`/classroom/${cid}/${nx}`)}><ArrowRight size={24} weight="bold" className="shrink-0" />다음 강의: {d.lessons[nx].title}</Button>
        : <Button className="w-full" onClick={() => nav(`/classroom/${cid}`)}><Trophy size={24} weight="fill" />과정 화면으로</Button>}
      <Button variant="secondary" className="w-full" onClick={() => nav(`/classroom/${cid}`)}><ListBullets size={24} weight="fill" />강의 목록</Button>
    </motion.div>);
}

// 기종을 골랐으면 그 기종 설명, 아니면 공통 설명(없으면 null → 화면은 갤럭시·아이폰을 둘 다 보여 줌)
function pick(s: { d: string; galaxy?: string; iphone?: string }, dev: Dev): string | null {
  if (dev === "iphone") return s.iphone || s.d || null;
  if (dev === "galaxy") return s.galaxy || s.d || null;
  return s.d || null;
}
