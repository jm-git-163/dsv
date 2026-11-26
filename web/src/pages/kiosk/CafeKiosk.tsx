import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import { Coffee, HandPointing, ForkKnife, Bag, Fire, Snowflake, Minus, Plus, CreditCard, DeviceMobile, Ticket, Money, WifiHigh, Barcode, BellRinging } from "@phosphor-icons/react";
import { FOOD, cardInsert } from "@art";
import { ConfirmCard } from "@/components/ConfirmCard";
import { useToast } from "@/components/Toast";
import { TaskHead, TaskDone } from "@/components/TaskKit";
import { KioskFrame, Art, Person, OrderBar } from "@/components/Kiosk";
import { useTask, useAutoScroll, type Step } from "@/lib/task";
import { pickMission, eul } from "@/lib/mission";
import { won, wonKo } from "@/lib/won";
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

// 카페 키오스크(AC-KC·AC-K1·AC-K2) — 기존 앱(static/app.js kiosk)과 같은 순서·같은 보상에, 결제 방법 고르기 전 '주문 내역 확인 카드'를 더했다.
// 연습용 화면: 실제 상호·로고 없음, 실제 결제는 일어나지 않는다.
const MENU: Record<string, [string, string, number, string?][]> = {
  coffee: [["americano", "아메리카노", 3000, "BEST"], ["latte", "카페라떼", 3800], ["mocha", "카페모카", 4200], ["decaf", "디카페인 아메리카노", 3500]],
  drink: [["citron", "유자차", 4000], ["juice", "딸기주스", 4500, "NEW"], ["ginger", "생강차", 4000], ["ade", "레몬에이드", 4300]],
  dessert: [["cake", "치즈케이크", 5000], ["bread", "소금빵", 3200, "BEST"], ["waffle", "와플", 4000], ["cookie", "쿠키", 2500]],
};
const TABS: [string, string][] = [["coffee", "커피"], ["drink", "음료·차"], ["dessert", "디저트"]];
// v28: 할 때마다 미션이 바뀐다(메뉴·온도·수량·매장/포장). 0번은 예전과 같은 미션(자동 점검은 localStorage 'mission'=0 으로 고정)
// v29 심부름 1단계(sdd/01_planning/01_feature/errand_game_design.md): 결제 5종 · 돌발 5종 · 심부름 카드. 0~5번은 예전과 같음(IC 카드·돌발 없음)
type Pay = "ic" | "tap" | "phone" | "coupon" | "cash";
type Twist = "soldout" | "upsell" | "wrongitem" | "points" | "error";
type Mission = { cat: string; item: string; temp: "HOT" | "ICE" | null; qty: 1 | 2; where: "dinein" | "takeout"; pay?: Pay; twist?: Twist; sold?: string; who?: string };
const MISSIONS: Mission[] = [
  { cat: "coffee", item: "americano", temp: "HOT", qty: 1, where: "dinein" },
  { cat: "coffee", item: "latte", temp: "ICE", qty: 2, where: "takeout" },
  { cat: "drink", item: "citron", temp: "HOT", qty: 1, where: "takeout" },
  { cat: "dessert", item: "bread", temp: null, qty: 2, where: "dinein" },
  { cat: "drink", item: "ade", temp: "ICE", qty: 1, where: "dinein" },
  { cat: "coffee", item: "decaf", temp: "HOT", qty: 2, where: "dinein" },
  // 6~13: 심부름(결제 방법·돌발 상황이 바뀜)
  { cat: "coffee", item: "latte", temp: "ICE", qty: 1, where: "takeout", pay: "tap", twist: "upsell", who: "딸" },
  { cat: "drink", item: "ginger", temp: "HOT", qty: 1, where: "dinein", pay: "phone", twist: "soldout", sold: "citron", who: "나" },
  { cat: "dessert", item: "bread", temp: null, qty: 1, where: "dinein", pay: "coupon", twist: "points", who: "나" },
  { cat: "coffee", item: "americano", temp: "ICE", qty: 2, where: "takeout", pay: "cash", who: "경로당 친구" },
  { cat: "drink", item: "ade", temp: "ICE", qty: 1, where: "takeout", pay: "ic", twist: "wrongitem", who: "손주" },
  { cat: "coffee", item: "decaf", temp: "HOT", qty: 1, where: "dinein", pay: "tap", twist: "error", who: "나" },
  { cat: "drink", item: "juice", temp: "ICE", qty: 1, where: "dinein", pay: "phone", twist: "upsell", who: "손녀" },
  { cat: "coffee", item: "mocha", temp: "HOT", qty: 1, where: "takeout", pay: "coupon", twist: "wrongitem", who: "아들" },
];
const PAY_KO: Record<Pay, string> = { ic: "카드를 꽂아서", tap: "카드를 단말기에 대서", phone: "휴대폰 바코드로", coupon: "받은 교환권(기프티콘)으로", cash: "현금으로" };
const PAY_METHOD: Record<Pay, string> = { ic: "card", tap: "card", phone: "easypay", coupon: "coupon", cash: "cash" };
const PAY_ACT: Record<Pay, string> = { ic: "insert", tap: "tap", phone: "show-barcode", coupon: "scan-coupon", cash: "call-staff" };   // call-staff = 화면 밖 '카운터에 가서 물어보기'
const payOf = (m: Mission): Pay => m.pay ?? "ic";
const nameOf = (id: string) => Object.values(MENU).flat().find(x => x[0] === id)?.[1] ?? id;
// 심부름 카드: 사람 말투로 미션 한 줄(누구에게·무엇을·어디서·어떻게 결제)
function cardOf(m: Mission): string {
  const [, name] = item(m), u = unit(m), t = m.temp === "HOT" ? "따뜻한 " : m.temp === "ICE" ? "차가운 " : "";
  const who = m.who && m.who !== "나" ? `${m.who} 줄 ` : "";
  const sold = m.twist === "soldout" && m.sold ? `${nameOf(m.sold)}, 없으면 ` : "";
  return `${who}${sold}${t}${name} ${m.qty}${u}, ${m.where === "dinein" ? "매장에서" : "포장해서"}, ${PAY_KO[payOf(m)]} 결제해요.`;
}
const TAB_NAME = Object.fromEntries(TABS);
const item = (m: Mission) => MENU[m.cat].find(x => x[0] === m.item)!;
const unit = (m: Mission) => (m.cat === "dessert" ? "개" : "잔");
const tempKo = (t: Mission["temp"]) => (t === "HOT" ? "HOT 따뜻하게" : t === "ICE" ? "ICE 차갑게" : "");
const whereKo = (m: Mission) => (m.where === "dinein" ? "매장에서 먹기" : "포장하기");
function stepsFor(m: Mission): Step[] {
  const [, name] = item(m), p = payOf(m);
  const pick = m.twist === "soldout" && m.sold
    ? `'${nameOf(m.sold)}'는 품절이에요. 심부름 카드대로 대신 '${name}'${eul(name)} 누르세요.`
    : m.cat === "coffee" ? `'${name}'${eul(name)} 누르세요.` : `위쪽 '${TAB_NAME[m.cat]}' 칸을 누른 뒤 '${name}'${eul(name)} 누르세요.`;
  const methodSay: Record<Pay, string> = { ic: "결제 방법으로 '카드'를 고르세요.", tap: "결제 방법으로 '카드'를 고르세요.", phone: "결제 방법으로 '간편결제'를 고르세요.",
    coupon: "결제 방법으로 '쿠폰·기프티콘'을 고르세요.", cash: "현금으로 내고 싶어요. '현금'을 눌러 보세요." };
  const actSay: Record<Pay, string> = { ic: "카드 그림을 눌러 카드를 투입구에 꽂으세요. '결제 완료'가 뜰 때까지 빼지 않아요.",
    tap: "'단말기에 대기'를 눌러 카드를 단말기 위에 대세요. '결제 완료'가 뜰 때까지 대고 있다가 떼요.",
    phone: "내 휴대폰에 뜬 바코드를 가게 스캐너에 보여 주세요. 비밀번호는 내 휴대폰에서만 눌러요.",
    coupon: "교환권 바코드를 가게 스캐너에 보여 주세요.",
    cash: "이 키오스크는 현금을 받지 않아요. 아래 '카운터에 가서 물어보기'를 누르세요. 현금은 카운터에서 내요." };
  return [
    { id: "start", say: "화면 아무 곳이나 눌러 주문을 시작하세요." },
    { id: m.where, say: `'${whereKo(m)}'를 누르세요.` },
    { id: m.item, say: pick },
    ...(m.temp ? [{ id: m.temp === "HOT" ? "hot" : "ice", say: m.temp === "HOT" ? "따뜻한 음료로 'HOT'을 고르세요." : "차가운 음료로 'ICE'를 고르세요." }] : []),
    ...(m.qty === 2 ? [{ id: "plus", say: `'+'를 한 번 눌러 2${unit(m)}${unit(m) === "잔" ? "으로" : "로"} 바꾸세요.` }] : []),
    { id: "addcart", say: "'담기'를 눌러 장바구니에 넣으세요." },
    ...(m.twist === "upsell" ? [{ id: "upsell-no", say: "'사이즈 업' 권유 창이 떴어요. 심부름에 없는 추가 주문은 '아니요'를 누르세요." }] : []),
    { id: "pay", say: "아래 '결제하기'를 누르세요." },
    ...(m.twist === "error" ? [{ id: "help-call", say: "처음 보는 오류 화면이에요. 혼자 고치려 하지 말고 아래 '카운터에 가서 물어보기'를 누르세요." }] : []),
    ...(m.twist === "wrongitem" ? [{ id: "remove-extra", say: "주문 내역에 쿠키가 잘못 담겼어요. 쿠키 옆 '빼기'를 누르세요." }] : []),
    { id: "check", say: "주문 내역을 확인하는 화면이에요. 메뉴, 온도, 수량, 드시는 곳, 금액이 심부름 카드와 같은지 읽고, 맞으면 '결제 방법 고르기'를 누르세요." },
    ...(m.twist === "points" ? [{ id: "points-skip", say: "포인트 적립을 묻네요. 휴대폰 번호를 넣지 않아도 돼요. '건너뛰기'를 누르세요." }] : []),
    { id: PAY_METHOD[p], say: methodSay[p] },
    { id: PAY_ACT[p], say: actSay[p] },
    // IC 카드는 결제가 끝나면 카드를 빼서 챙기기(실제 가게에서 가장 많이 두고 가는 것)
    ...(p === "ic" ? [{ id: "take-card", say: "결제가 끝났어요. 카드를 빼서 지갑에 챙기세요." }] : []),
  ];
}
type View = "splash" | "where" | "menu" | "option" | "check" | "method" | "insert" | "upsell" | "error" | "points" | "phone" | "coupon" | "cash" | "take";
const AFTER: Record<string, View> = { start: "where", dinein: "menu", takeout: "menu", hot: "option", ice: "option", plus: "option", addcart: "menu", "upsell-no": "menu",
  pay: "check", "help-call": "check", check: "method", "points-skip": "method", card: "insert", easypay: "phone", coupon: "coupon", cash: "cash" };
