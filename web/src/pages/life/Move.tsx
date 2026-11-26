import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Heart, Warning, X, ArrowRight } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { STRETCH } from "@/data/life";
import { moveState } from "@/lib/pet";
import { store, ymd } from "@/lib/store";
import { markDaily } from "@/lib/progress";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { keepAwake } from "@/lib/wakelock";
import { StepsConsent, StepsNow } from "@/components/Steps";
import { Ansimi } from "@/components/Ansimi";

// 몸 풀기·걷기 — 스트레칭은 기존 앱과 같은 기록(move 키). v30: 걷기는 숫자를 눌러 기록하지 않는다.
// 걷기는 시간이 아니라 걸음 수(캐시워크처럼): 처음 한 번 동의하면 앱을 켤 때마다 저절로 센다(components/Steps.tsx, lib/pedometer.ts).
export default function Move() {
  const [step, setStep] = useState<number | null>(null), [s, setS] = useState(moveState);
  const [toastNode, toast] = useToast();
  useEffect(() => { if (step === null) say("의자에 앉아서 하는 쉬운 동작부터 해요. 아프거나 어지러우면 바로 멈추세요."); }, [step === null]);
  const finishStretch = () => {
    const st = moveState(); if (!st.stretchDays.includes(ymd())) st.stretchDays.push(ymd()); store.set("move", st); setS(st);
    markDaily("practice"); sfx("achievement"); toast("스트레칭 5가지 완료! 몸이 한결 가벼워졌어요 🎉"); say("다 하셨어요. 정말 잘하셨어요."); setStep(null);
  };
  if (step !== null) return <Stretch key={step} i={step} onStop={() => setStep(null)} onNext={() => step + 1 < STRETCH.length ? setStep(step + 1) : finishStretch()} />;
  return (
    <div className="space-y-4">
      {toastNode}
      <Card className="flex items-center gap-4 p-5"><Ansimi listen className="size-16 shrink-0" />
        <div><p className="text-[1.25rem] font-extrabold">오늘도 몸 풀어 볼까요?</p><p className="text-[0.9rem] font-semibold text-sub">의자에 앉아서 하는 쉬운 동작부터 해요</p></div></Card>
      <Card className="overflow-hidden"><img src="/static/scenes/stretch.jpg" alt="" className="aspect-[16/9] w-full object-cover" /></Card>
      <p className="flex items-start gap-2 rounded-2xl bg-coral-soft p-4 text-[0.98rem] font-semibold leading-relaxed text-[#8e2a14]"><Warning size={22} weight="fill" className="mt-0.5 shrink-0" />
        <span><b>아프거나 어지러우면 바로 멈추세요.</b> 심장·관절 질환이 있으면 운동 전에 의사와 상의하세요.</span></p>
      <Button className="w-full" onClick={() => setStep(0)}><Heart size={26} weight="fill" />스트레칭 5분 따라 하기</Button>
      {/* v30 만보기: 처음 한 번 동의 → 그 뒤로는 앱을 켤 때마다 저절로 걸음을 센다 */}
      <StepsConsent />
      <StepsNow full />
      <p className="px-1 text-[0.85rem] font-semibold text-sub">이번 주 스트레칭 {s.stretchDays.length}일 · 균형 운동은 주 3일 이상이 좋아요(WHO 2020)</p>
    </div>
  );
}

function Stretch({ i, onStop, onNext }: { i: number; onStop: () => void; onNext: () => void }) {
  const m = STRETCH[i], [left, setLeft] = useState(m.sec);
  useEffect(() => {
    say(`${m.t}. ${m.d}`); window.scrollTo({ top: 0 });
    // v30: 시간이 끝나면 저절로 다음 동작으로(누르지 않아도 됨). 화면이 꺼지지 않게 잡아 둔다.
    let next = 0, release = () => { };
    keepAwake().then(r => { release = r; });
    const t0 = Date.now(), id = window.setInterval(() => { const l = Math.max(0, m.sec - Math.floor((Date.now() - t0) / 1000)); setLeft(l); if (l <= 0) { window.clearInterval(id); sfx("success"); say(i + 1 < STRETCH.length ? "잘하셨어요. 다음 동작이에요." : "마지막 동작까지 다 하셨어요."); next = window.setTimeout(onNext, 2500); } }, 500);
    return () => { window.clearInterval(id); window.clearTimeout(next); release(); };
  }, []);
  const p = 1 - left / m.sec, R = 54, C = 2 * Math.PI * R;
  return (
    <div className="space-y-4">
      <p className="px-1 text-[0.95rem] font-extrabold text-sub">{i + 1} / {STRETCH.length}</p>
      <Card className="overflow-hidden"><img src={`/static/scenes/${m.img}.jpg`} alt="" className="aspect-[16/9] w-full object-cover" /></Card>
      <h2 className="text-[1.4rem] font-extrabold">{m.t}</h2>
      <p className="text-[1.08rem] font-semibold leading-relaxed">{m.d}</p>
      <p className="text-[0.9rem] font-bold text-sub">시간이 끝나면 저절로 다음 동작으로 넘어가요</p>
      <div className="relative mx-auto grid size-36 place-items-center" data-testid="stretch-timer">
        <svg viewBox="0 0 128 128" className="absolute inset-0 -rotate-90"><circle cx="64" cy="64" r={R} stroke="#ebe3d9" strokeWidth="10" fill="none" />
          <circle cx="64" cy="64" r={R} stroke="#0f766e" strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} className="transition-[stroke-dashoffset] duration-500" /></svg>
        <span className="text-center"><b className="block text-[2.4rem] font-extrabold leading-none">{left}</b><small className="font-bold text-sub">초</small></span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onStop}><X size={22} weight="bold" />그만할래요</Button>
        <motion.div animate={left <= 0 ? { scale: [1, 1.05, 1] } : {}} transition={{ repeat: Infinity, duration: 1.2 }}>
          <Button className={cn("w-full", left <= 0 && "ring-4 ring-honey")} onClick={onNext}>{i + 1 < STRETCH.length ? "다음 동작" : "다 했어요"}<ArrowRight size={22} weight="bold" /></Button>
        </motion.div>
      </div>
    </div>
  );
}

