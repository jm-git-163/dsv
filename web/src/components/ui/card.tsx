import * as React from "react";
import { cn } from "@/lib/utils";
export const Card = ({ className, ...p }: React.ComponentProps<"div">) => (
  <div className={cn("rounded-[var(--radius-card)] bg-white ring-1 ring-line/70 shadow-card", className)} {...p} />
);
export const SectionTitle = ({ title, hint }: { title: string; hint?: string }) => (
  <div className="mt-8 mb-3 flex items-baseline justify-between px-1">
    <h2 className="text-[1.3rem] font-extrabold tracking-tight">{title}</h2>
    {hint && <span className="text-[0.85rem] font-semibold text-sub">{hint}</span>}
  </div>
);