// 틀렸을 때 이유(벌점 없음, 바른 행동만)
const WHY: Record<string, string> = {
  "upsell-yes": "심부름 카드에 없는 추가 주문이에요. 모르는 추가 결제는 '아니요'를 눌러요.",
  "points-join": "휴대폰 번호 같은 개인정보는 꼭 필요할 때만 넣어요. 오늘은 '건너뛰기'.",
  "error-retry": "같은 오류가 또 날 수 있어요. 혼자 고치려 하지 말고 카운터에 가서 물어봐요.",
};
// 모든 심부름 결과에 붙는 경계 문장: 꿈결 스텝에서는 '결제'가 사기 신호로 나오므로 헷갈리지 않게
const BOUNDARY = "가게에서 내가 시작한 결제는 괜찮아요. 문자·전화로 남이 시킨 결제·바코드·앱 설치는 멈춰요.";
const BACK = "'이전'·'취소'는 앞 화면으로 돌아가는 버튼이에요. 지금은 미션을 이어서 해 봐요.";
const TIP = <>키오스크마다 버튼 위치는 달라도 순서는 비슷해요: <b>장소 → 메뉴 → 옵션 → 담기 → 결제</b>. 결제 전에 <b>주문 내역</b>을 한 번 읽어요.</>;
const IDLE_S = 20, CD_S = 10;

