import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Sparkle, IdentificationCard, CreditCard, ChatCircleText, SpeakerHigh, CaretRight, Bank, Package, FirstAidKit, Car, ChartLineUp, MusicNotes } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { IconTile, type Tone } from "@/components/IconTile";
import { say } from "@/lib/speech";

type Sc = { id: string; title: string; stages: number; source: string };
const META: Record<string, { icon: typeof Sparkle; tone: Tone; tag?: string }> = {
  center: { icon: IdentificationCard, tone: "violet", tag: "2026.11 신종" }, card: { icon: CreditCard, tone: "coral", tag: "고액 피해 1위" },
  family: { icon: ChatCircleText, tone: "honey" }, voice: { icon: SpeakerHigh, tone: "danger", tag: "AI 신종" },
  loan: { icon: Bank, tone: "violet", tag: "2026.10 경보" }, drug: { icon: Package, tone: "coral", tag: "건당 8천만 원" },
  refund: { icon: FirstAidKit, tone: "honey" }, accident: { icon: Car, tone: "danger" },
  invest: { icon: ChartLineUp, tone: "violet", tag: "2026.1 경보" }, singer: { icon: MusicNotes, tone: "coral" },
};

export default function ScamList() {
  const nav = useNavigate(); const [list, setList] = useState<Sc[] | null>(null);
  useEffect(() => { fetch("/api/scam/scenarios").then(r => r.json()).then(setList).catch(() => setList([])); say("어떤 전화를 연습할지 골라 주세요."); }, []);
  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden">
        <img src="/static/scenes/scamcall.jpg" alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <span className="rounded-full bg-white/20 px-3 py-1 text-[0.8rem] font-extrabold backdrop-blur">AI 가상 통화 · 진짜 돈은 오가지 않아요</span>
          <p className="mt-2 text-[1.45rem] font-extrabold leading-tight">어떤 전화를 연습할까요?</p>
          <p className="text-[0.92rem] font-semibold text-white/90">모두 실제 공식 경보·보도 사례로 만들었어요</p>
        </div>
      </Card>
      <motion.button whileTap={{ scale: 0.98 }} onClick={() => nav("/scam/play")}
        className="flex w-full items-center gap-4 rounded-[var(--radius-card)] bg-ink p-5 text-left text-white shadow-lift">
        <span className="grid size-14 place-items-center rounded-2xl bg-white/15"><Sparkle size={30} weight="fill" className="text-honey" /></span>
        <span className="flex-1"><b className="block text-[1.12rem] font-extrabold">AI 감독에게 맡기기</b><small className="text-[0.88rem] font-medium text-white/80">내 기록을 보고 가장 필요한 연습을 골라 줘요</small></span>
        <CaretRight size={24} weight="bold" />
      </motion.button>
      <SectionTitle title="직접 고르기" hint={list ? `실제 사례 ${list.length}가지` : ""} />
      <Card className="divide-y divide-line/70 overflow-hidden">
        {(list ?? []).map(s => { const m = META[s.id] ?? { icon: Sparkle, tone: "violet" as Tone };
          return (
            <button key={s.id} onClick={() => nav(`/scam/play?s=${s.id}`)} className="flex min-h-[92px] w-full items-center gap-4 px-4 py-3 text-left active:bg-black/[0.03]">
              <IconTile icon={m.icon} tone={m.tone} />
              <span className="min-w-0 flex-1">
                <b className="flex flex-wrap items-center gap-2 text-[1.06rem] font-extrabold leading-snug">{s.title}{m.tag && <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[0.72rem] font-extrabold text-coral">{m.tag}</span>}</b>
                <small className="line-clamp-1 text-[0.84rem] font-medium text-sub">{s.stages}단계 · {s.source}</small>
              </span>
              <CaretRight size={22} weight="bold" className="text-sub/70" />
            </button>); })}
        {list === null && [0, 1, 2, 3].map(i => <div key={i} className="m-4 h-16 animate-pulse rounded-2xl bg-paper" />)}
      </Card>
    </div>
  );
}
