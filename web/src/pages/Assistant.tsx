import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Microphone, PaperPlaneRight, EnvelopeSimple, Phone, CalendarCheck, TextAa, Warning, ChatCircleText, Camera, ShieldCheck } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { IconTile, type Tone } from "@/components/IconTile";
import { useNavigate } from "react-router-dom";
import { Go } from "@/components/Rows";
import { say } from "@/lib/speech";
import { Ansimi } from "@/components/Ansimi";

// AI 비서: '방법만 알려 주는' 데서 끝나지 않고, 할 말 대본·단계별 순서·확인할 번호까지 준비해 준다.
// 단, 결제·송금·비밀번호·인증번호 입력은 절대 대신하지 않는다(어르신이 직접, 옆에서 안내만).
const ACTIONS: { q: string; t: string; s: string; icon: typeof Phone; tone: Tone }[] = [
  { q: "받은 문자가 사기인지 확인해 주세요", t: "이 문자, 사기일까요?", s: "문자 내용을 보여 주면 위험 신호를 짚어 줘요", icon: EnvelopeSimple, tone: "danger" },
  { q: "병원에 전화해서 진료 예약할 때 할 말을 순서대로 알려 주세요", t: "전화할 때 할 말 만들기", s: "병원·주민센터 통화 대본을 써 줘요", icon: Phone, tone: "teal" },
  { q: "스마트폰으로 병원 진료 예약하는 순서를 알려 주세요", t: "예약하는 순서 알려 줘", s: "병원·기차·주민센터 예약을 단계별로", icon: CalendarCheck, tone: "sky" },
  { q: "카톡 글씨가 작아요", t: "카톡 글씨 크게 하기", s: "내 휴대폰 기종에 맞춰 알려 줘요", icon: TextAa, tone: "violet" },
  { q: "돈을 보냈어요 어떡해요", t: "돈을 보냈어요, 어떡해요?", s: "지금 바로 할 일 3가지", icon: Warning, tone: "danger" },
];

export default function Assistant() {
  const [q, setQ] = useState(""), [listening, setL] = useState(false);
  useEffect(() => { say("AI 비서예요. 궁금한 것을 말하거나 아래에서 골라 주세요."); }, []);
  // 질문은 주소에 싣지 않는다(AC-PV): 대화 화면으로 넘길 때 화면 이동 상태(state)로만 넘기고, 대화 화면은 본문(POST)으로 묻는다.
  const nav = useNavigate();
  const go = (text: string) => { const t = text.trim(); if (t) nav("/assistant/chat", { state: { q: t } }); };
  const mic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("이 브라우저는 말로 묻기를 지원하지 않아요. 글자로 입력해 주세요."); return; }
    const r = new SR(); r.lang = "ko-KR"; setL(true);
    r.onresult = (e: any) => { const t = e.results[0][0].transcript; setQ(t); go(t); };
    r.onend = () => setL(false); r.onerror = () => setL(false); r.start();
  };
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-violet-soft to-coral-soft px-5 pb-6 pt-6 text-center">
          <Ansimi mood="wow" listen className="mx-auto size-24 drop-shadow-lg" />
          <p className="mt-3 text-[1.3rem] font-extrabold">무엇을 도와드릴까요?</p>
          <p className="mt-1 text-[0.92rem] font-semibold text-sub">말로 해도 되고, 글자로 써도 돼요</p>
          <motion.button onClick={mic} whileTap={{ scale: 0.94 }} aria-label="말로 물어보기"
            className={`mx-auto mt-5 grid size-24 place-items-center rounded-full bg-gradient-to-br from-[#9d84ff] to-violet text-white shadow-[0_14px_30px_-10px_#6d4fd8] ${listening ? "animate-pulse" : ""}`}>
            <Microphone size={44} weight="fill" />
          </motion.button>
          <p className="mt-2 text-[0.9rem] font-extrabold text-violet">{listening ? "듣고 있어요…" : "눌러서 말하기"}</p>
        </div>
        <form onSubmit={e => { e.preventDefault(); go(q); }} className="flex gap-2 p-4">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="예: 카톡 사진 보내는 법" aria-label="질문 입력"
            className="min-h-14 min-w-0 flex-1 rounded-2xl bg-paper px-4 text-[1.02rem] font-semibold ring-1 ring-line outline-none focus:ring-2 focus:ring-violet" />
          <button className="grid min-h-14 w-14 place-items-center rounded-2xl bg-violet text-white" aria-label="보내기"><PaperPlaneRight size={26} weight="fill" /></button>
        </form>
      </Card>

      <SectionTitle title="이렇게 도와드려요" hint="눌러서 바로 시작" />
      <Card className="divide-y divide-line/70 overflow-hidden">
        {ACTIONS.map(a => (
          <Go key={a.t} to="/assistant/chat" state={{ q: a.q }} label={a.t} className="flex min-h-[84px] items-center gap-4 px-4 py-3 active:bg-black/[0.03]">
            <IconTile icon={a.icon} tone={a.tone} />
            <span className="flex-1"><b className="block text-[1.05rem] font-extrabold">{a.t}</b><small className="block text-[0.86rem] font-medium text-sub">{a.s}</small></span>
          </Go>))}
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <Go to="/assistant/apps" className="flex flex-col gap-2 rounded-[var(--radius-card)] bg-white p-4 shadow-card ring-1 ring-line/70"><IconTile icon={Camera} tone="sky" /><b className="text-[1rem] font-extrabold">사진으로 앱 사용법</b></Go>
        <Go to="/talk" className="flex flex-col gap-2 rounded-[var(--radius-card)] bg-white p-4 shadow-card ring-1 ring-line/70"><IconTile icon={ChatCircleText} tone="teal" /><b className="text-[1rem] font-extrabold">말벗 안심이</b></Go>
      </div>
      <Go to="/promise" label="안심 약속 5가지 보기" className="flex min-h-14 items-start gap-2 rounded-2xl bg-teal-soft p-4 text-[0.88rem] font-semibold leading-relaxed text-[#0a524c] active:bg-[#cdebe6]">
        <ShieldCheck size={22} weight="fill" className="mt-0.5 shrink-0" />
        <span>결제·송금·비밀번호·인증번호 입력은 AI가 대신하지 않아요. 순서와 할 말을 준비해 드리고, 마지막 누르기는 어르신이 직접 해요.
          <b className="mt-1 block text-[0.95rem] font-extrabold underline underline-offset-4">안심 약속 5가지 보기 ›</b></span>
      </Go>
    </div>
  );
}
