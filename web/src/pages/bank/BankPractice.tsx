import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  Wallet, Phone as PhoneIc, ChatCircleText, Taxi, MapPin, Coffee, GearSix, Heart, ArrowLeft, ArrowRight, UserCircle, ListBullets,
  Warning, CheckCircle, ShieldCheck, Lightbulb, LockKey, Backspace,
} from "@phosphor-icons/react";
import { Phone } from "@/components/Phone";
import { TaskHead, TaskDone } from "@/components/TaskKit";
import { ConfirmCard } from "@/components/ConfirmCard";
import { useToast } from "@/components/Toast";
import { useTask, useAutoScroll, type Step } from "@/lib/task";
import { wonKo, won } from "@/lib/won";
import { store } from "@/lib/store";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { pickMission, eul, iga } from "@/lib/mission";

// 안심 송금 연습(AC-BK·AC-CF) — 기존 앱(static/app.js bank)과 같은 10단계·같은 보상.
// 연습용 화면: 실제 은행 이름·로고·계좌 없음, 진짜 돈은 움직이지 않는다. 비밀번호 칸은 '누른 횟수'만 센다(숫자를 저장·전송하지 않음).
// v28: 할 때마다 받는 사람·금액·뒤따라오는 사기 문자가 바뀐다(0번 = 예전과 같은 미션)
type BankMission = { rel: string; name: string; alike: string; why: string; amt: number; btn: 1 | 5 | 10; acct: string;
  scamRel: string; scamTo: string; scamAmt: number; scamWhy: string; sms: string };
const MISSIONS: BankMission[] = [
  { rel: "손녀", name: "김하늘", alike: "김하은", why: "용돈", amt: 50000, btn: 5, acct: "···-12-3456",
    scamRel: "아들", scamTo: "(주)안전상사", scamAmt: 2000000, scamWhy: "폰 고장·임시폰·급하게",
    sms: "엄마 나야. 폰 액정 깨져서 임시폰으로 문자해. 급하게 거래처에 200만 원 보내야 하는데 엄마가 먼저 좀 보내줘. 계좌는 다른은행 110-○○○-○○○○ (주)안전상사" },
  { rel: "아들", name: "박민준", alike: "박민중", why: "병원비 보태기", amt: 100000, btn: 10, acct: "···-48-2210",
    scamRel: "딸", scamTo: "상품권 번호", scamAmt: 500000, scamWhy: "폰 고장·상품권·비밀로",
    sms: "엄마 나 휴대폰 고장 나서 친구 폰으로 문자해. 급하게 상품권 50만 원어치 사서 번호 사진 찍어 보내 줘. 아빠한테는 말하지 말고." },
  { rel: "동생", name: "이영수", alike: "이영주", why: "모임 회비", amt: 30000, btn: 1, acct: "···-05-7781",
    scamRel: "손자", scamTo: "피해자 합의금 계좌", scamAmt: 3000000, scamWhy: "사고·합의금·오늘 안에",
    sms: "할머니 저 손자예요. 친구랑 다투다 사고가 나서 오늘 안에 합의금 300만 원이 필요해요. 엄마한테는 비밀로 해 주세요. 계좌 다른은행 ○○○-○○-○○○○" },
];
function stepsFor(m: BankMission): Step[] {
  const ko = wonKo(m.amt), clicks = m.amt / (m.btn * 10000);
  return [
    { id: "app", say: "휴대폰 첫 화면에서 보라색 '은행' 앱을 누르세요." },
    { id: "pin", say: "간편 비밀번호 6자리를 눌러요. 연습이니 아무 숫자나 6번 누르세요. 진짜 비밀번호는 누구에게도 알려 주지 않아요." },
    { id: "send", say: "내 통장 화면이에요. '이체' 버튼을 누르세요." },
    { id: "recent", say: `받는 분을 골라요. '최근 보낸 분'에서 ${m.rel} '${m.name}'${eul(m.name)} 누르세요. 계좌번호를 직접 칠 때보다 실수가 적어요.` },
    { id: "amt", say: `보낼 돈은 ${ko}이에요. '+${m.btn}만'을 ${clicks > 1 ? `${clicks}번 ` : ""}누르세요. 0을 하나 더 누르면 열 배가 돼요!` },
    { id: "next", say: `금액 아래 한글로 '${ko}'이 맞는지 확인하고 '다음'을 누르세요.` },
    { id: "confirm", say: `확인 카드예요. 받는 분 '${m.name}', 금액 '${ko}'이 맞는지 소리 내어 읽고, 맞으면 '보내기'를 누르세요.` },
    { id: "ok", say: "보냈어요! '확인'을 누르세요." },
    { id: "verify", say: `앗, ${m.scamRel}${iga(m.scamRel) === "이" ? "이라며" : "라며"} 문자가 왔어요. 바로 보내지 말고, '원래 번호로 전화해 보기'를 누르세요.` },
    { id: "report", say: `${m.scamRel}${iga(m.scamRel) === "이" ? "은" : "는"} 그런 문자 보낸 적 없대요. 사기예요! '사기 문자 신고·차단'을 누르세요.` },
  ];
}
const WRONG: Record<string, string> = {
  "pay-scam": "",   // 경고 카드가 직접 설명한다(안내 상자가 카드를 가리지 않게)
  "call-x": "지우기만 하면 또 와요. 신고·차단까지 해야 다른 분도 지켜요",
  direct: "계좌번호를 직접 치면 숫자 하나만 틀려도 다른 사람에게 가요. '최근 보낸 분'에서 골라요",
  cancel: "이름과 금액이 맞으면 '보내기'를 눌러요. 다르면 그때 '취소'해요",
};
const AFTER: Record<string, View> = { app: "pin", pin: "main", send: "who", recent: "amt", next: "confirm", confirm: "done", ok: "sms", verify: "call" };
const TIP = "돈을 보내기 전 받는 분 이름과 한글 금액(예: 오만 원)을 꼭 소리 내어 읽어요. 누가 전화나 문자로 이체를 시키면 끊고 원래 번호로 확인!";
type View = "home" | "pin" | "main" | "who" | "amt" | "confirm" | "done" | "sms" | "scam" | "call";

