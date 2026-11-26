import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowCounterClockwise, Heart, House } from "@phosphor-icons/react";
import { mountWalk } from "@walk";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { store, stars } from "@/lib/store";
import { addStar, markDaily } from "@/lib/progress";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { Ansimi } from "@/components/Ansimi";

// 꿈결 산책(AC-PR): 기존 앱과 같은 게임(static/walkgame.js)을 그대로 띄운다 — 게임은 한 곳에서만 고친다.
// 끝나면 기존 앱과 같은 보상: 별 2+(모은 별), 최고 기록, 반려동물 기분 +15, 오늘의 '돌보기' 도장.
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
// 게임이 부르는 효과음 이름 → 새 앱 효과음(없는 이름은 false 를 돌려 게임이 다른 소리로 대신하게)
const Sfx = { play: () => false, tap: () => sfx("press"), ok: () => sfx("success"), no: () => sfx("error"), pop: () => sfx("bonus"), win: () => sfx("achievement"), notify: () => sfx("notification") };

export default function WalkPage() {
  const [run, setRun] = useState(0);
  return <WalkRun key={run} onAgain={() => setRun(r => r + 1)} />;
}

function WalkRun({ onAgain }: { onAgain: () => void }) {
  const nav = useNavigate(), box = useRef<HTMLDivElement>(null);
  const [toastNode, toast] = useToast(2500);   // 게임 위쪽(별·진행 막대)을 오래 가리지 않게 짧게
  const [done, setDone] = useState<{ bonus: number; petName: string | null } | null>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const cleans: (() => void)[] = [];
    const p = store.get<{ kind?: string; name?: string; joy?: number } | null>("pet", null), kind = p && typeof p === "object" && p.kind ? p.kind : "beagle";
    mountWalk(el, {
      say, Sfx, store, esc, toast, petSrc: `/static/pets/cut/${kind}_happy.webp`,
      onClean: (f: () => void) => cleans.push(f), back: () => nav("/"),
      finish: ({ stars: got }: { stars: number }) => {
        const bonus = 2 + got; addStar(bonus);
        if (got > +store.get("walk_best", 0)) store.set("walk_best", got);
        // v30: 게임은 실제 걷기가 아니므로 '이번 주 걸은 시간'(move.walk)에 더하지 않는다 — 걷기 기록은 몸 풀기 화면의 만보기만
        const q = store.get<{ joy?: number; name?: string } | null>("pet", null);
        if (q && typeof q === "object") { q.joy = Math.min(100, (+(q.joy ?? 0) || 0) + 15); store.set("pet", q); }
        markDaily("pet"); sfx("achievement");
        say(`산책 완주! 별 ${bonus}개를 받았어요.`);
        setDone({ bonus, petName: q && typeof q === "object" && q.name ? q.name : null });
      },
    });
    return () => cleans.forEach(f => f());
  }, []);

  if (done) return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="space-y-4">
      <Card className="overflow-hidden text-center">
        <div className="bg-gradient-to-b from-teal-soft to-white px-5 pb-6 pt-7">
          <Ansimi mood="joy" cheer={1} className="mx-auto size-28" />
          <p className="mt-2 text-[1.6rem] font-extrabold">산책 완주! 🎉</p>
          <p className="mt-1 text-[1rem] font-bold text-sub">별 {done.bonus}개 받았어요 ⭐ · {done.petName ? `${done.petName}가 아주 신났어요` : "오늘의 '돌보기' 완료"}</p>
          <p className="mt-2 text-[0.92rem] font-extrabold text-[#8a5a00]">모은 별 {stars()}개</p>
        </div>
      </Card>
      <Button className="w-full" onClick={onAgain}><ArrowCounterClockwise size={24} weight="bold" />한 번 더 걷기</Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="md" onClick={() => nav("/move")}><Heart size={22} weight="fill" className="text-coral" />몸 풀기 체조</Button>
        <Button variant="secondary" size="md" onClick={() => nav("/pet")}><House size={22} weight="fill" />반려동물에게</Button>
      </div>
    </motion.div>);
  return <>{toastNode}<div ref={box} data-testid="walk-game" /></>;
}
