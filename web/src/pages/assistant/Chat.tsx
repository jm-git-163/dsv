import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { DeviceMobile, ListBullets, Microphone, PaperPlaneRight, Lightbulb, CheckCircle, Siren, ChatCircleText, Warning, UserCircle, EnvelopeSimple, Heart, PhoneCall, Trophy, Wallet } from "@phosphor-icons/react";
import { useToast } from "@/components/Toast";
import { askStream, syncFacts, type HelperEvent, type HelperResult, type GuideCard, type UiPart } from "@/lib/helper";
import { store } from "@/lib/store";
import { myDevice } from "@/lib/device";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// AI 비서 대화(무엇이든 물어보세요)와 말벗 안심이 — 기존 앱 ask()/companion()과 같은 서버·같은 기억.
// 질문은 본문(POST)으로만 보내고(AC-PV), 앞 화면에서 넘어온 질문은 주소가 아니라 화면 이동 상태(state)로 받는다.
// 답 아래 버튼은 정해진 부품(lesson·benefit)만 그린다(A2UI, AC-R2). 전화번호는 숫자·하이픈만.
type Msg = { id: number; who: "me" | "ai" | "card"; node: React.ReactNode };
const CHIPS = {
  auto: ["카톡 글씨가 작아요", "이상한 문자가 왔어요", "모르는 전화가 자꾸 와요", "통화 녹음하고 싶어요", "돈을 보냈어요 어떡해요", "스마트폰 배우고 싶어요", "내 이름으로 대출 막고 싶어요", "아들한테 물어보고 싶어요"],
  companion: ["심심해", "오늘 좀 외로워", "옛날 이야기 하고 싶어", "노래 이야기 하자", "손주 자랑할게", "고마워"],
};
// 서버 단계 이벤트를 어르신이 읽을 말로(실시간 표시용)
const JOB: Record<string, string> = { guide: "사용법 안내", scam: "사기 확인", life: "생활·복지 안내", companion: "말벗", handoff: "사람 연결" };
function stepLabel(agent: string, text: string) {
  if (agent === "guard") return "개인정보를 가리는 중…";
  if (agent === "coordinator" && text.includes("동시에")) return "여러 가지를 동시에 찾는 중…";
  if (agent === "coordinator") return "찾는 중…";
  return "생각하는 중…";
}
function routeLabel(intents: string[]) {
  const jobs = intents.map(i => JOB[i]).filter(Boolean);
  return jobs.length ? `${jobs.join(" · ")} 찾는 중…` : "생각하는 중…";
}

const CRISIS = { suicide: ["109", "자살예방 상담전화 109"], abuse: ["1577-1389", "노인보호전문기관 1577-1389"], medical: ["119", "119 응급 신고"] } as const;
const PHONE_OK = /^[0-9-]{3,13}$/;
const Tel = ({ n, label, tone = "danger" }: { n: string; label: string; tone?: "danger" | "teal" }) => !PHONE_OK.test(n) ? null : (
  <a href={`tel:${n}`} className={cn("flex min-h-14 items-center justify-center gap-2 rounded-2xl text-[1.02rem] font-extrabold text-white", tone === "danger" ? "bg-danger" : "bg-teal")}><PhoneCall size={22} weight="fill" />{label}</a>);

