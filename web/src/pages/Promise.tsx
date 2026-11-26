import { useEffect } from "react";
import { motion } from "motion/react";
import { SpeakerHigh, ShieldCheck } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { RowGroup } from "@/components/Rows";
import { ITEMS } from "@/data/menu";
import { PROMISES } from "@/data/promises";
import { say } from "@/lib/speech";
import { Ansimi } from "@/components/Ansimi";

// 안심 약속(AC-TR): 걱정을 질문 그대로 적고 첫 마디로 답한다. 답은 처음부터 펼쳐 둔다(어르신이 눌러서 열 필요 없게).
export default function PromisePage() {
  useEffect(() => { say("안심 약속이에요. 걱정되는 것 다섯 가지를 솔직하게 답해 드려요. 카드를 누르면 읽어 드려요."); }, []);
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex items-center gap-4 bg-gradient-to-br from-teal-soft to-white p-5">
          <Ansimi listen className="size-20 shrink-0" />
          <div>
            <p className="flex items-center gap-1.5 text-[1.3rem] font-extrabold"><ShieldCheck size={26} weight="fill" className="text-teal" />안심 약속</p>
            <p className="mt-1 text-[0.95rem] font-semibold text-sub">걱정되는 것 5가지, 솔직하게 답해 드려요</p>
          </div>
        </div>
      </Card>
      <ol className="space-y-3">
        {PROMISES.map((p, i) => (
          <motion.li key={p.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <button onClick={() => say(`${p.q} ${p.first} ${p.a}`)} aria-label={`${p.q} 답 듣기`} data-testid={`promise-${p.id}`}
              className="block w-full rounded-[var(--radius-card)] bg-white p-5 text-left shadow-card ring-1 ring-line/70 active:bg-[#fffdfa]">
              <span className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-soft text-[1rem] font-extrabold text-[#0a524c]">{i + 1}</span>
                <b className="flex-1 pt-0.5 text-[1.12rem] font-extrabold leading-snug">{p.q}</b>
                <SpeakerHigh size={24} weight="fill" className="mt-1 shrink-0 text-coral" />
              </span>
              <span className="mt-3 block text-[1.02rem] font-semibold leading-relaxed text-ink-2">
                <b className="font-extrabold text-[#0a524c]">{p.first}</b> {p.a}
              </span>
            </button>
          </motion.li>))}
      </ol>
      <SectionTitle title="그래도 걱정되면" hint="혼자 고민하지 마세요" />
      <RowGroup items={[ITEMS.info, ITEMS.guard]} />
    </div>
  );
}
