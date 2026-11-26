import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Hospital, FirstAidKit, CreditCard, ListBullets, Ticket, QrCode, IdentificationCard, UserCircle, Clock, CheckCircle, Lightbulb } from "@phosphor-icons/react";
import { cardInsert } from "@art";
import { ConfirmCard } from "@/components/ConfirmCard";
import { useToast } from "@/components/Toast";
import { TaskHead, TaskDone } from "@/components/TaskKit";
import { KioskFrame, Art } from "@/components/Kiosk";
import { useTask, useAutoScroll, type Step } from "@/lib/task";
import { pickMission } from "@/lib/mission";
import { won, wonKo } from "@/lib/won";
import { store } from "@/lib/store";
import { cn } from "@/lib/utils";

// 병원 키오스크(AC-HK·AC-KC) — 기존 앱(static/app.js hospital)과 같은 11단계·같은 이유 안내. 수납 화면은 확인 카드로 보인다.
// 연습용 화면: 실제 병원 이름·로고 없음, 실제 결제·접수는 일어나지 않는다.
// v28: 할 때마다 진료과·시간·진료실·진료비가 바뀐다(0번 = 예전과 같은 정형외과)
const VISITS = [
  { dept: "정형외과", time: "10:30", timeKo: "10시 30분", why: "무릎", doc: "이○○", floor: "2층 3번 진료실", wait: "대기 3명 · 약 15분", bill: [["진찰료 등", 5200], ["검사료(엑스레이)", 4300]] as [string, number][] },
  { dept: "내과", time: "14:00", timeKo: "오후 2시", why: "혈압약 처방", doc: "박○○", floor: "1층 5번 진료실", wait: "대기 5명 · 약 25분", bill: [["진찰료 등", 4900], ["검사료(피검사)", 6100]] as [string, number][] },
  { dept: "안과", time: "11:20", timeKo: "11시 20분", why: "눈 검진", doc: "최○○", floor: "3층 2번 진료실", wait: "대기 2명 · 약 10분", bill: [["진찰료 등", 5200], ["검사료(안압)", 3500]] as [string, number][] },
];
type Visit = (typeof VISITS)[number];
const stepsFor = (v: Visit): Step[] => [
  { id: "reg", say: "병원 무인 접수기예요. 첫 화면에서 '진료 접수'를 누르세요." },
  { id: "card", say: "환자 확인 방법을 골라요. '진료카드·병원 앱 바코드'를 누르세요. 처음 온 병원이면 원무과 창구로 가요." },
  { id: "scan", say: "진료카드를 아래 빨간 불빛에 대 주세요. 카드 그림을 누르면 돼요." },
  { id: "me", say: "이름이 '김영희'가 맞나요? 맞으면 '네, 맞아요'를 누르세요." },
  { id: "resv", say: `오늘 예약이 보여요. '${v.dept} ${v.timeKo}' 예약으로 '접수하기'를 누르세요.` },
  { id: "ticket", say: "접수됐어요! '접수증 출력'을 눌러 종이를 받으세요. 진료실 앞에서 이름이 불릴 때까지 기다려요." },
  { id: "pay", say: "진료가 끝났어요. 다시 첫 화면이에요. 이번엔 '수납(진료비 내기)'을 누르세요." },
  { id: "paycard", say: "진료비 확인 카드예요. 이름과 금액, 내역을 읽고 맞으면 '카드로 결제'를 누르세요." },
  { id: "insert", say: "카드를 투입구에 꽂아 주세요. 카드 그림을 누르면 돼요. 결제가 끝날 때까지 빼지 마세요." },
  { id: "rx", say: "결제됐어요. 약국에 낼 '처방전 출력'을 누르세요." },
  { id: "receipt", say: "마지막으로 '영수증·세부내역서 출력'을 누르세요. 실손보험 청구에 필요해요." },
];
const WHY: Record<string, string> = {
  "who-new": "이 병원은 다니던 곳이라 진료카드로 하면 돼요. 처음 온 병원이면 이 버튼이 맞아요",
  pay: "진료 전이에요. 먼저 '진료 접수'부터!", reg: "접수는 이미 했어요. 진료 후엔 '수납'이에요",
  "rx-skip": "처방전이 없으면 약국에서 약을 못 받아요", "rcpt-skip": "실손보험 청구에 영수증·세부내역서가 필요해요. 받아 두면 좋아요",
  "me-x": "이름·생년이 맞으면 '네'를 눌러요", "pay-cash": "현금은 창구에서 내요. 연습에선 카드로 해 봐요",
};
type View = "main" | "who" | "scan" | "me" | "resv" | "ticket" | "main2" | "bill" | "insert" | "paid" | "rcpt";
const AFTER: Record<string, View> = { reg: "who", card: "scan", scan: "me", me: "resv", resv: "ticket", ticket: "main2", pay: "bill", paycard: "insert", insert: "paid", rx: "rcpt" };
const TIP = <>순서는 <b>접수 → 진료 → 수납 → 처방전·영수증</b>. 영수증과 진료비 세부내역서는 실손보험 청구에 쓰니 챙겨요.</>;

