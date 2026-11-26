import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle, CaretDown, ShieldCheck } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { GUARD } from "@/data/life";
import { store } from "@/lib/store";
import { addStar } from "@/lib/progress";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// 내 돈 지킴이(AC-GD) — 기존 앱 guard()와 같은 8가지·같은 기록(guard 키)·같은 보상(해 뒀어요 누를 때 별 1개). 체크만 기억하고 개인정보는 저장하지 않는다.
export default function Guard() {
  const [done, setDone] = useState<Record<string, boolean>>(() => store.get("guard", {})), [open, setOpen] = useState<string | null>(null);
  const [toastNode, toast] = useToast();
  const n = GUARD.filter(g => done[g.id]).length;
  useEffect(() => { say(`내 돈 지킴이예요. ${GUARD.length}가지 중 ${n}가지를 해 두셨어요. 하나씩 눌러서 방법을 보세요.`); }, []);
  const toggle = (id: string) => {
    const d = { ...store.get<Record<string, boolean>>("guard", {}) }; d[id] = !d[id]; store.set("guard", d); setDone(d);
    if (d[id]) { sfx("success"); addStar(1); toast("잘하셨어요! 한 겹 더 안전해졌어요"); }
  };
  return (
    <div className="space-y-4">
      {toastNode}
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-4"><Ansimi mood={n === GUARD.length ? "wow" : "smile"} cheer={n} listen className="size-16 shrink-0" />
          <div><p className="text-[1.25rem] font-extrabold" data-testid="guard-count">내 돈 지킴이 {n} / {GUARD.length}</p><p className="text-[0.9rem] font-semibold leading-snug text-sub">사기를 '당한 뒤'가 아니라 '오기 전에' 막는 설정이에요. 하나씩 해 두면 끝!</p></div></div>
        <span role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={GUARD.length} className="block h-3 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-teal transition-[width] duration-500" style={{ width: `${(n / GUARD.length) * 100}%` }} /></span>
      </Card>
      <div className="space-y-2">
        {GUARD.map(g => { const ok = !!done[g.id], isOpen = open === g.id;
          return (
            <Card key={g.id} className={cn("overflow-hidden", ok && "ring-teal/50")} data-guard={g.id}>
              <button aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : g.id); sfx("press"); }} className="flex min-h-[84px] w-full items-center gap-3 px-4 py-3 text-left">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full ring-2", ok ? "bg-teal text-white ring-teal" : "ring-line")}>{ok && <CheckCircle size={22} weight="fill" />}</span>
                <span className="min-w-0 flex-1"><b className="block text-[1.05rem] font-extrabold leading-snug">{g.t}</b><small className="text-[0.86rem] font-semibold leading-snug text-sub">{g.w}</small></span>
                <CaretDown size={22} weight="bold" className={cn("shrink-0 text-sub transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-3 border-t border-line/70 px-4 pb-4 pt-3">
                <p className="text-[1rem] font-semibold leading-relaxed"><b className="mr-1 font-extrabold text-teal">이렇게 해요</b>{g.how}</p>
                <p className="text-[0.8rem] font-semibold text-sub">근거: {g.src} · 제도는 바뀔 수 있으니 신청할 때 창구에서 한 번 더 확인해요</p>
                <Button variant={ok ? "secondary" : "teal"} className="w-full" data-g={g.id} onClick={() => toggle(g.id)}>{ok ? "아직 안 했어요(되돌리기)" : <><ShieldCheck size={24} weight="fill" />해 뒀어요</>}</Button>
              </motion.div>}
            </Card>); })}
      </div>
      <p className="text-center text-[0.85rem] font-semibold text-sub">이 앱은 체크만 기억해요. 실제 신청은 은행·통신사에서 직접 해요. 개인정보는 저장하지 않아요.</p>
    </div>
  );
}
