import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  // 휴대폰에서 연습 화면으로 저절로 내려가면 미션·지금 할 일이 화면 밖으로 밀려났다(2026-11-29 실사용 시연: '카페 미션이 안 보임').
  // → 카드를 작게 만들어 머리글 바로 아래에 붙여 둔다(스크롤해도 늘 보임). 연습 화면은 이 카드 아래로 맞춰 내려간다(lib/task.ts useAutoScroll).
  // 글자를 크게(1.3배) 하면 이 카드가 화면 절반 넘게 차지했다(2026-11-29) → 미션 2줄·할 일 3줄까지만 보이고, 잘렸으면 '전체 보기'로 펼친다(음성은 전체를 읽음)
  const [more, setMore] = useState(false), [cut, setCut] = useState(false);
  const mRef = useRef<HTMLParagraphElement>(null), sRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { setMore(false); }, [T.index]);
  useLayoutEffect(() => {
    const over = (e: HTMLElement | null) => !!e && e.scrollHeight > e.clientHeight + 2;
    if (!more) setCut(over(mRef.current) || over(sRef.current));
  });
  return (
    <Card data-testid="task-head" className={cn("sticky top-[var(--hdr,73px)] z-20 space-y-1.5 px-3 py-2.5 shadow-lift", more && "max-h-[60svh] overflow-y-auto")}>
      <div className="flex items-start gap-2 text-[0.98rem] font-semibold leading-snug [&_b]:font-extrabold">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl", TONE[tone][0])}><I size={20} weight="fill" /></span>
        <p ref={mRef} className={cn("min-w-0 flex-1", !more && "line-clamp-2")}><b>미션</b> {children}</p>
        <span className="shrink-0 pt-0.5 text-[0.85rem] font-extrabold text-sub" aria-label={`${T.total}단계 중 ${Math.min(T.index + 1, T.total)}단계`}>{Math.min(T.index + 1, T.total)} / {T.total}</span>
      </div>
      <span className="block h-1.5 overflow-hidden rounded-full bg-line"><span className={cn("block h-full rounded-full transition-[width] duration-300", TONE[tone][1])} style={{ width: `${(T.index / T.total) * 100}%` }} /></span>
      <div className="flex items-start gap-2 rounded-2xl bg-paper px-2.5 py-2" role="note">
        <Ansimi mood={oops ? "think" : "smile"} cheer={T.index} listen className="size-10 shrink-0" />
        <p ref={sRef} className={cn("min-w-0 text-[1rem] font-bold leading-snug", !more && "line-clamp-3")}><b className="mr-1 text-[0.85rem] font-extrabold text-coral">지금 할 일</b>{T.step?.say}</p>
      </div>
      {(cut || more) && <button type="button" onClick={() => setMore(m => !m)} data-testid="task-more" aria-expanded={more}
        className="ml-auto flex min-h-10 items-center rounded-full bg-paper px-3 text-[0.85rem] font-extrabold text-ink-2 ring-1 ring-line">{more ? "접기 ▲" : "전체 보기 ▼"}</button>}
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
