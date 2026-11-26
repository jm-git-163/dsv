import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Star, Lightbulb, Trophy, House, ArrowCounterClockwise, type Icon } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { starsFor, type Task, type TaskResult } from "@/lib/task";
import { stars } from "@/lib/store";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// 단계 연습 화면 위쪽: 미션 · 진행 막대 · '지금 할 일'(안심이)
const TONE = { violet: ["bg-violet-soft text-violet", "bg-violet"], coral: ["bg-coral-soft text-coral", "bg-coral"], sky: ["bg-sky-soft text-sky", "bg-sky"] } as const;
export function TaskHead({ T, icon: I, tone, children }: { T: Task; icon: Icon; tone: keyof typeof TONE; children: React.ReactNode }) {
  // 틀릴 때마다 잠깐(1.6초) '흠, 어디였더라' 표정 → 다시 웃음. 틀린 횟수가 쌓여도 계속 시무룩하지 않게(꾸중처럼 보이지 않게).
  const [oops, setOops] = useState(false);
  const seen = useRef(T.mistakes);
  useEffect(() => {
    if (T.mistakes <= seen.current) { seen.current = T.mistakes; return; }
    seen.current = T.mistakes; setOops(true);
    const id = setTimeout(() => setOops(false), 1600);
    return () => clearTimeout(id);
  }, [T.mistakes]);
  useEffect(() => { setOops(false); }, [T.index]);   // 맞게 누르면 바로 웃음 + 폴짝
  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", TONE[tone][0])}><I size={26} weight="fill" /></span>
        <p className="text-[0.98rem] font-semibold leading-snug [&_b]:font-extrabold"><b>미션</b> {children}</p>
      </div>
      <div className="flex items-center gap-3 text-[0.9rem] font-extrabold text-sub">
        <span>{Math.min(T.index + 1, T.total)} / {T.total}</span>
        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-line"><span className={cn("block h-full rounded-full transition-[width] duration-300", TONE[tone][1])} style={{ width: `${(T.index / T.total) * 100}%` }} /></span>
      </div>
      <div className="flex items-start gap-3 rounded-2xl bg-paper p-3" role="note">
        <Ansimi mood={oops ? "think" : "smile"} cheer={T.index} listen className="size-16 shrink-0" />
        <p className="text-[1rem] font-bold leading-relaxed"><b className="block text-[0.82rem] font-extrabold text-coral">지금 할 일</b>{T.step?.say}</p>
      </div>
    </Card>
  );
}

// 단계 연습 결과(기존 앱 done()과 같은 내용): 별 3개 기준·걸린 시간·다시 누른 횟수·꿀팁·한 번 더(도움 받기였으면 혼자서)
export function TaskDone({ title, r, guided, tip, onAgain, onHome, from = "from-violet-soft" }:
  { title: string; r: TaskResult; guided: boolean; tip: React.ReactNode; onAgain: () => void; onHome: () => void; from?: string }) {
  const k = starsFor(r.mistakes);
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="space-y-4">
      <Card className="overflow-hidden text-center">
        <div className={cn("bg-gradient-to-b to-white px-5 pb-6 pt-7", from)}>
          <Ansimi mood="joy" cheer={1} className="mx-auto size-28" />
          <p className="mt-2 text-[1.6rem] font-extrabold">{title} 성공!</p>
          <p className="mt-1 text-[1rem] font-bold text-sub">{guided ? "다음엔 혼자서도 해 볼까요?" : "혼자서 해내셨어요. 대단해요!"}</p>
          <div className="mt-3 flex justify-center gap-1" aria-label={`별 ${k}개`}>{[0, 1, 2].map(i => <Star key={i} size={34} weight="fill" className={i < k ? "text-honey" : "text-line"} />)}</div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white p-3 ring-1 ring-line"><b className="block text-[1.3rem]">{Math.round(r.dur)}초</b><small className="font-bold text-sub">걸린 시간</small></div>
            <div className="rounded-2xl bg-white p-3 ring-1 ring-line"><b className="block text-[1.3rem]">{r.mistakes}번</b><small className="font-bold text-sub">다시 누른 횟수</small></div>
          </div>
          <p className="mt-3 flex items-center justify-center gap-1 text-[1rem] font-extrabold text-[#8a5a00]"><Star size={22} weight="fill" className="text-honey" />별 +{r.got} · 모은 별 {stars()}개</p>
        </div>
        <div className="p-5 text-left"><div className="rounded-2xl bg-honey-soft p-4"><b className="flex items-center gap-2 text-[1rem] text-[#6b4600]"><Lightbulb size={22} weight="fill" />꿀팁</b><p className="mt-1 text-[0.98rem] font-semibold [&_b]:font-extrabold">{tip}</p></div></div>
      </Card>
      <Button className="w-full" onClick={onAgain}><ArrowCounterClockwise size={26} weight="bold" />한 번 더{guided ? " (이번엔 혼자서)" : ""}</Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="md" asChild><Link to="/brag"><Trophy size={22} weight="fill" className="text-coral" />가족에게 자랑</Link></Button>
        <Button variant="secondary" size="md" onClick={onHome}><House size={22} weight="fill" />홈으로</Button>
      </div>
    </motion.div>
  );
}