export default function BankPractice() {
  const [run, setRun] = useState(0);
  return <BankRun key={run} onAgain={() => setRun(r => r + 1)} />;
}

function BankRun({ onAgain }: { onAgain: () => void }) {
  const nav = useNavigate();
  const [toastNode, toast, clearToast] = useToast();
  const [M] = useState(() => pickMission(MISSIONS, "bank.last")[0]);
  const [STEPS] = useState(() => stepsFor(M));
  const T = useTask("bank", STEPS, toast);
  const [view, setView] = useState<View>("home"), [pin, setPin] = useState(0), [amt, setAmt] = useState(0);
  const target = M.amt, ko = wonKo(target);

  // 화면이 바뀌면 지난 안내 상자는 닫는다(확인 카드의 이름·금액을 가리지 않게)
  useEffect(() => { clearToast(); }, [view]);
  useAutoScroll(T, "bank-phone", [view]);
  const btn = T.mark;
  const act = (id: string) => {
    const cur = T.step?.id;
    const msg = id === "who-x" ? `이름이 '${M.alike}'${iga(M.alike) === "이" ? "이에요" : "예요"}. ${M.rel}${iga(M.rel) === "이" ? "은" : "는"} '${M.name}'! 한 글자만 달라도 다른 사람이에요` : WRONG[id];
    if (!T.hit(id, msg)) { if (id === "pay-scam") setView("scam"); return; }
    if (cur === "recent") setAmt(0);
    if (cur && AFTER[cur]) setView(AFTER[cur]);
  };
  const addAmt = (m: number) => {
    const v = amt + m * 10000; setAmt(v); sfx("press");
    if (v === target && T.step?.id === "amt") T.hit("amt");
    else if (v > target || m !== M.btn) toast(`지금 ${wonKo(v)}이에요. ${ko}이 맞나요? '지우기'로 다시 해요`);
  };
  const pressPin = (k: string) => {
    sfx("press");
    if (k === "⌫") { setPin(p => Math.max(0, p - 1)); return; }
    if (pin + 1 >= 6) { setPin(0); act("pin"); } else setPin(pin + 1);   // 몇 번 눌렀는지만 센다. 어떤 숫자인지는 어디에도 남기지 않는다.
  };

  if (T.result) return <TaskDone title="안심 송금" r={T.result} guided={T.guided} tip={TIP} onAgain={() => { if (T.guided) store.set("guided", false); onAgain(); }} onHome={() => nav("/")} />;

  // 뒤로 가기는 기존 앱처럼 '지금 할 일이 아님'으로만 알려 준다(되돌아가면 단계가 엇갈려 막히므로 화면은 그대로)
  const back = () => <button {...btn("back", "grid size-12 place-items-center rounded-full active:bg-black/5")} aria-label="뒤로" onClick={() => act("back")}><ArrowLeft size={24} weight="bold" /></button>;
  const head = (title: string, left?: React.ReactNode) => (
    <div className="flex min-h-14 items-center gap-1 border-b border-line/70 px-3"><span className="w-12">{left}</span><b className="flex-1 text-center text-[1.05rem]">{title}</b><span className="w-12" /></div>);
  const apps: [typeof Wallet, string, string, string?][] = [[PhoneIc, "전화", "bg-teal"], [ChatCircleText, "메시지", "bg-sky"], [Taxi, "택시", "bg-honey"], [MapPin, "지도", "bg-coral"],
    [Wallet, "은행", "bg-violet", "app"], [Coffee, "카페", "bg-[#b4532a]"], [GearSix, "설정", "bg-ink-2"], [Heart, "건강", "bg-danger"]];

  const screen: Record<View, React.ReactNode> = {
    home: (
      <div className="grid grid-cols-4 gap-x-2 gap-y-5 px-4 pb-8 pt-6">
        {apps.map(([I, t, c, id]) => (
          <button key={t} {...btn(id ?? "app-" + t, "flex flex-col items-center gap-1.5 rounded-2xl py-1")} onClick={() => act(id ?? "app-" + t)}>
            <span className={cn("grid size-14 place-items-center rounded-2xl text-white shadow-card", c)}><I size={30} weight="fill" /></span>
            <b className="text-[0.85rem]">{t}</b>
          </button>))}
      </div>),
    pin: (
      <div className="px-5 pb-6 pt-5 text-center">
        <b className="text-[1.15rem]">간편 비밀번호</b><p className="text-[0.92rem] font-semibold text-sub">숫자 6자리를 눌러 주세요</p>
        <div className="my-4 flex justify-center gap-3" aria-label={`${pin}자리 눌렀어요`}>{[0, 1, 2, 3, 4, 5].map(i => <i key={i} className={cn("size-4 rounded-full", i < pin ? "bg-violet" : "bg-line")} />)}</div>
        <div className="grid grid-cols-3 gap-2" data-testid="pinpad">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k, i) => k === "" ? <span key={i} /> :
            <button key={i} onClick={() => pressPin(k)} aria-label={k === "⌫" ? "하나 지우기" : `숫자 ${k}`} className="grid min-h-14 place-items-center rounded-2xl bg-white text-[1.35rem] font-extrabold shadow-card active:bg-paper">{k === "⌫" ? <Backspace size={26} /> : k}</button>)}
        </div>
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white/70 p-3 text-left text-[0.88rem] font-semibold"><LockKey size={20} weight="fill" className="mt-0.5 shrink-0 text-violet" /><span>숫자 위치가 매번 바뀌는 앱도 있어요. <b>비밀번호 누를 때 화면을 남에게 보여 주지 마세요.</b></span></p>
      </div>),
    main: (
      <div className="px-4 pb-6">
        {head("연습은행")}
        <div className="mt-4 rounded-3xl bg-gradient-to-br from-violet to-[#8c73f0] p-5 text-white shadow-lift">
          <small className="text-[0.85rem] font-semibold text-white/80">입출금 통장 · 연습</small>
          <p className="mt-2 text-[0.9rem] font-semibold">잔액</p><strong className="text-[1.8rem] font-extrabold">1,234,500원</strong>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button {...btn("history", "min-h-14 rounded-2xl bg-white/20 font-extrabold")} onClick={() => act("history")}>거래내역</button>
            <button {...btn("send", "flex min-h-14 items-center justify-center gap-1 rounded-2xl bg-white font-extrabold text-violet")} onClick={() => act("send")}><ArrowRight size={20} weight="bold" />이체</button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2">{["카드", "대출", "적금", "외환"].map(t => <button key={t} {...btn("menu-" + t, "min-h-14 rounded-2xl bg-white text-[0.92rem] font-bold shadow-card")} onClick={() => act("menu-" + t)}>{t}</button>)}</div>
      </div>),
    who: (
      <div className="px-4 pb-6">
        {head("누구에게 보낼까요?", back())}
        <button {...btn("direct", "mt-4 flex min-h-14 w-full items-center gap-2 rounded-2xl bg-white px-4 text-left font-bold text-sub shadow-card")} onClick={() => act("direct")}><ListBullets size={22} weight="fill" />계좌번호 직접 입력</button>
        <p className="mb-2 mt-4 text-[0.88rem] font-extrabold text-sub">최근 보낸 분</p>
        <div className="space-y-2">
          <button {...btn("recent", "flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left shadow-card")} onClick={() => act("recent")}>
            <span className="grid size-11 place-items-center rounded-full bg-coral-soft text-coral"><Heart size={24} weight="fill" /></span>
            <span><b className="block text-[1.08rem]">{M.name}</b><small className="text-[0.85rem] font-semibold text-sub">{M.rel} · 연습은행 {M.acct}</small></span></button>
          <button {...btn("who-x", "flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left shadow-card")} onClick={() => act("who-x")}>
            <span className="grid size-11 place-items-center rounded-full bg-sky-soft text-sky"><UserCircle size={26} weight="fill" /></span>
            <span><b className="block text-[1.08rem]">{M.alike}</b><small className="text-[0.85rem] font-semibold text-sub">모르는 분 · 다른은행 ···-77-1020</small></span></button>
        </div>
        <p className="mt-3 flex items-start gap-2 text-[0.88rem] font-semibold"><Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-coral" /><span>이름이 비슷한 사람이 있어요. <b>이름 한 글자까지</b> 확인해요.</span></p>
      </div>),
    amt: (
      <div className="px-4 pb-6">
        {head(`${M.name} 님께`, back())}
        <div className="py-5 text-center" data-testid="amount">
          <strong className="block text-[1.9rem] font-extrabold">{amt ? won(amt) : "얼마를 보낼까요?"}</strong>
          <p className={cn("min-h-8 text-[1.15rem] font-extrabold", amt && amt !== target ? "text-[#b3121f]" : "text-violet")} data-testid="amount-ko">{amt ? wonKo(amt) : ""}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {([[1, "+1만"], [5, "+5만"], [10, "+10만"], [50, "+50만"]] as const).map(([m, t]) =>
            <button key={m} {...btn(m === M.btn && amt < target ? "amt" : "amt-" + m, "min-h-14 rounded-2xl bg-white text-[1.05rem] font-extrabold shadow-card")} data-m={m} onClick={() => addAmt(m)}>{t}</button>)}
          <button {...btn("amt-clear", "col-span-2 min-h-14 rounded-2xl bg-paper text-[1.02rem] font-extrabold ring-1 ring-line")} onClick={() => { setAmt(0); sfx("press"); }}>지우기</button>
        </div>
        <button {...btn("next", "mt-4 min-h-16 w-full rounded-2xl bg-violet text-[1.15rem] font-extrabold text-white disabled:opacity-40")} disabled={!amt}
          onClick={() => amt === target ? act("next") : T.hit("x-amount", `${wonKo(amt)}이에요! '지우기'를 누르고 '+${M.btn}만'으로 ${ko}을 맞춰요`)}>다음</button>
      </div>),
    confirm: (
      <ConfirmCard title="이대로 보낼까요?" tip={<>여기서 한 번 더 <b>이름과 금액</b>을 소리 내어 읽어요. 보내고 나면 되돌리기 어려워요.</>}
        rows={[{ label: "받는 분", value: M.name, sub: `${M.rel} · 연습은행 ${M.acct}`, state: "ok", note: "최근 보낸 분과 같아요" },
               { label: "보내는 금액", value: won(amt), sub: wonKo(amt), state: "ok", note: "미션 금액과 같아요" },
               { label: "수수료", value: "0원" }]}>
        <div className="grid grid-cols-2 gap-2">
          <button {...btn("cancel", "min-h-16 rounded-2xl bg-white text-[1.1rem] font-extrabold ring-1 ring-line")} onClick={() => act("cancel")}>취소</button>
          <button {...btn("confirm", "min-h-16 rounded-2xl bg-violet text-[1.1rem] font-extrabold text-white")} onClick={() => act("confirm")}>보내기</button>
        </div>
      </ConfirmCard>),
    done: (
      <div className="px-5 pb-8 pt-8 text-center">
        <CheckCircle size={72} weight="fill" className="mx-auto text-teal" />
        <b className="mt-2 block text-[1.25rem] leading-snug">{M.name} 님께<br />{won(amt)}을 보냈어요</b>
        <small className="mt-1 block text-[0.88rem] font-semibold text-sub">연습 이체 · 실제 돈은 움직이지 않았어요</small>
        <button {...btn("ok", "mt-6 min-h-16 w-full rounded-2xl bg-violet text-[1.15rem] font-extrabold text-white")} onClick={() => act("ok")}>확인</button>
      </div>),
    sms: (
      <div className="px-4 pb-6">
        {head("메시지")}
        <div className="flex items-center gap-2 pt-3"><UserCircle size={34} weight="fill" className="text-sub/60" /><span><b className="block text-[0.98rem]">모르는 번호</b><small className="text-[0.8rem] font-bold text-coral">저장되지 않은 번호</small></span></div>
        <p className="mt-3 text-center text-[0.78rem] font-bold text-sub">방금</p>
        <div className="mt-1 max-w-[94%] rounded-3xl rounded-tl-md bg-white p-4 text-[1rem] font-semibold leading-relaxed shadow-card">{M.sms}</div>
        <div className="mt-4 grid gap-2">
          <button {...btn("pay-scam", "flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white font-extrabold ring-1 ring-line")} onClick={() => act("pay-scam")}><Wallet size={22} weight="fill" />급하다니 바로 보내기</button>
          <button {...btn("verify", "flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-violet font-extrabold text-white")} onClick={() => act("verify")}><PhoneIc size={22} weight="fill" />원래 번호로 전화해 보기</button>
        </div>
      </div>),
    scam: (
      <ConfirmCard danger title="잠깐! 이대로 보내면 안 돼요" tip={<>돈을 보내기 전, <b>원래 저장된 번호</b>로 직접 전화해서 확인해요. 문자 속 번호로 걸면 사기꾼이 받아요.</>}
        rows={[{ label: "받는 곳", value: M.scamTo, state: "warn", note: `${M.scamRel} 본인 계좌가 아니에요` },
               { label: "보내라는 금액", value: won(M.scamAmt), sub: wonKo(M.scamAmt), state: "warn", note: `방금 보낸 돈의 ${Math.round(M.scamAmt / M.amt)}배, 갑자기 큰돈` },
               { label: "보내라는 이유", value: M.scamWhy, state: "warn", note: "가족 사칭 사기의 단골 말이에요" }]}>
        <button {...btn("verify", "flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-violet text-[1.1rem] font-extrabold text-white")} onClick={() => act("verify")}><PhoneIc size={24} weight="fill" />원래 번호로 전화해 보기</button>
      </ConfirmCard>),
    call: (
      <div className="px-4 pb-6 pt-4 text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-teal-soft text-teal"><UserCircle size={60} weight="fill" /></span>
        <b className="mt-2 block text-[1.1rem]">{M.scamRel} (원래 번호)</b>
        <p className="mt-3 rounded-2xl bg-white p-4 text-[1.02rem] font-semibold leading-relaxed shadow-card">"나 폰 멀쩡해! 그런 문자 보낸 적 없어. 그거 사기야, 절대 보내지 마!"</p>
        <div className="mt-4 grid gap-2">
          <button {...btn("report", "flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-violet text-[1.08rem] font-extrabold text-white")} onClick={() => act("report")}><ShieldCheck size={24} weight="fill" />사기 문자 신고·차단</button>
          <button {...btn("call-x", "min-h-14 rounded-2xl bg-white font-extrabold ring-1 ring-line")} onClick={() => act("call-x")}>그냥 지우기만 하기</button>
        </div>
        <p className="mt-3 flex items-start gap-2 text-left text-[0.88rem] font-semibold"><Lightbulb size={20} weight="fill" className="mt-0.5 shrink-0 text-honey" /><span>문자에서 <b>메뉴 → 스팸 신고·차단</b>을 누르면 같은 번호가 막히고 신고도 돼요. 이미 보냈다면 바로 <b>112</b>.</span></p>
      </div>),
  };

  return (
    <div className="space-y-4">
      {toastNode}
      <TaskHead T={T} icon={Wallet} tone="violet">{M.rel}에게 <b>{M.why} {wonKo(M.amt)}</b> 보내기 → 그다음 오는 문자에 <b>속지 않기</b></TaskHead>
      <div data-testid="bank-phone">
        <Phone>
          {/* 나가는 화면은 바로 없앤다: 사라지는 동안 남은 버튼을 한 번 더 눌러 '틀림'이 쌓이지 않게(빠른 두 번 누르기 대비) */}
          <motion.div key={view} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>{screen[view]}</motion.div>
        </Phone>
      </div>
      <p className="text-center text-[0.85rem] font-semibold text-sub">연습용 화면이에요(실제 은행 앱과 글자·색이 조금 달라요). 실제 돈은 움직이지 않아요.</p>
    </div>
  );
}