export default function CafeKiosk() {
  const [qs] = useSearchParams(), real = qs.get("real") === "1";
  const [run, setRun] = useState({ n: 0, notice: "" });
  return <CafeRun key={`${real}-${run.n}`} real={real} notice={run.notice} onRestart={notice => setRun(r => ({ n: r.n + 1, notice }))} />;
}

function CafeRun({ real, notice, onRestart }: { real: boolean; notice: string; onRestart: (notice: string) => void }) {
  const nav = useNavigate();
  const [toastNode, toast, clearToast] = useToast();
  const [M] = useState(() => pickMission(MISSIONS, "cafe.last")[0]);
  const [STEPS] = useState(() => stepsFor(M));
  const T = useTask("kiosk", STEPS, toast);
  const [view, setView] = useState<View>("splash"), [cat, setCat] = useState("coffee");
  const [temp, setTemp] = useState<"HOT" | "ICE" | null>(null), [qty, setQty] = useState(1);
  const [cart, setCart] = useState<{ name: string; temp: string; qty: number; price: number }[]>([]);
  const it = item(M), total = cart.reduce((a, x) => a + x.price * x.qty, 0), u = unit(M);

  // ---- 실전 모드: 뒤에 줄 선 사람(14초마다 1명, 최대 4명) · 20초 무응답 → '주문을 계속하시겠습니까?' 10초 → 처음으로
  const [queue, setQueue] = useState(1), [cd, setCd] = useState<number | null>(null);
  const started = useRef(false), idle = useRef<number | undefined>(undefined), cdT = useRef<number | undefined>(undefined), done = useRef(false);
  // 남은 초는 '창이 뜬 시각'에서 계산한다(화면 그리기가 늦어도 10초가 정확히 지나면 처음으로)
  const startCountdown = () => {
    const t0 = Date.now(); clearToast(); setCd(CD_S); sfx("notification"); say("주문을 계속하시겠습니까? 계속하려면 계속하기를 누르세요.");
    cdT.current = window.setInterval(() => {
      const left = CD_S - Math.floor((Date.now() - t0) / 1000);
      if (left <= 0) { window.clearInterval(cdT.current); onRestart("시간이 지나 처음 화면으로 돌아갔어요. 실제 키오스크도 그래요. 다시 해 봐요!"); } else setCd(left);
    }, 250);
  };
  const stopCountdown = () => { window.clearInterval(cdT.current); setCd(null); };
  useEffect(() => { clearToast(); }, [view]);   // 화면이 바뀌면 지난 안내는 닫는다 — 처음 안내(notice)보다 먼저 선언해야 그 안내를 지우지 않는다
  const armIdle = () => {
    window.clearTimeout(idle.current);
    if (!real || !started.current || done.current) return;
    idle.current = window.setTimeout(startCountdown, IDLE_S * 1000);
  };
  useEffect(() => {
    if (notice) toast(notice);
    if (!real) return;
    const q = window.setInterval(() => { if (started.current && !done.current) setQueue(n => Math.min(4, n + 1)); }, 14000);
    return () => { window.clearInterval(q); window.clearTimeout(idle.current); window.clearInterval(cdT.current); };
  }, []);
  useEffect(() => { if (T.result) { done.current = true; window.clearTimeout(idle.current); stopCountdown(); } }, [T.result]);
  // '주문을 계속하시겠습니까?' 창이 뜨면 화면 가운데로 — 위쪽(줄 선 사람)을 보고 있어도 창을 놓치지 않게
  useEffect(() => { if (cd !== null) requestAnimationFrame(() => document.querySelector("[role=alertdialog]")?.scrollIntoView({ block: "center" })); }, [cd === null]);

  useAutoScroll(T, "cafe-kiosk", [view, cat]);

  const btn = T.mark;
  const act = (id: string) => {
    started.current = true; armIdle();
    if (id.startsWith("tab-")) { setCat(id.slice(4)); sfx("press"); return; }
    if ((id === "minus" || id === "plus") && T.step?.id !== id) { toast(`이번 미션은 ${M.qty}${u}이에요. ${M.qty === qty ? "그대로 두면 돼요." : ""}`); return; }
    if (id === "back") { toast(BACK); return; }
    const cur = T.step?.id, p = payOf(M);
    // 틀렸을 때 이유: 결제 방법·카드 꽂기/대기·품절·권유·적립·오류
    let why: string | undefined = WHY[id];
    if (["card", "easypay", "coupon", "cash"].includes(id) && id !== PAY_METHOD[p]) why = `이번 심부름은 ${PAY_KO[p]} 결제해요. 심부름 카드를 다시 읽어 봐요.`;
    if ((id === "insert" || id === "tap") && id !== PAY_ACT[p]) why = p === "tap" ? "이번엔 꽂지 말고 단말기 위에 '대기'예요." : "이번엔 투입구에 '꽂기'예요.";
    if (M.sold && id === M.sold) why = `'${nameOf(M.sold)}'는 품절이라 고를 수 없어요. 심부름 카드에 적힌 대신 메뉴를 찾아요.`;
    if (!T.hit(id, why)) return;
    if (cur === "hot") setTemp("HOT");
    if (cur === "ice") setTemp("ICE");
    if (cur === "plus") setQty(2);
    if (cur === "addcart") {
      const main = { name: it[1], temp: tempKo(M.temp), qty: M.qty, price: it[2] };
      // 잘못 담음: 화면을 누르다 쿠키가 같이 담긴 상황(확인 카드에서 빼는 연습)
      setCart(M.twist === "wrongitem" ? [main, { name: "쿠키", temp: "", qty: 1, price: 2500 }] : [main]);
      toast("장바구니에 담았어요!");
    }
    if (cur === "remove-extra") { setCart(c => c.filter(x => x.name !== "쿠키")); toast("쿠키를 뺐어요. 이제 금액이 맞아요."); return; }
    if (cur === "upsell-no") toast("잘하셨어요! 모르는 추가 주문은 '아니요'로 넘어가요.");
    if (cur === "points-skip") toast("잘하셨어요! 적립은 안 해도 주문할 수 있어요.");
    if (cur === "help-call") toast("카운터 직원이 와서 고쳐 줬어요(연습). 모르면 언제든 물어봐도 돼요.");
    if (cur === "insert" && p === "ic") { setView("take"); return; }
    if (cur === M.item) setView("option");
    let next = cur ? AFTER[cur] : undefined;
    if (cur === "addcart" && M.twist === "upsell") next = "upsell";
    if (cur === "pay" && M.twist === "error") next = "error";
    if (cur === "check" && M.twist === "points") next = "points";
    if (next) { setView(next); if (cur === "dinein" || cur === "takeout") setCat("coffee"); }
  };
  // 키오스크 아래 '직원 호출': 언제 눌러도 칭찬(모르면 사람에게 묻는 것도 정답). 정답 단계면 그 단계로 처리
  const callStaff = () => { if (T.step?.id === "help-call" || T.step?.id === "call-staff") act(T.step.id); else { sfx("success"); toast("카운터에 물어봤어요(연습). 모르면 언제든 물어봐도 돼요. 이어서 해 봐요."); } };

  // 결과의 '오늘 배운 것': 이번 심부름의 결제 방법·돌발 상황 한 줄
  const LEARN: Record<string, string> = { ic: "카드는 '결제 완료' 뒤에 빼서 꼭 챙겨요.", tap: "카드 대기는 '결제 완료'가 뜰 때까지 대고 있다가 떼요.",
    phone: "간편결제 비밀번호는 내 휴대폰에서만, 결제 바코드는 남에게 보내지 않아요.",
    coupon: "교환권은 바코드를 가게 스캐너에 보여 주면 돼요. 남이 사 달라·찍어 보내 달라 하면 멈춰요.", cash: "현금이 안 되는 키오스크도 있어요. 카운터에 가서 말하면 돼요.",
    upsell: "심부름 카드에 없는 추가 주문은 '아니요'.", soldout: "품절이면 카드에 적힌 대신 메뉴로 바꿔요.", wrongitem: "확인 화면에서 잘못 담긴 건 '빼기'로 고쳐요.",
    points: "포인트 적립은 안 해도 돼요. 휴대폰 번호는 꼭 필요할 때만.", error: "모르는 오류는 혼자 고치지 말고 카운터에 물어봐요." };
  const learned = [M.twist && LEARN[M.twist], M.pay && LEARN[M.pay]].filter(Boolean) as string[];
  const tip = learned.length ? <><b>오늘 배운 것</b><br />{learned.map(t => <span key={t} className="block">· {t}</span>)}<span className="mt-2 block rounded-xl bg-white/70 p-2">🛡️ {BOUNDARY}</span></> : TIP;
  if (T.result) return <TaskDone title="키오스크 주문" r={T.result} guided={T.guided} tip={tip} from="from-coral-soft"
    onAgain={() => { if (T.guided) store.set("guided", false); onRestart(""); }} onHome={() => nav("/")} />;

  const back = (t = "이전") => <button {...btn("back", "min-h-14 rounded-2xl bg-paper px-4 text-[1rem] font-extrabold ring-1 ring-line")} onClick={() => act("back")}>{t}</button>;
  const go = (id: string, t: string) => <button {...btn(id, "min-h-14 rounded-2xl bg-coral px-4 text-[1.02rem] font-extrabold text-white")} onClick={() => act(id)}>{t}</button>;
  const cartLabel = cart.length ? cart.map(x => `${x.name}${x.temp ? `(${x.temp.split(" ")[0]})` : ""} ${x.qty}${x.name === "쿠키" ? "개" : u}`).join(", ") : "담은 메뉴 없음";
  const extra = cart.find(x => x.name === "쿠키");
  const big = (id: string, cls: string, children: React.ReactNode, label?: string) =>
    <button {...btn(id, cn("flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl text-[1.08rem] font-extrabold", cls))} aria-label={label} onClick={() => act(id)}>{children}</button>;
  const popup = (title: string, body: React.ReactNode, buttons: React.ReactNode) => (
    <div className="grid min-h-[430px] place-items-center bg-[#141628]/10 px-4 py-6">
      <div className="w-full max-w-[340px] rounded-3xl bg-white p-5 text-center shadow-lift ring-1 ring-line">
        <p className="text-[1.25rem] font-extrabold">{title}</p><div className="mt-2 text-[1rem] font-semibold text-ink-2">{body}</div>
        <div className="mt-4 grid grid-cols-2 gap-2">{buttons}</div>
      </div>
    </div>);

  const screen: Record<View, React.ReactNode> = {
    splash: (
      <button {...btn("start", "flex min-h-[430px] w-full flex-col items-center justify-center gap-2 px-4 py-8")} onClick={() => act("start")}>
        <Art svg={FOOD.latte()} className="size-36" />
        <strong className="text-[1.8rem] font-extrabold tracking-tight">어서 오세요!</strong>
        <span className="text-[1.05rem] font-semibold text-sub">주문하시려면 화면을 눌러 주세요</span>
        <span className="mt-3 flex items-center gap-2 rounded-full bg-coral px-6 py-3 text-[1.1rem] font-extrabold text-white"><HandPointing size={24} weight="fill" />주문 시작</span>
      </button>),
    where: (
      <div className="px-4 py-6">
        <p className="mb-5 text-center text-[1.3rem] font-extrabold">어디에서 드시나요?</p>
        <div className="grid grid-cols-2 gap-3">
          {([["dinein", ForkKnife, "매장에서 먹기", "bg-coral-soft text-coral"], ["takeout", Bag, "포장하기", "bg-sky-soft text-sky"]] as const).map(([id, I, t, c]) => (
            <button key={id} {...btn(id, "flex min-h-[150px] flex-col items-center justify-center gap-3 rounded-3xl bg-white text-[1.1rem] font-extrabold shadow-card ring-1 ring-line")} onClick={() => act(id)}>
              <span className={cn("grid size-16 place-items-center rounded-2xl", c)}><I size={36} weight="fill" /></span>{t}</button>))}
        </div>
      </div>),
    menu: (
      <div className="flex min-h-[430px] flex-col">
        <div role="tablist" className="grid grid-cols-3 gap-1 bg-[#2a3158] p-1.5">
          {TABS.map(([k, n]) => {
            // 미션 메뉴가 다른 칸에 있으면 그 칸 버튼부터 노란 테두리(눌러야 할 곳)로 알려 준다
            const tabTarget = T.step?.id === M.item && cat !== M.cat && k === M.cat;
            const p = btn("tab-" + k, cn("min-h-12 rounded-xl text-[0.98rem] font-extrabold", cat === k ? "bg-coral text-white" : "text-white/80"));
            return <button key={k} role="tab" aria-selected={cat === k} {...p} {...(tabTarget ? { "data-target": "true", className: cn(p.className, "relative z-10 ring-4 ring-honey ring-offset-2 ring-offset-[#2a3158]") } : {})} onClick={() => act("tab-" + k)}>{n}</button>;
          })}
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2 p-3">
          {MENU[cat].map(([k, n, w, tag]) => { const soldOut = M.sold === k; return (
            <button key={k} {...btn(k, cn("relative flex flex-col items-center gap-0.5 rounded-2xl bg-white px-1 pb-2 pt-3 shadow-card ring-1 ring-line/70", soldOut && "opacity-60 grayscale"))} aria-label={soldOut ? `${n} 품절` : undefined} onClick={() => act(k)}>
              {soldOut ? <span className="absolute inset-x-2 top-10 z-10 rounded-full bg-ink py-1 text-[0.9rem] font-extrabold text-white">품절</span>
                : tag && <span className="absolute left-2 top-2 rounded-full bg-coral px-2 py-0.5 text-[0.68rem] font-extrabold text-white">{tag}</span>}
              <Art svg={FOOD[k]()} className="size-[72px]" />
              <span className="text-center text-[0.95rem] font-extrabold leading-tight">{n}</span><span className="text-[0.9rem] font-bold text-coral">{won(w)}</span>
            </button>); })}
        </div>
        <OrderBar left={back()} label={cartLabel} total={won(total)} right={go("pay", "결제하기")} />
      </div>),
    option: (
      <div className="flex min-h-[430px] flex-col">
        <div className="flex items-center gap-3 px-4 pt-4"><Art svg={FOOD[it[0]]()} className="size-24" />
          <div><strong className="block text-[1.35rem] font-extrabold">{it[1]}</strong><span className="font-extrabold text-coral">{won(it[2])}</span></div></div>
        {M.cat !== "dessert" && <>
          <p className="px-4 pt-4 text-[0.98rem] font-extrabold">온도를 골라 주세요</p>
          <div className="grid grid-cols-2 gap-2 px-4 pt-2">
            <button {...btn("hot", cn("flex min-h-16 items-center justify-center gap-1.5 rounded-2xl text-[1.02rem] font-extrabold ring-2", temp === "HOT" ? "bg-[#e5484d] text-white ring-[#e5484d]" : "bg-white text-[#c62828] ring-[#f2a1a1]"))} aria-pressed={temp === "HOT"} onClick={() => act("hot")}><Fire size={24} weight="fill" />HOT 따뜻하게</button>
            <button {...btn("ice", cn("flex min-h-16 items-center justify-center gap-1.5 rounded-2xl text-[1.02rem] font-extrabold ring-2", temp === "ICE" ? "bg-sky text-white ring-sky" : "bg-white text-sky ring-sky-soft"))} aria-pressed={temp === "ICE"} onClick={() => act("ice")}><Snowflake size={24} weight="fill" />ICE 차갑게</button>
          </div></>}
        <p className="px-4 pt-4 text-[0.98rem] font-extrabold">수량</p>
        <div className="grid grid-cols-3 gap-2 px-4 pt-2">
          <button {...btn("minus", "grid min-h-14 place-items-center rounded-2xl bg-white ring-1 ring-line")} aria-label="빼기" onClick={() => act("minus")}><Minus size={26} weight="bold" /></button>
          <span className="grid min-h-14 place-items-center text-[1.4rem] font-extrabold">{qty}{u}</span>
          <button {...btn("plus", "grid min-h-14 place-items-center rounded-2xl bg-white ring-1 ring-line")} aria-label="더하기" onClick={() => act("plus")}><Plus size={26} weight="bold" /></button>
        </div>
        <div className="mt-auto pt-4"><OrderBar left={back("취소")} label="선택한 메뉴" total={won(it[2] * qty)} right={go("addcart", "담기")} /></div>
      </div>),
    check: (
      <ConfirmCard title="주문 내역을 확인해 주세요" tip={<>결제 전에 <b>메뉴·온도·금액</b>을 읽어요. 잘못 담겼으면 '이전'으로 돌아가 고쳐요.</>}
        rows={[{ label: "메뉴", value: `${cart[0]?.name ?? it[1]} ${M.qty}${u}`, sub: tempKo(M.temp) || undefined, state: "ok", note: "심부름 카드와 같아요" },
               ...(extra ? [{ label: "또 담긴 것", value: "쿠키 1개", sub: won(2500), state: "warn" as const, note: "심부름에 없어요 — 아래 '빼기'" }] : []),
               { label: "드시는 곳", value: whereKo(M), state: "ok", note: "심부름 카드와 같아요" },
               { label: "결제 금액", value: won(total), sub: wonKo(total), state: extra ? "warn" as const : "ok", note: extra ? "쿠키 값까지 들어 있어요" : `${won(it[2])} × ${M.qty}${u}` }]}>
        {extra && <button {...btn("remove-extra", "mb-2 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-coral-soft text-[1.02rem] font-extrabold text-[#8e2a14] ring-1 ring-coral/40")} onClick={() => act("remove-extra")}><Minus size={22} weight="bold" />쿠키 빼기</button>}
        <div className="grid grid-cols-[auto_1fr] gap-2">{back()}{go("check", "결제 방법 고르기")}</div>
      </ConfirmCard>),
    method: (
      <div className="flex min-h-[430px] flex-col">
        <p className="px-4 pb-4 pt-6 text-center text-[1.3rem] font-extrabold">결제 방법을 골라 주세요</p>
        <div className="grid grid-cols-2 gap-2 px-3">
          {([["card", CreditCard, "카드", "bg-coral-soft text-coral"], ["easypay", DeviceMobile, "간편결제", "bg-violet-soft text-violet"], ["coupon", Ticket, "쿠폰·기프티콘", "bg-honey-soft text-[#8a5a00]"], ["cash", Money, "현금", "bg-teal-soft text-teal"]] as const).map(([id, I, t, c]) => (
            <button key={id} {...btn(id, "flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-2xl bg-white px-1 text-[0.98rem] font-extrabold leading-tight shadow-card ring-1 ring-line")} onClick={() => act(id)}>
              <span className={cn("grid size-14 place-items-center rounded-2xl", c)}><I size={30} weight="fill" /></span>{t}</button>))}
        </div>
        <div className="mt-auto pt-4"><OrderBar label="결제할 금액" total={won(total)} /></div>
      </div>),
    insert: (
      <div className="px-4 pb-6 pt-5 text-center">
        <p className="text-[1.25rem] font-extrabold">카드를 꽂거나 단말기에 대 주세요</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button {...btn("insert", "flex flex-col items-center rounded-3xl bg-white px-1 py-2 shadow-card ring-1 ring-line")} aria-label="카드 꽂기(IC)" onClick={() => act("insert")}>
            <Art svg={cardInsert()} className="h-[120px]" /><b className="text-[1rem]">투입구에 꽂기</b><small className="text-[0.8rem] font-semibold text-sub">IC 카드</small></button>
          <button {...btn("tap", "flex flex-col items-center justify-center gap-1 rounded-3xl bg-white px-1 py-2 shadow-card ring-1 ring-line")} aria-label="카드 대기(터치)" onClick={() => act("tap")}>
            <span className="grid size-[100px] place-items-center rounded-full bg-sky-soft text-sky"><WifiHigh size={56} weight="bold" className="rotate-90" /></span><b className="text-[1rem]">단말기에 대기</b><small className="text-[0.85rem] font-semibold text-sub">‘완료’까지 대고 있기</small></button>
        </div>
        <p className="mt-3 text-[1rem] font-semibold">결제 금액 <b className="text-[1.6rem] font-extrabold text-coral">{won(total)}</b></p>
        <p className="text-[0.85rem] font-semibold text-sub">'결제 완료'가 뜰 때까지 카드를 빼거나 떼지 마세요</p>
      </div>),
    upsell: popup("음료 사이즈를 크게 할까요?", <>사이즈 업 <b>+500원</b></>, <>
      {big("upsell-yes", "bg-paper ring-1 ring-line", "크게 할게요")}{big("upsell-no", "bg-coral text-white", "아니요")}</>),
    error: popup("결제 오류 (코드 E-203)", <>잠시 후 다시 시도하거나<br />카운터에 문의해 주세요</>, <>
      {big("error-retry", "bg-paper ring-1 ring-line", "다시 시도")}{big("back", "bg-paper ring-1 ring-line", "이전")}</>),
    take: (
      <div className="px-4 pb-6 pt-6 text-center">
        <p className="text-[1.3rem] font-extrabold">결제가 완료되었습니다</p>
        <p className="mt-1 text-[1rem] font-semibold text-sub">카드를 빼 주세요</p>
        <button {...btn("take-card", "mx-auto mt-3 flex w-[240px] flex-col items-center rounded-3xl bg-white py-2 shadow-card ring-1 ring-line")} aria-label="카드 빼서 챙기기" onClick={() => act("take-card")}>
          <Art svg={cardInsert()} className="h-[120px] -scale-y-100" /><b className="text-[1.05rem]">카드 빼서 챙기기</b></button>
      </div>),
    points: popup("포인트를 적립하시겠어요?", <>적립하려면 <b>휴대폰 번호</b>를 입력해요</>, <>
      {big("points-join", "bg-paper ring-1 ring-line", "적립하기")}{big("points-skip", "bg-coral text-white", "건너뛰기")}</>),
    phone: (
      <div className="px-4 pb-6 pt-5 text-center">
        <p className="text-[1.2rem] font-extrabold">휴대폰 결제 화면의 바코드를<br />아래 스캐너에 보여 주세요</p>
        <button {...btn("show-barcode", "mx-auto mt-3 flex w-[200px] flex-col items-center gap-1 rounded-[28px] bg-ink px-3 py-4 text-white shadow-lift")} aria-label="휴대폰 바코드 보여 주기" onClick={() => act("show-barcode")}>
          <small className="text-[0.75rem] font-bold text-white/70">연습용 간편결제</small><Barcode size={110} weight="fill" className="rounded-lg bg-white p-1 text-ink" /><b className="text-[0.95rem]">바코드 보여 주기</b></button>
        <p className="mt-3 rounded-2xl bg-violet-soft p-3 text-left text-[0.95rem] font-semibold leading-relaxed text-[#3d2a8c]">🔒 결제 <b>비밀번호는 내 휴대폰에서만</b> 눌러요. 키오스크 화면에는 넣지 않아요.<br />📵 결제 바코드를 <b>사진 찍어 남에게 보내지 않아요.</b><br /><small className="text-[0.85rem]">연습 화면이에요. 진짜 결제 앱은 열지 않아도 돼요.</small></p>
      </div>),
    coupon: (
      <div className="px-4 pb-6 pt-5 text-center">
        <p className="text-[1.2rem] font-extrabold">교환권(기프티콘) 바코드를<br />스캐너에 보여 주세요</p>
        <button {...btn("scan-coupon", "mx-auto mt-3 flex w-[220px] flex-col items-center gap-1 rounded-3xl bg-honey-soft px-3 py-4 ring-2 ring-honey")} aria-label="교환권 바코드 보여 주기" onClick={() => act("scan-coupon")}>
          <b className="text-[1rem] text-[#6b4600]">{it[1]} {M.qty}{u} 교환권</b><Barcode size={110} weight="fill" className="rounded-lg bg-white p-1 text-ink" /><small className="text-[0.8rem] font-bold text-[#6b4600]">연습용 · 받은 선물</small></button>
        <p className="mt-3 text-[0.95rem] font-semibold text-sub">교환권 메뉴와 주문한 메뉴가 같으면 따로 낼 돈이 없어요.</p>
        <p className="mt-2 rounded-2xl bg-coral-soft p-3 text-left text-[0.95rem] font-semibold text-[#8e2a14]">⚠️ 누가 문자·전화로 <b>기프티콘을 사 달라·바코드를 찍어 보내 달라</b> 하면 멈추고 원래 번호로 확인해요.</p>
      </div>),
    cash: popup("이 키오스크는 현금을 받지 않아요", <>현금은 <b>카운터</b>에서 내요.<br />아래 ‘카운터에 가서 물어보기’를 눌러요</>, <>
      {big("back", "col-span-2 bg-paper ring-1 ring-line", "이전")}</>),
  };

  const overlay = cd !== null && (
    <div role="alertdialog" aria-label="주문을 계속하시겠습니까?" className="absolute inset-0 z-20 grid place-items-center bg-[#141628]/60 p-4">
      <div className="w-full max-w-[320px] rounded-3xl bg-white p-5 text-center shadow-lift">
        <p className="text-[1.3rem] font-extrabold">주문을 계속하시겠습니까?</p>
        <b data-testid="kiosk-countdown" className="block text-[3.4rem] font-extrabold leading-tight text-coral">{cd}</b>
        <span className="text-[0.95rem] font-semibold text-sub">초 후 처음 화면으로 돌아갑니다</span>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="min-h-16 rounded-2xl bg-paper text-[1.05rem] font-extrabold ring-1 ring-line" onClick={() => { stopCountdown(); onRestart("처음으로 돌아갔어요. 담았던 메뉴는 모두 지워져요."); }}>처음으로</button>
          <button className={cn("min-h-16 rounded-2xl bg-coral text-[1.05rem] font-extrabold text-white", T.guided && "ring-4 ring-honey ring-offset-2")}
            onClick={() => { sfx("success"); stopCountdown(); armIdle(); toast("잘하셨어요! '계속하기'를 누르면 고른 메뉴가 그대로 남아요."); }}>계속하기</button>
        </div>
      </div>
    </div>);

  return (
    <div className="space-y-4">
      {toastNode}
      <TaskHead T={T} icon={Coffee} tone="coral"><span data-testid="errand-card"><b className="mr-1 rounded-md bg-honey-soft px-1.5 py-0.5 text-[0.85em] text-[#6b4600]">심부름</b>{cardOf(M)}</span></TaskHead>
      {real && (
        <div data-testid="kiosk-queue" aria-live="polite" className="flex items-center gap-3 rounded-[var(--radius-card)] bg-gradient-to-b from-[#fff4ec] to-[#ffe9dc] p-3 ring-1 ring-[#ffd3bd]">
          <span className="flex shrink-0 items-end">{Array.from({ length: queue }, (_, i) => <motion.span key={i} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={i ? "-ml-2.5" : ""}><Person i={i} /></motion.span>)}</span>
          <span className="min-w-0 flex-1"><b className="block text-[1.02rem] font-extrabold">뒤에 {queue}명 기다리는 중</b><small className="text-[0.85rem] font-semibold text-sub">{queue >= 3 ? "급하면 '먼저 하세요'로 양보해도 괜찮아요" : "괜찮아요, 천천히 하셔도 돼요"}</small></span>
          <button className="flex min-h-14 shrink-0 items-center gap-1 rounded-2xl bg-white px-3 text-[0.92rem] font-extrabold text-coral ring-1 ring-[#ffd3bd]" disabled={queue <= 0}
            onClick={() => { started.current = true; setQueue(n => Math.max(0, n - 1)); sfx("success"); armIdle(); toast("양보했어요. 뒷사람이 먼저 주문했어요. 이제 천천히 이어서 하세요."); }}>
            <HandPointing size={20} weight="fill" />먼저 하세요</button>
        </div>)}
      <KioskFrame brand="꿈결 카페" sub={real ? "실전 연습" : "연습용"} testId="cafe-kiosk" overlay={overlay}>
        <motion.div key={view + cat} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>{screen[view]}</motion.div>
      </KioskFrame>
      {/* 키오스크 화면 밖: 사람에게 묻기(실제 키오스크엔 '직원 호출' 버튼이 없는 경우가 많다). 오류·현금 단계에선 이게 정답 */}
      <button data-testid="staff-call" {...btn(T.step?.id === "help-call" || T.step?.id === "call-staff" ? T.step.id : "ask-counter", "mx-auto flex min-h-14 items-center gap-2 rounded-full bg-white px-5 text-[1rem] font-extrabold text-ink shadow-card ring-1 ring-line")} onClick={callStaff}>
        <BellRinging size={22} weight="fill" className="text-coral" />카운터에 가서 물어보기</button>
      <p className="text-center text-[0.85rem] font-semibold text-sub">연습용 화면이에요(가게마다 버튼 위치가 조금씩 달라요). 실제 결제는 일어나지 않아요.</p>
    </div>
  );
}
