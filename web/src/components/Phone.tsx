import { motion } from "motion/react";
import { CheckCircle, Warning, Lightbulb } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

// 연습 화면(사기 전화·문자 퀴즈)이 함께 쓰는 휴대폰 틀과 피드백 상자
export const Phone = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("mx-auto w-full max-w-[380px] rounded-[2.6rem] bg-[#1c1916] p-2.5 shadow-lift", className)}>
    <div className="relative overflow-hidden rounded-[2.1rem] bg-gradient-to-b from-[#f7f3ee] to-[#efe8df]">
      <div className="flex items-center justify-between px-6 pb-1 pt-3 text-[0.8rem] font-bold text-ink-2"><span>9:41</span><span className="h-6 w-24 rounded-full bg-[#1c1916]" /><span>●●●</span></div>
      {children}
    </div>
  </div>
);

export type Fb = { label: "safe" | "risky" | "neutral"; text: string; title?: string } | null;
export const FbBox = ({ fb }: { fb: Fb }) => !fb ? null : (
  <motion.div initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} role="status"
    className={cn("flex items-start gap-3 rounded-2xl p-4 text-[1rem] font-bold leading-relaxed", fb.label === "safe" ? "bg-teal-soft text-[#0a524c]" : fb.label === "risky" ? "bg-coral-soft text-[#8e2a14]" : "bg-honey-soft text-[#6b4600]")}>
    {fb.label === "safe" ? <CheckCircle size={26} weight="fill" className="shrink-0" /> : fb.label === "risky" ? <Warning size={26} weight="fill" className="shrink-0" /> : <Lightbulb size={26} weight="fill" className="shrink-0" />}
    <span>{fb.title && <b className="font-extrabold">{fb.title} </b>}{fb.text}</span>
  </motion.div>
);
