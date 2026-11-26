import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Lightbulb, UserCircle, CaretRight } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { IconTile } from "@/components/IconTile";
import { say } from "@/lib/speech";

// 카페 키오스크: 차근차근(시간 제한 없음) / 실전(뒤에 줄 선 사람·무응답 시간 초과, AC-K1·K2) 고르기
export default function KioskMode() {
  const nav = useNavigate();
  useEffect(() => { say("천천히 연습할지, 실전처럼 연습할지 골라 주세요."); }, []);
  const Opt = ({ to, icon, tone, title, tag, sub }: { to: string; icon: typeof Lightbulb; tone: "teal" | "coral"; title: string; tag?: string; sub: string }) => (
    <motion.button whileTap={{ scale: 0.98 }} onClick={() => nav(to)} className="flex min-h-[104px] w-full items-center gap-4 px-4 py-3 text-left active:bg-black/[0.03]">
      <IconTile icon={icon} tone={tone} />
      <span className="min-w-0 flex-1">
        <b className="flex flex-wrap items-center gap-2 text-[1.12rem] font-extrabold">{title}{tag && <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[0.75rem] font-extrabold text-coral">{tag}</span>}</b>
        <small className="block text-[0.88rem] font-medium leading-snug text-sub">{sub}</small>
      </span>
      <CaretRight size={22} weight="bold" className="text-sub/70" />
    </motion.button>
  );
  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden">
        <img src="/static/scenes/kiosk.jpg" alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <span className="rounded-full bg-white/20 px-3 py-1 text-[0.8rem] font-extrabold backdrop-blur">연습용 · 실제 결제는 일어나지 않아요</span>
          <p className="mt-2 text-[1.45rem] font-extrabold leading-tight">어떻게 연습할까요?</p>
          <p className="text-[0.92rem] font-semibold text-white/90">처음이면 '차근차근', 익숙해지면 '실전'을 해 보세요</p>
        </div>
      </Card>
      <Card className="divide-y divide-line/70 overflow-hidden">
        <Opt to="/kiosk/play" icon={Lightbulb} tone="teal" title="차근차근 연습" sub="시간 제한 없이 천천히 · 기다리는 사람 없음" />
        <Opt to="/kiosk/play?real=1" icon={UserCircle} tone="coral" title="실전 연습" tag="진짜처럼" sub="뒤에 줄 선 사람 · 오래 두면 '주문을 계속하시겠습니까?' · 시간 초과면 처음으로" />
      </Card>
      <p className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 text-[0.92rem] font-semibold leading-relaxed text-[#6b4600]">
        <Lightbulb size={22} weight="fill" className="mt-0.5 shrink-0" />
        <span>어르신 49%가 키오스크에서 <b>뒷사람 눈치</b>가 가장 힘들다고 답했어요. 미리 겪어 보면 실제로는 덜 떨려요.<br /><small className="text-[0.8rem] text-[#8a6a2a]">한국소비자원 고령소비자 키오스크 조사(파이낸셜뉴스 2023.4 보도)</small></span>
      </p>
    </div>
  );
}