export default function HospitalKiosk() {
  const [run, setRun] = useState(0);
  return <HospitalRun key={run} onAgain={() => setRun(r => r + 1)} />;
}

function HospitalRun({ onAgain }: { onAgain: () => void }) {
  const nav = useNavigate();
  const [toastNode, toast, clearToast] = useToast();
  const [V] = useState(() => pickMission(VISITS, "hospital.last")[0]);
  const [STEPS] = useState(() => stepsFor(V));
  const T = useTask("hospital", STEPS, toast);
  const BILL = V.bill, SUM = BILL.reduce((a, [, n]) => a + n, 0);
  const [view, setView] = useState<View>("main");
  useEffect(() => { clearToast(); }, [view]);
  useAutoScroll(T, "hospital-kiosk", [view]);

  const btn = T.mark;
  const act = (id: string) => { const cur = T.step?.id; if (!T.hit(id, WHY[id])) return; if (cur && AFTER[cur]) setView(AFTER[cur]); };
  if (T.result) return <TaskDone title="병원 접수·수납" r={T.result} guided={T.guided} tip={TIP} from="from-sky-soft"
    onAgain={() => { if (T.guided) store.set("guided", false); onAgain(); }} onHome={() => nav("/")} />;

  const title = (t: string) => <p className="px-4 pb-3 pt-5 text-center text-[1.25rem] font-extrabold">{t}</p>;
  const pri = (id: string, t: React.ReactNode) => <button {...btn(id, "flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-sky text-[1.08rem] font-extrabold text-white")} onClick={() => act(id)}>{t}</button>;
  const sec = (id: string, t: string) => <button {...btn(id, "min-h-14 w-full rounded-2xl bg-white text-[1rem] font-extrabold ring-1 ring-line")} onClick={() => act(id)}>{t}</button>;
  const row = (id: string, I: typeof QrCode, t: string, s: string, extra?: React.ReactNode) => (
    <button {...btn(id, "flex min-h-[76px] w-full items-center gap-3 rounded-2xl bg-white px-4 py-2 text-left shadow-card ring-1 ring-line/70")} onClick={() => act(id)}>
      <I size={30} weight="fill" className="shrink-0 text-sky" /><span className="min-w-0 flex-1"><b className="block text-[1.05rem] leading-snug">{t}</b><small className="text-[0.85rem] font-semibold text-sub">{s}</small></span>{extra}</button>);
  const doneBox = (t: string, p: React.ReactNode, buttons: React.ReactNode) => (
    <div className="px-4 pb-6 pt-6 text-center"><CheckCircle size={64} weight="fill" className="mx-auto text-teal" /><b className="mt-1 block text-[1.3rem]">{t}</b>
      <p className="mt-1 text-[0.98rem] font-semibold leading-relaxed text-ink-2">{p}</p><div className="mt-5 space-y-2">{buttons}</div></div>);
  const main = (paid: boolean) => (
    <div className="pb-5">{title("원하시는 업무를 눌러 주세요")}
      <div className="grid grid-cols-2 gap-2 px-3">
        {([["reg", FirstAidKit, "진료 접수", "예약·당일 접수", "bg-teal-soft text-teal"], ["pay", CreditCard, "수납", "진료비 내기", "bg-coral-soft text-coral"],
           ["doc", ListBullets, "증명서 발급", "진단서·확인서", "bg-violet-soft text-violet"], ["rx-only", Ticket, "처방전 재출력", "잃어버렸을 때", "bg-honey-soft text-[#8a5a00]"]] as const).map(([id, I, t, s, c]) => (
          <button key={id} {...btn(id, "flex min-h-[132px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-white px-2 text-center shadow-card ring-1 ring-line/70")} onClick={() => act(id)}>
            <span className={cn("grid size-14 place-items-center rounded-2xl", c)}><I size={30} weight="fill" /></span><b className="text-[1.05rem]">{t}</b><small className="text-[0.82rem] font-semibold text-sub">{s}</small></button>))}
      </div>
      <p className="mx-3 mt-3 flex items-start gap-2 text-[0.9rem] font-semibold"><Lightbulb size={20} weight="fill" className="mt-0.5 shrink-0 text-honey" />
        <span>{paid ? <>진료가 끝나면 <b>수납</b>부터 해요.</> : <>모르겠으면 기계 옆 <b>안내 직원</b>을 불러도 괜찮아요.</>}</span></p>
    </div>);

  const screen: Record<View, React.ReactNode> = {
    main: main(false), main2: main(true),
    who: (<div className="pb-5">{title("환자 확인 방법을 골라 주세요")}<div className="space-y-2 px-3">
      {row("card", QrCode, "진료카드·병원 앱 바코드", "다니던 병원이면 이걸로")}{row("who-rrn", IdentificationCard, "생년월일·주민번호 입력", "번호를 직접 눌러요")}{row("who-new", UserCircle, "처음 왔어요", "원무과 창구로 안내")}</div></div>),
    scan: (<div className="pb-6">{title("진료카드를 아래 빨간 불빛에 대 주세요")}
      <button {...btn("scan", "relative mx-auto block h-[260px] w-[230px] overflow-hidden rounded-3xl bg-[#1f2547]")} aria-label="진료카드 대기" onClick={() => act("scan")}>
        <motion.span animate={{ y: [0, 150, 0] }} transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }} className="absolute inset-x-6 top-12 h-1 rounded-full bg-[#ff4d4d] shadow-[0_0_14px_#ff4d4d]" />
        <span className="absolute inset-x-8 bottom-8 flex flex-col items-center gap-1 rounded-2xl bg-white p-3"><QrCode size={46} weight="fill" className="text-ink" /><b className="text-[0.92rem]">시민병원 진료카드</b></span>
      </button></div>),
    me: (<div className="px-4 pb-6">{title("이 분이 맞나요?")}
      <div className="rounded-2xl bg-white p-5 text-center shadow-card ring-1 ring-line"><b className="text-[1.6rem]">김영희</b> 님<small className="mt-1 block text-[0.92rem] font-semibold text-sub">1950년생 · 진료카드 0012-34</small></div>
      <div className="mt-4 grid grid-cols-2 gap-2">{sec("me-x", "아니에요")}{pri("me", "네, 맞아요")}</div></div>),
    resv: (<div className="pb-5">{title("오늘 예약")}<div className="px-3">
      {row("resv", Clock, `${V.dept} · ${V.time}`, `${V.why} · ${V.doc} 선생님 · ${V.floor.split(" ")[0]}`, <span className="shrink-0 rounded-xl bg-sky px-3 py-2 text-[0.92rem] font-extrabold text-white">접수하기</span>)}</div>
      <p className="px-4 pt-3 text-[0.85rem] font-semibold text-sub">예약이 없으면 '당일 접수'로 진료과를 골라요.</p></div>),
    ticket: doneBox("접수됐어요", <>{V.dept} <b>{V.floor}</b> 앞에서 기다려 주세요<br />{V.wait}</>, pri("ticket", <><Ticket size={24} weight="fill" />접수증 출력</>)),
    bill: (
      <ConfirmCard title="김영희 님 오늘 진료비" tip={<>카드를 넣기 전 <b>이름과 금액</b>을 확인해요. 모르는 항목이 있으면 원무과 창구에 물어봐요.</>}
        rows={[{ label: "환자", value: "김영희", sub: "1950년생 · 진료카드 0012-34", state: "ok", note: "진료카드로 확인한 분이에요" },
               { label: "진료", value: `${V.dept} · ${V.time}`, sub: V.floor, state: "ok", note: "오늘 받은 진료예요" },
               { label: "내실 돈", value: won(SUM), sub: `${wonKo(SUM)} (${BILL.map(([t, n]) => `${t} ${won(n)}`).join(" + ")})`, state: "ok", note: "내역을 더하면 같아요" }]}>
        <div className="grid grid-cols-2 gap-2">{sec("pay-cash", "현금은 창구에서")}{pri("paycard", "카드로 결제")}</div>
      </ConfirmCard>),
    insert: (<div className="px-4 pb-6 text-center">{title("카드를 투입구에 꽂아 주세요")}
      <button {...btn("insert", "mx-auto block w-[240px] rounded-3xl py-2")} aria-label="카드 꽂기" onClick={() => act("insert")}><Art svg={cardInsert()} className="h-[170px]" /></button>
      <p className="mt-2 text-[1rem] font-semibold">결제 금액 <b className="text-[1.6rem] font-extrabold text-sky">{won(SUM)}</b></p></div>),
    paid: doneBox(`결제됐어요 · ${won(SUM)}`, "카드를 빼 주세요", <>{pri("rx", <><Ticket size={24} weight="fill" />처방전 출력</>)}{sec("rx-skip", "필요 없어요")}</>),
    rcpt: doneBox("처방전이 나왔어요", <>처방전은 <b>적힌 사용 기간 안에</b> 약국에 내요</>, <>{pri("receipt", <><ListBullets size={24} weight="fill" />영수증·세부내역서 출력</>)}{sec("rcpt-skip", "안 받을래요")}</>),
  };

  return (
    <div className="space-y-4">
      {toastNode}
      <TaskHead T={T} icon={Hospital} tone="sky">무인 접수기로 <b>{V.dept} 예약 접수</b> → 진료 후 <b>수납</b> → <b>처방전·영수증</b> 받기</TaskHead>
      <KioskFrame brand="시민병원" sub="무인 접수·수납 · 연습용" testId="hospital-kiosk">
        <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>{screen[view]}</motion.div>
      </KioskFrame>
      <p className="text-center text-[0.85rem] font-semibold text-sub">연습용 화면이에요(병원마다 버튼 위치·이름이 조금씩 달라요). 실제 결제·접수는 일어나지 않아요.</p>
    </div>
  );
}
