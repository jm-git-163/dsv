import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { HandPointing } from "@phosphor-icons/react";

// 잠깐 떴다 사라지는 안내(잘못 눌렀을 때 등). 화면 위쪽에 뜨고, 눌림을 가로채지 않아서 아래 버튼을 그대로 누를 수 있다.
export function useToast(ms = 5000) {
  const [msg, setMsg] = useState<{ text: string; key: number } | null>(null);
  useEffect(() => { if (!msg) return; const id = setTimeout(() => setMsg(null), ms); return () => clearTimeout(id); }, [msg, ms]);
  const node = (
    <AnimatePresence>
      {msg && (
        <motion.div key={msg.key} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
          className="pointer-events-none fixed inset-x-0 top-[5.6rem] z-50 mx-auto w-full max-w-[560px] px-4">
          <div role="status" data-testid="toast" className="flex items-start gap-3 rounded-2xl bg-ink/95 p-4 text-[1rem] font-bold leading-relaxed text-white shadow-lift">
            <HandPointing size={26} weight="fill" className="mt-0.5 shrink-0 text-honey" /><span>{msg.text}</span>
          </div>
        </motion.div>)}
    </AnimatePresence>
  );
  return [node, (text: string) => setMsg({ text, key: Date.now() }), () => setMsg(null)] as const;
}
