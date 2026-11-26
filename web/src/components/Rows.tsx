import { CaretRight } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { IconTile } from "./IconTile";
import { Card } from "./ui/card";
import type { Item } from "@/data/menu";
import { Link } from "react-router-dom";

// 기존 화면(/?go=…)과 따로 만든 화면(/static/… 예: 꿈결 스텝 게임)은 라우터 밖이라 일반 주소로 이동
const isClassic = (to: string) => to.startsWith("/?") || to.startsWith("/static/");
// 링크: React 화면은 라우터로, 기존 화면은 일반 주소 이동
export function Go({ to, className, children, label, state }: { to: string; className?: string; children: React.ReactNode; label?: string; state?: unknown }) {
  return isClassic(to) ? <a href={to} className={className} aria-label={label}>{children}</a> : <Link to={to} state={state} className={className} aria-label={label}>{children}</Link>;
}

export function ListRow({ it }: { it: Item }) {
  return (
    <Go to={it.to} className="flex min-h-[84px] items-center gap-4 px-4 py-3 transition-colors active:bg-black/[0.03]">
      <IconTile icon={it.icon} tone={it.tone} />
      <span className="min-w-0 flex-1">
        <b className="block text-[1.08rem] font-extrabold leading-snug">{it.title}</b>
        <small className="block text-[0.88rem] font-medium text-sub">{it.sub}</small>
      </span>
      <CaretRight size={22} weight="bold" className="text-sub/70" />
    </Go>
  );
}
export function RowGroup({ items }: { items: Item[] }) {
  return <Card className="divide-y divide-line/70 overflow-hidden">{items.map(it => <ListRow key={it.id} it={it} />)}</Card>;
}
// 사진이 있는 대표 카드
export function MediaCard({ it, badge }: { it: Item; badge?: string }) {
  return (
    <motion.div whileTap={{ scale: 0.98 }}>
      <Go to={it.to} className="group relative block overflow-hidden rounded-[var(--radius-card)] shadow-lift ring-1 ring-black/5">
        <img src={`/static/scenes/${it.img}`} alt="" className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" loading="lazy" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
        {badge && <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[0.8rem] font-extrabold text-coral">{badge}</span>}
        <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-5 text-white">
          <span className="flex-1"><b className="block text-[1.35rem] font-extrabold leading-tight">{it.title}</b><small className="block text-[0.92rem] font-semibold text-white/90">{it.sub}</small></span>
          <span className="grid size-12 place-items-center rounded-full bg-white text-coral"><CaretRight size={24} weight="bold" /></span>
        </div>
      </Go>
    </motion.div>
  );
}