function Guide({ c }: { c: GuideCard }) {
  const [done, setDone] = useState<Set<number>>(new Set());
  if (!c.found) return <div className="space-y-3"><p className="text-[1rem] font-semibold leading-relaxed">{c.message}</p><Tel n="1800-0096" label="디지털배움터 1800-0096" tone="teal" /></div>;
  return (
    <div className="space-y-2" data-testid="guide-card">
      <p className="flex items-start gap-2 text-[1.1rem] font-extrabold leading-snug"><Lightbulb size={24} weight="fill" className="mt-0.5 shrink-0 text-honey" />{c.title}</p>
      {c.claim && <p className="text-[1rem] font-semibold leading-relaxed">{c.claim}</p>}
      <ol className="space-y-1.5">{(c.steps ?? []).map((t, i) => (
        <li key={i}><button onClick={() => { setDone(s => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; }); sfx("press"); }} aria-pressed={done.has(i)}
          className={cn("flex min-h-12 w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-[1rem] font-semibold leading-relaxed ring-1", done.has(i) ? "bg-teal-soft ring-teal/40 line-through decoration-teal/60" : "bg-paper ring-line")}>
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-violet text-[0.8rem] font-extrabold text-white">{done.has(i) ? "✓" : i + 1}</span><span>{t}</span></button></li>))}</ol>
      <p className="flex items-start gap-1.5 text-[0.82rem] font-semibold leading-relaxed text-sub"><CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-teal" />
        <span>출처: {c.source} · {c.date}{c.url && <> · <a href={c.url} target="_blank" rel="noopener noreferrer" className="underline">원문</a></>}<br />화면 모양은 휴대폰·앱 버전에 따라 조금 다를 수 있어요.</span></p>
    </div>);
}
function Parts({ list }: { list?: UiPart[] }) {
  const items = (list ?? []).filter(u => u.type === "lesson" || u.type === "benefit");
  if (!items.length) return null;
  return (
    <div className="mt-3 space-y-2 border-t border-dashed border-line pt-3" data-testid="ui-parts">
      <p className="text-[0.85rem] font-extrabold text-sub">이어서 해 볼 것</p>
      {items.map((u, i) => u.type === "lesson"
        ? <Link key={i} to={`/classroom/${encodeURIComponent(u.course ?? "")}/${encodeURIComponent(u.id ?? "")}`} data-part="lesson" className="flex min-h-14 items-center gap-3 rounded-2xl bg-violet-soft px-3 py-2"><Trophy size={24} weight="fill" className="shrink-0 text-violet" /><span><b className="block text-[1rem]">{u.label}</b><small className="text-[0.8rem] font-semibold text-sub">따라 하며 연습하기</small></span></Link>
        : <div key={i} className="space-y-2"><Link to="/benefit" state={{ open: u.id }} data-part="benefit" className="flex min-h-14 items-center gap-3 rounded-2xl bg-teal-soft px-3 py-2"><Wallet size={24} weight="fill" className="shrink-0 text-teal" /><span><b className="block text-[1rem]">{u.label}</b><small className="text-[0.8rem] font-semibold text-sub">{u.stale ? "예전 기준 정보 · 전화로 확인" : "누가·어떻게 받는지 보기"}</small></span></Link>
            {(u.phones ?? []).map(([nm, n]) => <Tel key={n} n={n} label={`${nm} ${n}`} tone="teal" />)}</div>)}
    </div>);
}
function ResultCard({ r }: { r: HelperResult }) {
  if (!r.ok) return <p className="flex items-start gap-2 font-semibold"><Warning size={22} weight="fill" className="shrink-0 text-coral" />{r.agent} 확인이 잠시 안 돼요 ({(r as { error: { message: string } }).error.message})</p>;
  if (r.agent === "guide" || r.agent === "life") return <><Guide c={r.card} /><Parts list={r.ui} /></>;
  if (r.agent === "scam") {
    const L = { high: ["매우 위험", "bg-danger text-white"], medium: ["조심하세요", "bg-honey text-ink"], low: ["판단 어려움 · 직접 확인", "bg-line text-ink"] }[r.level];
    return (
      <div className="space-y-3" data-testid="scam-card">
        <p className={cn("flex items-center gap-2 rounded-2xl px-3 py-2 text-[1.05rem] font-extrabold", L[1])}><Warning size={22} weight="fill" />사기 위험: {L[0]}</p>
        {r.flags.length > 0 && <div className="flex flex-wrap gap-1.5">{r.flags.map(f => <span key={f.label} className="rounded-full bg-coral-soft px-3 py-1 text-[0.88rem] font-bold text-[#8e2a14]">{f.label}</span>)}</div>}
        <p className="text-[1.02rem] font-semibold leading-relaxed">{r.advice}</p>
        {r.card.found && <div className="border-t border-dashed border-line pt-3"><Guide c={r.card} /></div>}
        <div className="grid gap-2"><Tel n="112" label="돈을 보냈다면 112" /><a href="tel:118" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-teal text-[1.02rem] font-extrabold text-white"><ChatCircleText size={22} weight="fill" />문자 상담 118</a></div>
      </div>);
  }
  if (r.agent === "handoff") return (
    <div className="space-y-2.5">
      <p className="flex items-center gap-2 text-[1.08rem] font-extrabold"><UserCircle size={24} weight="fill" className="text-teal" />사람에게 물어보기</p>
      {r.contacts.map(c => <Tel key={c.tel} n={c.tel} label={`${c.name} ${c.tel}`} tone="teal" />)}
      <p className="pt-1 text-[0.95rem] font-semibold"><b>가족에게 보낼 문자 초안</b> — 보내기 전에 꼭 읽어 보세요.</p>
      <p className="rounded-2xl bg-paper p-3 text-[1rem] font-semibold leading-relaxed ring-1 ring-line">{r.draft}</p>
      <a href={`sms:?body=${encodeURIComponent(r.draft)}`} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white text-[1rem] font-extrabold ring-1 ring-line"><EnvelopeSimple size={22} weight="fill" />확인했어요, 문자 앱 열기</a>
    </div>);
  return null;
}

export default function Chat({ mode }: { mode: "auto" | "companion" }) {
  const loc = useLocation();
  const [toastNode, toast] = useToast();
  const [msgs, setMsgs] = useState<Msg[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [listening, setListening] = useState(false);
  const [dev, setDev] = useState<string | null>(myDevice());
  const apps = store.get<string[]>("myapps", []);
  const idRef = useRef(0), end = useRef<HTMLDivElement>(null);
  const add = (who: Msg["who"], node: React.ReactNode) => { const id = ++idRef.current; setMsgs(m => [...m, { id, who, node }]); return id; };
  const drop = (id: number) => setMsgs(m => m.filter(x => x.id !== id));
  const update = (id: number, node: React.ReactNode) => setMsgs(m => m.map(x => (x.id === id ? { ...x, node } : x)));
  // 대답이 길어지면(생각하는 중 → 답, 카드 추가) 화면 아래로 생겨 안 보이거나, 맨 끝에 맞추느라 대답 첫 줄이 위로 지나갔다(2026-11-29 시연).
  // → 내 마지막 질문 다음부터(대답 묶음) 볼 수 있는 만큼 올리되, 대답의 첫 줄은 머리글 아래에 남긴다. 아래 입력창·메뉴 높이만큼은 비운다.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const all = [...document.querySelectorAll<HTMLElement>("main [data-msg]")]; if (!all.length) return;
      let k = all.length - 1; while (k > 0 && all[k].dataset.msg !== "me") k--;
      const first = all[all.length - 1].dataset.msg === "me" ? all[all.length - 1] : all[Math.min(k + 1, all.length - 1)], last = all[all.length - 1];
      const top = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 0) + 12;
      const bottom = innerHeight - (end.current ? parseFloat(getComputedStyle(end.current).scrollMarginBottom) || 0 : 0);
      const dy = Math.min(last.getBoundingClientRect().bottom - bottom, first.getBoundingClientRect().top - top);
      if (dy > 4) scrollBy({ top: dy, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [msgs]);

  const send = (raw: string) => {
    const q = raw.trim().slice(0, 300); if (!q || busy) return;
    setText(""); setBusy(true); add("me", q);
    // 기다리는 동안 지금 하는 단계를 실시간으로(4주 3차시 스트리밍 UI, 대조표 #89) — 화면 읽기 프로그램도 읽게 aria-live
    const live = (t: string) => <span data-testid="live-step" aria-live="polite" className="animate-pulse text-sub">{t}</span>;
    const wait = add("ai", live("생각하는 중…"));
    const steps: string[] = []; let finished = false;
    const lost = () => { setBusy(false); if (finished) return; finished = true; drop(wait); add("ai", "연결이 잠시 끊겼어요. 다시 물어봐 주세요."); };
    const onEvent = (ev: HelperEvent) => {
      if (ev.type === "step") { steps.push(`▶ ${ev.agent}: ${ev.text}`); update(wait, live(stepLabel(ev.agent, ev.text))); }
      if (ev.type === "route") { steps.push(`🧭 할 일 나누기: ${ev.intents.join(", ")}`); update(wait, live(routeLabel(ev.intents))); }
      if (ev.type === "error") steps.push(`⚠ 오류: ${ev.message}`);
      if (ev.type === "result") {
        const r = ev as HelperResult;
        if (r.ok && r.agent === "companion") { add("ai", r.text); if (r.nudge) add("card", <p className="flex items-start gap-2 font-semibold"><Heart size={22} weight="fill" className="shrink-0 text-coral" />{r.nudge}</p>); say(r.text); }
        else add("card", <ResultCard r={r} />);
      }
      if (ev.type === "final") {
        finished = true; drop(wait);
        if (ev.kind === "crisis" && ev.crisis) {
          const [n, label] = CRISIS[ev.crisis]; add("ai", ev.text);
          add("card", <div className="grid gap-2"><Tel n={n} label={label} />{ev.crisis !== "medical" && <a href="tel:112" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-teal text-[1.02rem] font-extrabold text-white"><Siren size={22} weight="fill" />위급하면 112</a>}</div>);
          say(ev.text); return;
        }
        if (ev.kind === "clarify") {
          add("ai", <div className="space-y-2"><p>{ev.text}</p><div className="flex flex-wrap gap-2">{(ev.options ?? []).map(o => (
            <button key={o} onClick={() => { if (o === "갤럭시" || o === "아이폰") { const d = o === "갤럭시" ? "galaxy" : "iphone"; store.set("device", d); setDev(d); syncFacts(); } window.setTimeout(() => sendRef.current(o), 0); }}
              className="min-h-12 rounded-full bg-violet-soft px-4 text-[0.98rem] font-extrabold text-violet">{o}</button>))}</div></div>);
          say(ev.text); return;
        }
        if (ev.kind === "refuse") { add("ai", ev.text); return; }
        if (mode !== "companion" && ev.text && !/^(그러셨|안녕)/.test(ev.text)) add("ai", ev.text);
        if (ev.coverage) add("card", <p className="flex items-start gap-2 font-semibold"><Warning size={22} weight="fill" className="shrink-0 text-coral" />{ev.coverage}</p>);
        const trace = steps.join("\n");
        add("card", <details><summary className="flex min-h-11 cursor-pointer items-center text-[0.9rem] font-extrabold text-sub">AI가 어떻게 답했는지 보기</summary><pre className="mt-2 whitespace-pre-wrap rounded-xl bg-[#0f172a] p-3 text-[0.78rem] leading-relaxed text-[#e2e8f0]">{trace}</pre></details>);
        if (mode !== "companion") say(ev.text);
      }
    };
    askStream({ q, mode }, onEvent).then(lost, lost);
  };
  const sendRef = useRef(send); sendRef.current = send;

  useEffect(() => {
    syncFacts();
    if (mode === "companion") {
      add("ai", <div className="space-y-2"><img src="/static/scenes/companion.jpg" alt="" className="w-full rounded-2xl" /><p>안녕하세요, 저는 <b>AI 말벗 안심이</b>예요. 사람은 아니지만 이야기는 언제든 들어 드릴 수 있어요. 오늘 하루는 어떠셨어요?</p></div>);
      say("안녕하세요, 저는 AI 말벗 안심이예요. 오늘 하루는 어떠셨어요?");
    } else {
      add("ai", <p>안녕하세요! 휴대폰이나 생활에서 막히는 게 있으면 편하게 물어보세요. <b>말로 물어보려면 보라색 버튼</b>을 누르세요.<br /><small className="text-[0.85rem] font-semibold text-sub">공식 기관·제조사 안내만 근거로 답하고, 모르는 건 모른다고 말씀드려요.</small></p>);
      const q = (loc.state as { q?: string } | null)?.q;
      // 넘어온 질문은 한 번만(새로 고침·뒤로 가기에 다시 묻지 않게). 라우터로 다시 이동하면 화면이 새로 그려져 대화가 지워지므로 기록만 조용히 비운다.
      if (q) { try { window.history.replaceState({ ...window.history.state, usr: null }, ""); } catch { /* 무시 */ } window.setTimeout(() => sendRef.current(q), 400); }
      else say("무엇이든 물어보세요. 말로 물어보려면 보라색 버튼을 누르세요.");
    }
  }, []);

  const mic = () => {
    const SR = (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) { toast("이 브라우저는 말로 묻기를 지원하지 않아요. 글자로 입력해 주세요."); return; }
    const r = new SR(); r.lang = "ko-KR"; r.interimResults = false; setListening(true); try { speechSynthesis.cancel(); } catch { /* 없음 */ }
    r.onresult = (e: any) => send(e.results[0][0].transcript); r.onend = () => setListening(false); r.onerror = () => { setListening(false); toast("잘 못 들었어요. 한 번 더 말씀해 주세요."); };
    r.start();
  };

  const lastAi = [...msgs].reverse().find(x => x.who === "ai")?.id;   // 지금 말하는 답에만 안심이 입이 움직이게
  return (
    <div className="space-y-3 pb-44">
      {toastNode}
      <div className="flex gap-2">
        <button onClick={() => { const d = dev === "galaxy" ? "iphone" : "galaxy"; store.set("device", d); setDev(d); syncFacts(); sfx("press"); }} data-testid="dev-pill"
          className="flex min-h-12 items-center gap-1.5 rounded-full bg-white px-4 text-[0.9rem] font-extrabold ring-1 ring-line"><DeviceMobile size={20} weight="fill" className="text-violet" />{dev === "galaxy" ? "갤럭시" : dev === "iphone" ? "아이폰" : "휴대폰 종류 정하기"}</button>
        <Link to="/assistant/apps" className="flex min-h-12 items-center gap-1.5 rounded-full bg-white px-4 text-[0.9rem] font-extrabold ring-1 ring-line"><ListBullets size={20} weight="fill" className="text-violet" />내 폰 앱 {apps.length ? `${apps.length}개` : "등록하기"}</Link>
      </div>
      <div className="space-y-3" data-testid="chat">
        {msgs.map(m => m.who === "me"
          ? <motion.p key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} data-msg="me" className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-violet px-4 py-3 text-[1.05rem] font-semibold leading-relaxed text-white">{m.node}</motion.p>
          : m.who === "ai"
            ? <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} data-msg="ai" className="flex items-start gap-2"><Ansimi listen={m.id === lastAi} className="size-10 shrink-0" /><div className="min-w-0 flex-1 rounded-3xl rounded-tl-md bg-white px-4 py-3 text-[1.05rem] font-semibold leading-relaxed shadow-card ring-1 ring-line/70">{m.node}</div></motion.div>
            : <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} data-msg="card" className="rounded-[var(--radius-card)] bg-white p-4 shadow-card ring-1 ring-line/70">{m.node}</motion.div>)}
        <div ref={end} className="scroll-mb-[13.5rem]" />{/* 새 말이 아래 입력창·메뉴에 가리지 않게 그만큼 띄워서 맞춘다 */}
      </div>
      <div className="fixed inset-x-0 bottom-[calc(5.4rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[560px] space-y-2 border-t border-line/70 bg-paper/95 px-3 pb-2 pt-2 backdrop-blur-xl">
        <div className="flex gap-2 overflow-x-auto pb-1" data-testid="chips">
          {CHIPS[mode].map(c => <button key={c} onClick={() => send(c)} disabled={busy} className="min-h-11 shrink-0 rounded-full bg-white px-3.5 text-[0.92rem] font-extrabold ring-1 ring-line disabled:opacity-50">{c}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); send(text); }} className="flex gap-2">
          <button type="button" onClick={mic} aria-label="말로 묻기" className={cn("grid size-14 shrink-0 place-items-center rounded-2xl bg-violet text-white", listening && "animate-pulse")}><Microphone size={28} weight="fill" /></button>
          <input value={text} onChange={e => setText(e.target.value)} maxLength={300} placeholder={mode === "companion" ? "편하게 말씀해 주세요" : "예: 카톡 글씨가 작아요"} aria-label="질문 입력" autoComplete="off"
            className="min-h-14 min-w-0 flex-1 rounded-2xl bg-white px-4 text-[1.02rem] font-semibold ring-1 ring-line outline-none focus:ring-2 focus:ring-violet" />
          <button aria-label="보내기" disabled={busy} className="grid size-14 shrink-0 place-items-center rounded-2xl bg-coral text-white disabled:opacity-50"><PaperPlaneRight size={26} weight="fill" /></button>
        </form>
      </div>
    </div>
  );
}
