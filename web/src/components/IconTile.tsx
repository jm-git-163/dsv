import type { Icon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
export type Tone = "coral" | "teal" | "honey" | "violet" | "sky" | "danger" | "ink";
const TONE: Record<Tone, string> = {
  coral: "from-[#ff8a65] to-[#e0502f] shadow-[0_8px_18px_-8px_#e0502f]",
  teal: "from-[#2fc3a9] to-[#0f8a7a] shadow-[0_8px_18px_-8px_#0f8a7a]",
  honey: "from-[#ffd35c] to-[#f0a51d] shadow-[0_8px_18px_-8px_#f0a51d]",
  violet: "from-[#9d84ff] to-[#6d4fd8] shadow-[0_8px_18px_-8px_#6d4fd8]",
  sky: "from-[#5aa6ff] to-[#2470c7] shadow-[0_8px_18px_-8px_#2470c7]",
  danger: "from-[#ff6b6b] to-[#c62828] shadow-[0_8px_18px_-8px_#c62828]",
  ink: "from-[#5b6180] to-[#262a40] shadow-[0_8px_18px_-8px_#262a40]",
};
export function IconTile({ icon: I, tone, size = 56, className }: { icon: Icon; tone: Tone; size?: number; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-[30%] bg-gradient-to-br text-white", TONE[tone], className)} style={{ width: size, height: size }}>
      <I size={size * 0.55} weight="fill" />
    </span>
  );
}
