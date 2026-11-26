import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Warning, CheckCircle, ArrowRight, UserCircle, Lightbulb, Heart, ChatCircleText, ArrowCounterClockwise, House, Star } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Phone, FbBox } from "@/components/Phone";
import { addStar, markDaily } from "@/lib/progress";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// 진짜? 가짜? 문자 — 기존 앱(static/app.js smishQuiz)과 같은 문제(data/lessons.json smish)·같은 보상 규칙(AC-FL)
type Msg = { from: string; text: string; fake: boolean; why: string };
const N = 5, GREAT = 4;   // v30: 사기 연습은 짧게(사용자 판단 2026-11-26) — 생활 연습이 중심
// 수상한 부분(링크·돈·인증번호·앱 설치·급하게 등) — 기존 앱의 FLAG_RE 와 같은 규칙
const FLAG_RE = /(https?:\/\/\S+|[\w.-]+\.(?:com|kr|net|ly|me|xyz|top|cc)\S*|인증번호|비밀번호|상품권|결제|송금|이체|입금|계좌|카드\s?사진|신분증|앱\s?설치|설치|링크|클릭|급하게|급히|지금\s?바로|오늘\s?중|미납|환급|정지|연체|대출|택배|주소\s?확인|당첨|원금\s?보장|수익|오픈채팅|공부방|투자|깔아|\d+만\s?원|도와주)/g;
const FAMILY_MSG = "이 문자 진짜인지 같이 봐 줄래? 링크는 안 눌렀어. (캡처 사진 보낼게)";
const ONE_LINE = "링크·돈·인증번호·앱 설치를 요구하면 일단 의심! 공식 앱이나 내가 아는 번호로 확인해요.";
const mix = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5);
// 사기 3 + 안내 2 를 섞어서(5문제라도 둘 다 꼭 만나게)
const pick = (all: Msg[]) => mix([...mix(all.filter(m => m.fake)).slice(0, 3), ...mix(all.filter(m => !m.fake)).slice(0, N - 3)]);

