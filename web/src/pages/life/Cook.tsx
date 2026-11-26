import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "motion/react";
import { Fire, Lightbulb, ForkKnife, House, CaretRight } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { COOK, COOK_LAST } from "@/data/life";
import { store } from "@/lib/store";
import { markDaily } from "@/lib/progress";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// 절기 요리 놀이 — 기존 앱 cook()/cookPlay()와 같은 순서 맞추기·같은 기록(cooked 키). 실제 레시피는 주지 않고, 마지막은 늘 '불 끄고 확인'.
export default function CookPage() {
  const { id } = useParams();
  const c = COOK.find(x => x.id === id);
  return c ? <CookPlay key={c.id} c={c} /> : <CookList />;
}

function CookList() {
  const nav = useNavigate(), done = store.get<Record<string, number>>("cooked", {});
  useEffect(() => { say("절기 음식 만들기 놀이예요. 만들고 싶은 음식을 눌러 주세요."); }, []);
  return (
    <div className="space-y-4">
      <Card className="flex items-center gap-4 p-5"><Ansimi listen className="size-16 shrink-0" />
        <div><p className="text-[1.25rem] font-extrabold">절기 음식 만들기 놀이</p><p className="text-[0.9rem] font-semibold text-sub">순서를 골라 맛있게 완성해요. 마지막엔 꼭 불 끄기!</p></div></Card>
      {COOK.map(c => (
        <button key={c.id} data-cook={c.id} onClick={() => nav(`/cook/${c.id}`)} className="block w-full overflow-hidden rounded-[var(--radius-card)] bg-white text-left shadow-card ring-1 ring-line/70">
          <img src={`/static/scenes/${c.img}.jpg`} alt="" className="aspect-[16/8] w-full object-cover" loading="lazy" />
          <span className="flex items-center gap-2 p-4"><span className="min-w-0 flex-1"><b className="flex flex-wrap items-center gap-2 text-[1.12rem] font-extrabold">{c.term} · {c.dish}{done[c.id] ? <span className="rounded-full bg-teal px-2 py-0.5 text-[0.72rem] font-extrabold text-white">완성</span> : null}</b>
            <small className="text-[0.88rem] font-semibold leading-snug text-sub">{c.about}</small></span><CaretRight size={22} weight="bold" className="shrink-0 text-sub/70" /></span>
        </button>))}
      <p className="px-1 text-[0.82rem] font-semibold text-sub">놀이용 순서예요. 실제 요리할 때 간은 싱겁게, 드시는 약이나 식단 제한이 있으면 의사와 상의하세요.</p>
    </div>
  );
}

function CookPlay({ c }: { c: (typeof COOK)[number] }) {
  const nav = useNavigate(), all = useMemo(() => [...c.steps, COOK_LAST], [c]);
  const [i, setI] = useState(0), [miss, setMiss] = useState(0), [wrong, setWrong] = useState<Set<string>>(new Set()), [right, setRight] = useState(false), [done, setDone] = useState(false);
  const [q, opts] = all[Math.min(i, all.length - 1)];
  const shuffled = useMemo(() => [...opts].sort(() => Math.random() - 0.5), [i]);
  const tip = i === all.length - 1 ? "불을 켠 채 자리를 비우면 불이 날 수 있어요. 꼭 꺼 주세요." : "다시 한 번 골라 볼까요?";
  useEffect(() => { if (!done) { say(q); window.scrollTo({ top: 0 }); } }, [i]);
  const pick = (o: string) => {
    if (right) return;
    if (o === opts[0]) {
      setRight(true); sfx("success");
      window.setTimeout(() => {
        if (i + 1 < all.length) { setI(i + 1); setWrong(new Set()); setRight(false); return; }
        const d = store.get<Record<string, number>>("cooked", {}); d[c.id] = (d[c.id] || 0) + 1; store.set("cooked", d);
        markDaily("practice"); sfx("achievement"); setDone(true); say(`${c.dish} 완성! 끓이는 동안 자리를 비우지 말고, 다 쓰면 불이 꺼졌는지 다시 봐요.`);
      }, 650);
    } else { setWrong(w => new Set(w).add(o)); setMiss(m => m + 1); sfx("error"); say(tip); }
  };
  if (done) return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
      <Card className="overflow-hidden text-center"><img src={`/static/scenes/${c.img}.jpg`} alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="p-5"><p className="text-[1.6rem] font-extrabold">{c.dish} 완성! 🎉</p><p className="text-[1rem] font-bold text-sub">{miss ? "천천히 잘하셨어요." : "한 번도 안 틀리고 완성했어요!"}</p></div></Card>
      <div className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 text-[#6b4600]" data-testid="cook-safety"><Fire size={24} weight="fill" className="mt-0.5 shrink-0" />
        <div><b className="text-[1.02rem]">주방 안전 3가지</b><ol className="mt-1 list-decimal space-y-0.5 pl-5 text-[0.98rem] font-semibold"><li>끓이는 동안 자리 비우지 않기</li><li>다 쓰면 불·전원 꺼졌는지 다시 보기</li><li>행주·종이는 불에서 멀리</li></ol>
          <small className="mt-1 block text-[0.78rem] font-semibold">소방청·국가기술표준원·한국소비자원 안전사용 수칙(2026)</small></div></div>
      <Button className="w-full" onClick={() => nav("/cook")}><ForkKnife size={24} weight="fill" />다른 음식 만들기</Button>
      <Button variant="secondary" className="w-full" onClick={() => nav("/")}><House size={22} weight="fill" />처음으로</Button>
    </motion.div>);
  return (
    <div className="space-y-4">
      <p className="px-1 text-[0.95rem] font-extrabold text-sub">{c.term} {c.dish} · {i + 1} / {all.length}</p>
      <Card className="overflow-hidden"><img src={`/static/scenes/${c.img}.jpg`} alt="" className="aspect-[16/8] w-full object-cover" /></Card>
      <motion.h2 key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-[1.35rem] font-extrabold leading-snug">{q}</motion.h2>
      <div className="grid gap-2.5">
        {shuffled.map(o => { const bad = wrong.has(o), ok = right && o === opts[0];
          return <button key={o} data-o={o} disabled={bad} onClick={() => pick(o)}
            className={cn("min-h-16 rounded-2xl px-4 text-left text-[1.1rem] font-extrabold ring-2 transition", ok ? "bg-teal text-white ring-teal" : bad ? "bg-coral-soft text-[#8e2a14] line-through ring-coral/40" : "bg-white ring-line")}>{o}</button>; })}
      </div>
      {wrong.size > 0 && !right && <p role="status" className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 text-[1rem] font-bold text-[#6b4600]"><Lightbulb size={22} weight="fill" className="shrink-0" />{tip}</p>}
    </div>
  );
}
