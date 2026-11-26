import { CheckCircle, Warning, Lightbulb } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

// 확인 카드(AC-CF): 되돌리기 어려운 일(송금·결제) 직전에 '누구에게·얼마를'을 한 장에 보여 주고 묻는다.
// 줄마다 state 로 '맞아요(ok)'·'달라요(warn)'를 표시한다. 버튼은 children 으로 받는다(경고 카드에는 '보내기'를 두지 않는다).
// 받는 분·금액과 버튼이 휴대폰 한 화면(360×800)에 함께 보이도록 촘촘하게 두고, 꿀팁은 버튼 아래에 둔다.
export type ConfirmRow = { label: string; value: string; sub?: string; note?: string; state?: "ok" | "warn" };
export function ConfirmCard({ title, rows, tip, danger, children }: { title: string; rows: ConfirmRow[]; tip?: React.ReactNode; danger?: boolean; children: React.ReactNode }) {
  return (
    <div data-testid="confirm-card" className="scroll-mt-20 space-y-3 px-4 pb-5 pt-1">
      <p className={cn("text-center text-[1.15rem] font-extrabold", danger && "text-[#b3121f]")}>{title}</p>
      <dl className={cn("divide-y divide-line/70 overflow-hidden rounded-2xl bg-white ring-1", danger ? "ring-2 ring-danger/70" : "ring-line")}>
        {rows.map(r => (
          <div key={r.label} className={cn("px-4 py-2.5", r.state === "warn" && "bg-coral-soft")}>
            <dt className="text-[0.82rem] font-bold text-sub">{r.label}</dt>
            <dd>
              <b className={cn("block break-words text-[1.25rem] font-extrabold leading-snug", r.state === "warn" && "text-[#b3121f]")}>{r.value}</b>
              {r.sub && <span className="block text-[0.92rem] font-bold text-ink-2">{r.sub}</span>}
              {r.note && (
                <span className={cn("mt-0.5 flex items-start gap-1.5 text-[0.88rem] font-extrabold leading-snug", r.state === "warn" ? "text-[#8e2a14]" : "text-[#0a524c]")}>
                  {r.state === "warn" ? <Warning size={18} weight="fill" className="mt-0.5 shrink-0" /> : <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0" />}{r.note}
                </span>)}
            </dd>
          </div>))}
      </dl>
      {children}
      {tip && <p className="flex items-start gap-2 rounded-2xl bg-honey-soft p-3 text-[0.92rem] font-semibold leading-relaxed text-[#6b4600]"><Lightbulb size={22} weight="fill" className="mt-0.5 shrink-0" /><span>{tip}</span></p>}
    </div>
  );
}