export default function SmishQuiz() {
  const nav = useNavigate();
  const all = useRef<Msg[]>([]), rewarded = useRef(false);
  const [pool, setPool] = useState<Msg[] | null>(null), [error, setError] = useState(false);
  const [i, setI] = useState(0), [score, setScore] = useState(0), [answer, setAnswer] = useState<boolean | null>(null);
  const [done, setDone] = useState(false), [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  useEffect(() => {
    fetch("/api/learn").then(r => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
      .then((d: { smish?: Msg[] }) => { if (!d.smish?.length) throw new Error("empty"); all.current = d.smish; setPool(pick(d.smish)); })
      .catch(() => setError(true));
  }, []);

  const m = pool && !done ? pool[i] : null;
  useEffect(() => { if (m) say(`${m.from}에게서 온 문자예요. ${m.text.replace(/http\S+/g, "링크")}`); }, [m]);
  // 답하면 설명과 '다음' 버튼이 아래 메뉴에 가리지 않게 화면을 살짝 올려 준다(어르신이 스크롤하지 않아도 되게)
  const fbRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (answer !== null) fbRef.current?.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [answer]);

  const choose = (saysFake: boolean) => {
    if (!m || answer !== null) return;
    const ok = saysFake === m.fake; if (ok) setScore(s => s + 1); sfx(ok ? "success" : "error");
    setAnswer(ok); say((m.fake ? "사기 문자예요. " : "링크·돈 요구가 없는 안내 문자예요. ") + m.why);
  };
  const next = () => {
    if (!pool || answer === null) return;
    if (i + 1 < pool.length) { setI(i + 1); setAnswer(null); return; }
    if (!rewarded.current) { rewarded.current = true; addStar(score >= GREAT ? 2 : 1); markDaily("practice"); sfx("achievement"); }
    setDone(true); say(`${pool.length}개 중 ${score}개 맞혔어요! ${ONE_LINE}`);
  };
  const again = () => { rewarded.current = false; setI(0); setScore(0); setAnswer(null); setCopied(null); setDone(false); setPool(pick(all.current)); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(FAMILY_MSG); setCopied("ok"); say("복사했어요. 카톡 가족 방에 붙여 넣고 캡처 사진을 같이 보내세요."); }
    catch { setCopied("fail"); }
  };

  if (error) return <Card className="p-6 text-center"><p className="text-[1.1rem] font-bold">연결이 잠깐 불안정해요.</p><Button className="mt-4 w-full" onClick={() => location.reload()}>다시 시도하기</Button></Card>;
  if (!pool) return <div className="grid min-h-[50vh] place-items-center"><img src="/static/icons/mascot_think.png" alt="준비 중" className="size-20 animate-bounce" /></div>;

  if (done) {
    const great = score >= GREAT;
    return (
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 22 }} className="space-y-4">
        <Card className="overflow-hidden text-center">
          <div className={cn("px-5 pb-6 pt-7", great ? "bg-gradient-to-b from-honey-soft to-white" : "bg-gradient-to-b from-sky-soft to-white")}>
            <motion.div initial={{ y: 20, scale: 0.6 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14 }} className="mx-auto size-28"><Ansimi mood={great ? "joy" : "smile"} cheer={1} className="size-full" /></motion.div>
            <p className="mt-2 text-[1.6rem] font-extrabold">{pool.length}개 중 {score}개 맞혔어요!</p>
            <p className="mt-1 text-[1rem] font-bold text-sub">{great ? "사기 문자 박사님이에요!" : "다시 하면 더 잘하실 거예요."}</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-[1rem] font-extrabold text-[#8a5a00]"><Star size={22} weight="fill" className="text-honey" />별 +{great ? 2 : 1}</p>
          </div>
          <div className="space-y-3 p-5 text-left">
            <div className="rounded-2xl bg-honey-soft p-4"><b className="flex items-center gap-2 text-[1rem] text-[#6b4600]"><Lightbulb size={22} weight="fill" />한 줄 정리</b><p className="mt-1 text-[0.98rem] font-semibold">{ONE_LINE}</p></div>
            <div className="rounded-2xl bg-coral-soft p-4"><b className="flex items-center gap-2 text-[1rem] text-[#8e2a14]"><Heart size={22} weight="fill" />진짜로 이상한 문자가 오면</b>
              <ol className="mt-2 list-decimal space-y-1 pl-6 text-[0.98rem] font-semibold">
                <li>링크는 누르지 않아요</li>
                <li>화면을 캡처해서 가족에게 <b className="font-extrabold">"이거 진짜야?"</b> 물어봐요</li>
                <li>돈을 보냈다면 바로 <b className="font-extrabold">112</b></li>
              </ol>
              <Button variant="secondary" size="md" className="mt-3 h-auto w-full px-3 py-2 leading-snug" onClick={copy}><ChatCircleText size={24} weight="fill" className="shrink-0 text-teal" />가족에게 보낼 말 복사하기</Button>
              {copied && <p role="status" className="mt-2 text-[0.92rem] font-bold text-[#0a524c]">{copied === "ok" ? "복사했어요. 카톡 가족 방에 붙여 넣고 캡처 사진을 같이 보내세요." : `이렇게 보내세요: "${FAMILY_MSG}"`}</p>}
            </div>
          </div>
        </Card>
        <Button className="w-full" onClick={again}><ArrowCounterClockwise size={26} weight="bold" />다시 하기</Button>
        <Button variant="secondary" className="w-full" onClick={() => nav("/")}><House size={24} weight="fill" />홈으로</Button>
      </motion.div>
    );
  }

  const q = pool[i], flagged = answer !== null && q.fake;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 px-1 text-[0.95rem] font-extrabold text-sub">
        <span>{i + 1} / {pool.length}</span>
        <span className="h-3 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={pool.length} aria-valuenow={i} aria-label="푼 문제 수">
          <span className="block h-full rounded-full bg-coral transition-[width] duration-300" style={{ width: `${(i / pool.length) * 100}%` }} />
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}>
          <Phone>
            <div className="flex items-center gap-3 border-b border-line/70 px-5 py-3"><UserCircle size={40} weight="fill" className="shrink-0 text-sub/60" /><b className="min-w-0 flex-1 text-[1.02rem]">{q.from}</b></div>
            <div className="min-h-[150px] px-4 py-4">
              <p className="mb-2 text-center text-[0.8rem] font-bold text-sub">오늘</p>
              <div data-testid="sms-bubble" className={cn("max-w-[92%] break-words rounded-3xl rounded-tl-md bg-white p-4 text-[1.02rem] font-semibold leading-relaxed shadow-card", flagged && "text-[#5f6672]")}>
                {flagged ? q.text.split(FLAG_RE).map((p, k) => k % 2
                  ? <mark key={k} className="rounded-md bg-[#ffe1e1] px-0.5 font-black text-[#b3121f] shadow-[inset_0_-3px_0_#f2a1a1]">{p}</mark>
                  : <span key={k}>{p}</span>) : q.text}
              </div>
            </div>
          </Phone>
        </motion.div>
      </AnimatePresence>
      {answer === null ? (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" size="md" className="h-auto min-h-[88px] flex-col gap-1 px-2 py-3 text-[1.05rem] text-[#b3121f] ring-2 ring-danger/60" onClick={() => choose(true)}><Warning size={30} weight="fill" />사기 같아요</Button>
          <Button variant="secondary" size="md" className="h-auto min-h-[88px] flex-col gap-1 px-2 py-3 text-[1.05rem]" onClick={() => choose(false)}><CheckCircle size={30} weight="fill" className="text-teal" />괜찮아 보여요</Button>
        </div>
      ) : (
        <div ref={fbRef} className="scroll-mb-32 space-y-3">
          <FbBox fb={{ label: answer ? "safe" : "risky", title: q.fake ? "사기 문자예요." : "링크·돈 요구가 없는 안내 문자예요.", text: q.why }} />
          <Button className="w-full" onClick={next}>다음<ArrowRight size={26} weight="bold" /></Button>
        </div>
      )}
    </div>
  );
}
