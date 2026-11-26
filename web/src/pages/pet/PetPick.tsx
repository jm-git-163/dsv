import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { Heart, ArrowLeft } from "@phosphor-icons/react";
import { PETS, SPECIES_NAME, petArt } from "@art";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Art } from "@/components/Kiosk";
import { PetImg } from "@/components/PetImg";
import { petState, savePet } from "@/lib/pet";
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// 반려동물 고르기: 15종(직접 그린 그림) · 고르면 이름 짓기. 친구를 바꿔도 옷장·함께한 날은 그대로(AC-PR·AC-PA)
export default function PetPick() {
  const nav = useNavigate(), [qs] = useSearchParams(), first = qs.get("first") === "1";
  const cur = (store.get<{ kind?: string } | null>("pet", null) ?? {}).kind;
  const [sel, setSel] = useState<string | null>(null), [name, setName] = useState("");
  useEffect(() => { say(first ? "함께할 친구를 골라 주세요. 강아지, 고양이, 앵무새, 물고기도 있어요." : "어떤 친구로 바꿀까요?"); }, []);
  const groups: Record<string, string[]> = {};
  Object.entries(PETS).forEach(([k, P]) => (groups[P.sp] ??= []).push(k));
  const open = (k: string) => { sfx("success"); setSel(k); setName(PETS[k].name); say(`${PETS[k].kind}예요. 이름을 지어 주세요.`); };
  const ok = () => { if (!sel) return; const q = petState(); q.kind = sel; q.name = (name.trim() || PETS[sel].name).slice(0, 10); savePet(q); sfx("achievement"); nav("/pet", { replace: true }); };
  return (
    <div className="space-y-4">
      <Card className="flex items-center gap-4 p-5">
        <Ansimi listen className="size-16 shrink-0" />
        <div><p className="text-[1.25rem] font-extrabold leading-tight">{first ? "함께할 친구를 골라 주세요" : "친구를 바꿀까요?"}</p><p className="text-[0.9rem] font-semibold text-sub">밥 주고 옷 입히고 재롱도 봐요. 매일 만나면 더 친해져요</p></div>
      </Card>
      {Object.entries(groups).map(([sp, list]) => (
        <section key={sp}>
          <h2 className="mb-2 px-1 text-[1.1rem] font-extrabold">{SPECIES_NAME[sp]}</h2>
          <div className="grid grid-cols-2 gap-3 min-[420px]:grid-cols-3">
            {list.map(k => (
              <button key={k} data-pet={k} aria-pressed={k === cur} onClick={() => open(k)}
                className={cn("flex min-w-0 flex-col items-center gap-1 rounded-[var(--radius-card)] bg-white p-3 shadow-card ring-1", k === cur ? "ring-2 ring-coral" : "ring-line/70")}>
                <PetImg kind={k} pose="sit" size={110} className="max-w-full" />
                <b className="text-[1.02rem] font-extrabold">{PETS[k].name}</b><small className="text-[0.8rem] font-semibold text-sub">{PETS[k].kind}</small>
              </button>))}
          </div>
        </section>))}
      <p className="text-center text-[0.85rem] font-semibold text-sub">모든 캐릭터는 이 앱을 위해 새로 그린 그림이에요. 친구를 바꿔도 옷장과 함께한 날은 그대로예요.</p>
      {!first && <Button variant="secondary" className="w-full" onClick={() => nav("/pet")}><ArrowLeft size={22} weight="bold" />그대로 둘게요</Button>}
      {sel && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setSel(null)}>
          <motion.div role="dialog" aria-label="이름 짓기" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={e => e.stopPropagation()}
            className="w-full max-w-[560px] space-y-3 rounded-t-[2rem] bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
            <span className="mx-auto block h-1.5 w-12 rounded-full bg-line" />
            <Art svg={petArt(sel, "love", 140)} className="mx-auto size-[140px]" />
            <p className="text-center text-[1.2rem] font-extrabold">이름을 지어 주세요</p>
            <input value={name} onChange={e => setName(e.target.value)} maxLength={10} autoComplete="off" aria-label="반려동물 이름"
              className="min-h-14 w-full rounded-2xl bg-paper px-4 text-center text-[1.2rem] font-extrabold ring-1 ring-line outline-none focus:ring-2 focus:ring-coral" />
            <Button className="w-full" onClick={ok}><Heart size={24} weight="fill" />이 친구로 할래요</Button>
          </motion.div>
        </div>)}
    </div>
  );
}
