import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "motion/react";
import { Siren, Wallet, DeviceMobile, IdentificationCard, ShieldCheck, CaretRight, PhoneCall, CheckCircle, ChatCircleText, Copy, ArrowLeft, House } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/IconTile";
import { useToast } from "@/components/Toast";
import { SOS_FLOWS, FAMILY_SOS } from "@/data/sos";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

// '혹시 당했어요?' — 연습이 아니라 실제 상황 도움(AC-E1·AC-SC). 상황 고르기 → 할 일 순서(전화 버튼·'했어요' 체크·경과 시간)
const ICON = { wallet: Wallet, device: DeviceMobile, id: IdentificationCard, shield: ShieldCheck };
const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

export default function SosPage() {
  const { kind } = useParams();
  return kind && SOS_FLOWS[kind] ? <SosSteps key={kind} kind={kind} /> : <SosPick />;
}

function SosPick() {
  const nav = useNavigate();
  useEffect(() => { say("천천히 숨 쉬세요. 다쳤거나 아프면 119, 길을 잃었으면 112에 전화하세요. 사기 피해는 아래에서 골라 주세요."); }, []);
  return (
    <div className="space-y-4">
      <Card className="flex items-start gap-3 bg-gradient-to-br from-[#d93a3a] to-[#a31d1d] p-5 text-white ring-0">
        <Siren size={40} weight="fill" className="shrink-0" />
        <div><p className="text-[1.3rem] font-extrabold leading-snug">천천히 숨 쉬세요.<br />무슨 일인지 골라 주세요.</p><p className="mt-1 text-[0.92rem] font-semibold text-white/90">이건 연습이 아니라 <b>실제 상황</b> 도움이에요</p></div>
      </Card>
      {/* v30(사용성 검토): '도와줘요'가 사기 피해만 다루면 넘어짐·길 잃음 때 잘못 누를 수 있다 → 몸·길 문제를 맨 위에. 번호는 공식 번호(119 구급·112 경찰)만 */}
      <div className="grid grid-cols-2 gap-3" data-testid="sos-body">
        <a href="tel:119" className="flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl bg-danger px-2 text-center text-white shadow-[0_6px_0_#8e1c1c]"><PhoneCall size={28} weight="fill" /><b className="text-[1.05rem] font-extrabold leading-tight">다쳤어요 · 아파요</b><small className="text-[0.88rem] font-bold text-white/90">119 구급 전화</small></a>
        <a href="tel:112" data-lost className="flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl bg-sky px-2 text-center text-white shadow-[0_6px_0_#1f4f80]"><PhoneCall size={28} weight="fill" /><b className="text-[1.05rem] font-extrabold leading-tight">길을 잃었어요</b><small className="text-[0.88rem] font-bold text-white/90">112 경찰 전화</small></a>
      </div>
      <p className="px-1 text-[1.15rem] font-extrabold">사기 피해를 입었나요?</p>
      <Card className="divide-y divide-line/70 overflow-hidden">
        {Object.entries(SOS_FLOWS).map(([k, f]) => (
          <Link key={k} to={`/sos/${k}`} data-sos={k} className="flex min-h-[84px] items-center gap-4 px-4 py-3 active:bg-black/[0.03]">
            <IconTile icon={ICON[f.icon]} tone={f.tone} /><b className="flex-1 text-[1.08rem] font-extrabold leading-snug">{f.t}</b><CaretRight size={22} weight="bold" className="shrink-0 text-sub/70" />
          </Link>))}
      </Card>
      <a href="tel:112" className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-danger text-[1.2rem] font-extrabold text-white shadow-[0_6px_0_#8e1c1c]"><PhoneCall size={28} weight="fill" />잘 모르겠으면 지금 112</a>
      <Button variant="secondary" className="w-full" onClick={() => nav("/")}><House size={22} weight="fill" />괜찮아요, 돌아갈래요</Button>
      {/* 장면 그림은 행동 버튼보다 아래(AC-SC) */}
      <Card className="overflow-hidden" data-testid="sos-calm">
        <img src="/static/scenes/family.jpg" alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
        <p className="p-4 text-[0.98rem] font-semibold leading-relaxed">혼자 해결하지 않아도 돼요. 가족이나 경찰에 바로 알리면 함께 막을 수 있어요.</p>
      </Card>
    </div>
  );
}

function SosSteps({ kind }: { kind: string }) {
  const f = SOS_FLOWS[kind], nav = useNavigate();
  const [toastNode, toast] = useToast(4500);
  const [done, setDone] = useState<Set<number>>(new Set()), [sec, setSec] = useState(0);
  useEffect(() => {
    say(`${f.t}. 첫 번째, ${f.steps[0][0]}. ${f.steps[0][1]}`);
    const t0 = Date.now(), id = window.setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const left = f.steps.length - done.size, I = ICON[f.icon];
  const toggle = (i: number) => setDone(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else { n.add(i); sfx("success"); } return n; });
  const copy = async () => { try { await navigator.clipboard.writeText(FAMILY_SOS); toast("복사했어요. 카톡 대화창에 붙여 넣어 보내세요(휴대폰은 길게 눌러 붙여넣기)."); } catch { toast(`이렇게 보내세요: "${FAMILY_SOS}"`); } };
  return (
    <div className="space-y-3">
      {toastNode}
      <Card className="sticky top-[calc(var(--hdr,73px)+8px)] z-20 flex items-center gap-3 p-3.5">
        <IconTile icon={I} tone={f.tone} size={48} />
        <div className="min-w-0 flex-1"><b className="block text-[1.02rem] font-extrabold leading-snug">{f.t}</b>
          <span data-testid="sos-left" className="text-[0.88rem] font-bold text-sub">{left ? `남은 일 ${left}개` : "모두 하셨어요. 정말 잘하셨어요!"}</span></div>
        <span data-testid="sos-clock" aria-label="지난 시간" className="rounded-xl bg-ink px-2.5 py-1.5 text-[1rem] font-extrabold tabular-nums text-white">{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}</span>
      </Card>
      <ol className="space-y-3">
        {f.steps.map(([h, d, num], i) => { const ok = done.has(i);
          return (
            <motion.li key={i} layout data-step={i} className={cn("rounded-[var(--radius-card)] bg-white p-4 shadow-card ring-1", ok ? "ring-teal/50 bg-teal-soft/40" : "ring-line/70")}>
              <div className="flex items-start gap-3">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-[1rem] font-extrabold", ok ? "bg-teal text-white" : "bg-danger text-white")}>{ok ? <CheckCircle size={22} weight="fill" /> : i + 1}</span>
                <div className="min-w-0 flex-1"><b className="block text-[1.08rem] font-extrabold leading-snug">{h}</b><p className="mt-1 text-[0.95rem] font-semibold leading-relaxed text-ink-2">{d}</p></div>
              </div>
              <div className={cn("mt-3 grid gap-2", num ? "grid-cols-2" : "grid-cols-1")}>
                {num && <a href={`tel:${num}`} className="flex min-h-14 items-center justify-center gap-1.5 rounded-2xl bg-danger text-[1.02rem] font-extrabold text-white"><PhoneCall size={22} weight="fill" />{num} 전화</a>}
                <button aria-pressed={ok} data-done={i} onClick={() => toggle(i)} className={cn("min-h-14 rounded-2xl text-[1.02rem] font-extrabold ring-1", ok ? "bg-teal text-white ring-teal" : "bg-white ring-line")}>{ok ? "했어요 ✓" : "했어요"}</button>
              </div>
            </motion.li>); })}
      </ol>
      {mobile && <Button variant="secondary" className="w-full" asChild><a href={`sms:?&body=${encodeURIComponent(FAMILY_SOS)}`}><ChatCircleText size={24} weight="fill" />가족에게 '전화 좀 줘' 문자 쓰기</a></Button>}
      <Button variant="secondary" className="w-full" onClick={copy}><Copy size={24} weight="bold" />문자 내용 복사하기 (카톡용)</Button>
      <p className="px-1 text-[0.8rem] font-semibold leading-relaxed text-sub">문자 창만 열려요. 받는 사람은 직접 고르고 보내세요. · 출처: 금융감독원·경찰청 피해 대응 안내(KB Think·토스뱅크·메리츠화재 게시 자료) · 번호와 절차는 바뀔 수 있어요</p>
      <Button variant="secondary" className="w-full" onClick={() => nav("/sos")}><ArrowLeft size={22} weight="bold" />다른 상황 고르기</Button>
    </div>
  );
}
