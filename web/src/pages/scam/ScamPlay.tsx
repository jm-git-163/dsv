import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Sparkle, LinkBreak, Trash, ShieldCheck, PhoneX, PhoneCall, CheckCircle, Lightbulb, UserCircle, ArrowCounterClockwise, Trophy, Cube, Star } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Phone, FbBox, type Fb } from "@/components/Phone";
import { post, addStar, bump, markDaily } from "@/lib/progress";
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

type ToolCall = { tool: string; question: string; sql?: string; rows?: number; error?: string };
type Start = { session_id: string; ai_notice: string; difficulty?: number; hint_mode: boolean; scenario: { id: string; title: string; stages: number }; sms: { from: string; text: string; link_label: string }; director_tool?: ToolCall[] };
type Turn = { caller: string; technique: string; stage: number; stages: number; line: string; llm: string; grounding: string[]; choices: string[]; hint: string | null };
type Summary = { good: string; remember: string; risky_count: number; scenario: string; flow: string; source: string };
type Phase = "load" | "sms" | "ring" | "noanswer" | "call" | "done" | "error";


export default function ScamPlay() {
  const [qs] = useSearchParams(), nav = useNavigate();
  const [phase, setPhase] = useState<Phase>("load"), [S, setS] = useState<Start | null>(null);
  const [fb, setFb] = useState<Fb>(null), [turn, setTurn] = useState<Turn | null>(null), [busy, setBusy] = useState(false);
  const [trace, setTrace] = useState<string[]>([]), [sum, setSum] = useState<{ ok: boolean; s: Summary } | null>(null);
  const es = useRef<EventSource | null>(null);

  useEffect(() => {
    post<Start>("/api/scam/start", { alias: store.get("alias", "") || "손님", scenario: qs.get("s") || null })
      .then(s => {
        // 감독(director)이 시작할 때 부른 NL2SQL 툴 기록을 'AI가 어떻게 움직이는지 보기'에 먼저 보여 준다(발표 시연용)
        setTrace((s.director_tool ?? []).map(c => c.error ? `▶ director → ${c.tool}("${c.question}") 실패: ${c.error}` : `▶ director → ${c.tool}("${c.question}") ${c.rows ?? 0}행 · 난이도 ${s.difficulty ?? "?"}${s.hint_mode ? " · 힌트" : ""}`));
        setS(s); setPhase("sms"); sfx("notification"); say("문자가 왔어요. 어떻게 할지 골라 보세요."); })
      .catch(() => setPhase("error"));
    return () => es.current?.close();
  }, []);

  const smsAct = async (a: "click" | "delete" | "verify") => {
    if (!S) return; setBusy(true);
    const x = await post<{ feedback: string }>("/api/scam/sms", { session_id: S.session_id, action: a });
    const bad = a === "click"; sfx(bad ? "error" : "success");
    setFb({ label: bad ? "risky" : "safe", text: x.feedback }); setPhase("ring"); setBusy(false);
    say(x.feedback + " 이어서 모르는 번호로 전화가 왔어요. 받을까요, 받지 않을까요?");
  };
  const noAnswer = () => { sfx("success"); addStar(1); setFb(null); setPhase("noanswer"); say("잘하셨어요. 모르는 번호는 받지 않아도 괜찮아요. 걱정되면 그 기관 대표번호를 직접 찾아서 확인하세요."); };

  const callTurn = (choice: number) => {
    if (!S) return; es.current?.close(); setBusy(true); setPhase("call");
    const src = new EventSource(`/api/scam/turn?session_id=${S.session_id}&choice=${choice}`); es.current = src;
    src.onmessage = e => {
      const ev = JSON.parse(e.data);
      if (ev.type === "step") setTrace(t => [...t, `▶ ${ev.agent}: ${ev.text}`]);
      if (ev.type === "guard") setTrace(t => [...t, `🛡 차단 훅: ${ev.violations.length ? "차단 " + ev.violations.join(", ") : "통과"}`]);
      if (ev.type === "judge") { setTrace(t => [...t, `⚖ judge: ${ev.label}`]); sfx(ev.label === "safe" ? "success" : "error"); setFb({ label: ev.label, text: ev.feedback }); }
      if (ev.type === "final") {
        src.close(); setBusy(false);
        if (ev.done) {
          const ok = ev.result === "pass"; if (ok) { addStar(2); bump("scam"); sfx("achievement"); } markDaily("practice");
          setSum({ ok, s: ev.summary }); setPhase("done");
          say((ok ? "사기를 막아 냈어요! " : "괜찮아요, 연습이니까요. ") + "기억할 점. " + ev.summary.remember); return;
        }
        setTurn(ev); setTrace(t => [...t, `📚 근거 문서: ${ev.grounding.join(", ")} · LLM: ${ev.llm}`]); say(`${ev.caller}. ${ev.line}`);
      }
      if (ev.type === "error") { src.close(); setBusy(false); setFb({ label: "neutral", text: ev.message }); }
    };
    src.onerror = () => { src.close(); setBusy(false); };
  };

  if (phase === "error") return <Card className="p-6 text-center"><p className="text-[1.1rem] font-bold">연결이 잠깐 불안정해요.</p><Button className="mt-4 w-full" onClick={() => location.reload()}>다시 시도하기</Button></Card>;
  if (phase === "load" || !S) return <div className="grid min-h-[50vh] place-items-center"><img src="/static/icons/mascot_think.png" alt="준비 중" className="size-20 animate-bounce" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-full bg-violet-soft px-4 py-2 text-[0.84rem] font-extrabold text-violet"><Sparkle size={18} weight="fill" />{S.ai_notice}</div>
      <AnimatePresence mode="wait">
        {phase === "sms" && (
          <motion.div key="sms" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
            {S.hint_mode && <FbBox fb={{ label: "neutral", text: "지난번엔 어려우셨죠? 이번엔 힌트가 함께 나와요." }} />}
            <Phone>
              <div className="flex items-center gap-3 border-b border-line/70 px-5 py-3"><UserCircle size={40} weight="fill" className="text-sub/60" /><span className="flex-1"><b className="block text-[1.02rem]">{S.sms.from}</b><small className="text-[0.8rem] font-bold text-coral">모르는 번호</small></span></div>
              <div className="min-h-[220px] px-4 py-5">
                <p className="mb-2 text-center text-[0.75rem] font-bold text-sub">오늘 오전 9:40</p>
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.2, type: "spring" }}
                  className="max-w-[88%] rounded-3xl rounded-tl-md bg-white p-4 text-[1rem] font-semibold leading-relaxed shadow-card">
                  {S.sms.text}
                  <button onClick={() => smsAct("click")} disabled={busy} className="mt-3 flex min-h-12 w-full items-center gap-2 rounded-xl bg-sky-soft px-3 text-left text-[0.9rem] font-bold text-sky underline"><LinkBreak size={20} weight="bold" />{S.sms.link_label}</button>
                </motion.div>
              </div>
            </Phone>
            <Card className="flex items-center gap-3 p-4"><Ansimi mood="think" className="size-14" /><p className="text-[1.08rem] font-extrabold">이 문자를 어떻게 할까요?</p></Card>
            <div className="grid gap-3">
              <Button variant="secondary" disabled={busy} onClick={() => smsAct("delete")}><Trash size={26} weight="fill" />지우기</Button>
              <Button variant="secondary" disabled={busy} onClick={() => smsAct("verify")}><ShieldCheck size={26} weight="fill" className="text-teal" />보호나라·공식 번호로 확인</Button>
            </div>
            <p className="text-center text-[0.85rem] font-semibold text-sub">연습 주제: {S.scenario.title} · {S.scenario.stages}단계</p>
          </motion.div>)}

        {phase === "ring" && (
          <motion.div key="ring" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <FbBox fb={fb} />
            <Phone className="bg-[#14202e]">
              <div className="flex min-h-[420px] flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#24364d] to-[#14202e] px-6 py-8 text-white">
                <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} className="grid size-28 place-items-center rounded-full bg-white/10 ring-8 ring-white/5"><UserCircle size={84} weight="fill" className="text-white/80" /></motion.div>
                <p className="mt-3 text-[1.5rem] font-extrabold">모르는 번호</p><p className="text-[0.95rem] font-semibold text-white/75">전화가 왔어요 · 어떻게 하시겠어요?</p>
                <div className="mt-8 grid w-full grid-cols-2 gap-6">
                  <button onClick={noAnswer} className="flex flex-col items-center gap-2"><span className="grid size-20 place-items-center rounded-full bg-[#e5484d] shadow-lg"><PhoneX size={38} weight="fill" /></span><b className="text-[1rem]">받지 않기</b></button>
                  <button onClick={() => { say("모르는 번호는 받지 않아도 괜찮아요. 이번엔 받은 김에, 이상한 말이 나오면 끊는 연습을 해요."); setFb(null); callTurn(-1); }} className="flex flex-col items-center gap-2"><span className="grid size-20 place-items-center rounded-full bg-[#30a46c] shadow-lg"><PhoneCall size={38} weight="fill" /></span><b className="text-[1rem]">받기</b></button>
                </div>
              </div>
            </Phone>
          </motion.div>)}

        {phase === "noanswer" && (
          <motion.div key="noans" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3">
            <FbBox fb={{ label: "safe", text: "잘하셨어요! 모르는 번호는 받지 않아도 괜찮아요. 정말 중요한 일이면 문자나 음성 메시지가 남아요. 걱정되면 그 기관의 대표번호를 직접 찾아 걸어 확인하세요." }} />
            <Button className="w-full" onClick={() => { markDaily("practice"); nav("/scam"); }}><CheckCircle size={26} weight="fill" />잘 알겠어요 (별 +1)</Button>
            <Button variant="secondary" className="w-full" onClick={() => callTurn(-1)}><PhoneCall size={24} weight="fill" />실수로 받았다면? 끊는 연습 하기</Button>
          </motion.div>)}

        {phase === "call" && (
          <motion.div key="call" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <Phone className="bg-[#14202e]">
              <div className="bg-gradient-to-b from-[#24364d] to-[#14202e] px-5 pb-5 pt-6 text-white">
                <div className="flex items-center gap-3"><span className="grid size-14 place-items-center rounded-full bg-white/10"><UserCircle size={44} weight="fill" className="text-white/80" /></span>
                  <span className="flex-1"><b className="block text-[1.15rem]">{turn?.caller ?? "연결 중…"}</b><small className="text-[0.82rem] font-semibold text-white/70">통화 중 · 연습 · <span data-testid="call-ai-notice" className="font-extrabold text-[#c9bcff]">AI 가상 대화</span></small></span></div>
                {turn && <>
                  <div className="mt-4 flex gap-1.5">{Array.from({ length: turn.stages }, (_, i) => <span key={i} className={cn("h-2 flex-1 rounded-full", i < turn.stage ? "bg-honey" : "bg-white/15")} />)}</div>
                  <p className="mt-2 text-[0.8rem] font-bold text-honey">{turn.stage}/{turn.stages}단계 · 수법: {turn.technique}</p>
                  <motion.p key={turn.line} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-2xl bg-white/10 p-4 text-[1.08rem] font-semibold leading-relaxed">“{turn.line}”</motion.p>
                </>}
                {busy && <p className="mt-4 animate-pulse text-center text-[0.9rem] font-bold text-white/70">상대가 말하는 중…</p>}
              </div>
            </Phone>
            <FbBox fb={fb} />
            {turn && !busy && <div className="grid gap-2.5">
              {turn.choices.map((c, i) => <Button key={i} variant="secondary" size="md" className="h-auto justify-start py-3 text-left text-[1rem] leading-snug" onClick={() => callTurn(i)}>{c}</Button>)}
              {turn.hint && <FbBox fb={{ label: "neutral", text: turn.hint }} />}
            </div>}
            {/* 끊기는 언제나 보이게(아래 메뉴 바로 위에 붙음, AC-06) */}
            <div className="sticky bottom-[calc(88px+env(safe-area-inset-bottom))] z-20 -mx-4 bg-gradient-to-t from-paper from-70% to-transparent px-4 pb-2 pt-5">{/* 뒤에 깔린 띠: 잘린 글자가 비치지 않게 */}
              <Button data-testid="hangup" variant="danger" className="w-full shadow-lift" disabled={busy} onClick={() => callTurn(99)}><PhoneX size={28} weight="fill" />끊고 직접 확인하기</Button>
            </div>
            <details className="rounded-2xl bg-white p-4 ring-1 ring-line"><summary className="flex min-h-11 cursor-pointer items-center gap-2 text-[0.92rem] font-extrabold text-sub"><Cube size={20} />AI가 어떻게 움직이는지 보기 (발표용)</summary>
              <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-[#0f172a] p-3 text-[0.78rem] leading-relaxed text-[#e2e8f0]">{trace.join("\n")}</pre></details>
          </motion.div>)}

        {phase === "done" && sum && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="space-y-4">
            <FbBox fb={fb} />
            <Card className="overflow-hidden text-center">
              <div className={cn("px-5 pb-6 pt-7", sum.ok ? "bg-gradient-to-b from-honey-soft to-white" : "bg-gradient-to-b from-sky-soft to-white")}>
                <motion.div initial={{ y: 20, scale: 0.6 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14 }} className="mx-auto size-28"><Ansimi mood={sum.ok ? "joy" : "smile"} cheer={sum.ok ? 1 : 0} className="size-full" /></motion.div>
                <p className="mt-2 text-[1.6rem] font-extrabold">{sum.ok ? "사기를 막아 냈어요!" : "괜찮아요, 연습이니까요"}</p>
                {sum.ok && <p className="mt-1 flex items-center justify-center gap-1 text-[1rem] font-extrabold text-[#8a5a00]"><Star size={22} weight="fill" className="text-honey" />별 +2</p>}
              </div>
              <div className="space-y-3 p-5 text-left">
                <div className="rounded-2xl bg-teal-soft p-4"><b className="flex items-center gap-2 text-[1rem] text-[#0a524c]"><CheckCircle size={22} weight="fill" />잘한 점</b><p className="mt-1 text-[0.98rem] font-semibold">{sum.s.good}</p></div>
                <div className="rounded-2xl bg-coral-soft p-4"><b className="flex items-center gap-2 text-[1rem] text-[#8e2a14]"><Lightbulb size={22} weight="fill" />기억할 점</b><p className="mt-1 text-[0.98rem] font-semibold">{sum.s.remember}</p></div>
                <div className="rounded-2xl bg-violet-soft p-4"><b className="text-[1rem] text-violet">이번 사기의 흐름</b>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">{sum.s.flow.split(" → ").map((t, i, a) => <span key={i} className="flex items-center gap-1.5"><span className="rounded-full bg-white px-3 py-1 text-[0.85rem] font-bold">{t}</span>{i < a.length - 1 && <span className="text-violet">→</span>}</span>)}</div>
                  <p className="mt-2 text-[0.78rem] font-semibold text-sub">출처: {sum.s.source}</p></div>
              </div>
            </Card>
            <Button className="w-full" onClick={() => nav("/scam")}><ArrowCounterClockwise size={26} weight="bold" />다시 연습하기</Button>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" size="md" asChild><Link to="/info"><ShieldCheck size={22} weight="fill" className="text-teal" />신고 번호</Link></Button>
              <Button variant="secondary" size="md" asChild><Link to="/brag"><Trophy size={22} weight="fill" className="text-coral" />가족에게 자랑</Link></Button>
            </div>
          </motion.div>)}
      </AnimatePresence>
    </div>
  );
}
