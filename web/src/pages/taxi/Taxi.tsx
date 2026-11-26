import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  Taxi as TaxiIc, Phone as PhoneIc, ChatCircleText, MapPin, Coffee, Wallet, GearSix, Star, CarProfile, Storefront, NavigationArrow, Train, Ticket, GlobeHemisphereWest,
  Bag, Clock, Sparkle, ListBullets, Lightbulb, Warning, House, Hospital, CreditCard, UserCircle, CheckCircle,
} from "@phosphor-icons/react";
import { cityMap, taxiCar } from "@art";
import { Phone } from "@/components/Phone";
import { Art } from "@/components/Kiosk";
import { useToast } from "@/components/Toast";
import { TaskHead, TaskDone } from "@/components/TaskKit";
import { useTask, useAutoScroll, type Step } from "@/lib/task";
import { pickMission, eul, ro } from "@/lib/mission";
import { store } from "@/lib/store";
import { cn } from "@/lib/utils";

// 택시 부르기(AC-T2) — 기존 앱(static/app.js taxi)과 같은 순서: 첫 화면 서비스 중 택시 → GPS 출발지 확인·수정 → 도착지 → 일반호출 → 중형 → 결제 방법
// → 호출하기 → 배차 정보 → 차량 번호 대조 → 결제·평가. 상표 없음, 차량 번호·색·GPS 오류는 매번 바뀐다. 실제 호출·결제는 일어나지 않는다.
const HANGUL = ["가", "나", "다", "라", "마", "바", "사", "아", "자"];
const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const n2 = () => 10 + Math.floor(Math.random() * 80), n4 = () => 1000 + Math.floor(Math.random() * 8999);
function makeRide() {
  const plate = `${n2()}${rnd(HANGUL)} ${n4()}`, [a, b] = plate.split(" ");
  const fakes = [`${a.slice(0, -1)}${rnd(HANGUL.filter(h => h !== a.slice(-1)))} ${b}`, `${a} ${String(n4())}`];
  const color = rnd<[string, string]>([["흰색", "#FFFFFF"], ["은색", "#C9CDD6"], ["주황색", "#FF9A3C"]]);
  const gpsWrong = Math.random() < 0.5;   // 절반은 파란 점이 엉뚱한 곳(실제로 흔함) → 출발지를 고쳐야 함
  const cars = ([[plate, "plate-ok"], [fakes[0], "plate-x1"], [fakes[1], "plate-x2"]] as [string, string][]).sort(() => Math.random() - 0.5)
    .map(([p, id]) => ({ p, id, col: id === "plate-ok" ? color[1] : rnd(["#FFFFFF", "#C9CDD6", "#FF9A3C"]) }));
  return { plate, color, gpsWrong, cars, dest: pickMission(DESTS, "taxi.last")[0] };
}
// v28: 도착지가 매번 바뀐다(목록에서 미션의 장소를 찾아 누르기). 0번은 예전과 같은 시민병원
const DESTS = [
  { id: "hospital", name: "시민병원", kind: "병원", km: "3.4km", min: 12, fare: 9800 },
  { id: "market", name: "중앙시장", kind: "시장", km: "2.1km", min: 8, fare: 6500 },
  { id: "station", name: "기차역", kind: "역", km: "5.8km", min: 18, fare: 13200 },
  { id: "center", name: "행복동 주민센터", kind: "주민센터", km: "1.2km", min: 5, fare: 4800 },
];
type View = "home" | "svc" | "start" | "fix" | "sheet" | "search" | "types" | "size" | "pay" | "confirm" | "calling" | "matched" | "curb" | "ride" | "arrived";
const AFTER: Record<string, View> = { app: "svc", svc: "start", "start-ok": "sheet", "start-fix": "fix", home: "sheet", dest: "search", hospital: "types", market: "types", station: "types", center: "types", normal: "size", mid: "pay", pay: "confirm", call: "calling", share: "curb", "plate-ok": "ride" };
const WRONG: Record<string, string> = {
  blue: "블루는 이용료가 최대 3,000원 정도 더 붙어요. 급할 때만 써요",
  "cancel-top": "잘못 불렀을 때만 취소해요. 일반호출도 7일에 5번 넘게 취소하면 24시간 호출이 막혀요",
  "cancel-bottom": "잘못 불렀을 때만 취소해요. 일반호출도 7일에 5번 넘게 취소하면 24시간 호출이 막혀요",
  "plate-x1": "번호가 달라요! 다른 차에 타면 위험해요. 번호를 한 글자씩 비교하세요",
  "plate-x2": "번호가 달라요! 다른 차에 타면 위험해요. 번호를 한 글자씩 비교하세요",
};
const TIP = <>택시가 오면 <b>차량 번호를 꼭 확인</b>하고 타세요. 파란 점(내 위치)은 틀릴 수 있으니 <b>출발지</b>도 확인해요.<br /><small className="text-[0.82rem] text-[#8a6a2a]">서울디지털재단 '어디나 5분 클래스'</small></>;

export default function TaxiPage() {
  const [run, setRun] = useState(0);
  return <TaxiRun key={run} onAgain={() => setRun(r => r + 1)} />;
}

function TaxiRun({ onAgain }: { onAgain: () => void }) {
  const nav = useNavigate();
  const [R] = useState(makeRide);
  const STEPS: Step[] = useState(() => [
    { id: "app", say: "휴대폰 첫 화면에서 노란색 '택시' 앱을 찾아 누르세요." },
    { id: "svc", say: "택시 앱 첫 화면에는 여러 서비스가 있어요. 왼쪽 맨 위 '택시'를 누르세요." },
    { id: R.gpsWrong ? "start-fix" : "start-ok", say: R.gpsWrong ? "파란 점(내 위치)이 집이 아닌 곳에 찍혔어요. '출발지 고치기'를 눌러 우리집으로 바꾸세요." : "파란 점이 우리집 앞이 맞는지 보고 '여기서 탈게요'를 누르세요." },
    ...(R.gpsWrong ? [{ id: "home", say: "자주 가는 곳에서 '우리집'을 고르세요." }] : []),
    { id: "dest", say: "화면 아래 '도착지 검색'을 누르세요." },
    { id: R.dest.id, say: `목록에서 '${R.dest.name}'${eul(R.dest.name)} 누르세요. 자주 가는 곳은 별표로 저장해 두면 편해요.` },
    { id: "normal", say: "택시 종류에서 가장 저렴한 '일반호출'을 고르세요. 블루는 돈이 더 들어요." },
    { id: "mid", say: "차 크기가 '대형'으로 되어 있어요. '중형'을 눌러 바꾸세요." },
    { id: "pay", say: "결제 방법을 고르세요. 카드를 등록했으면 자동결제, 아니면 내려서 직접 내는 '직접결제'를 고르면 돼요." },
    { id: "call", say: "출발지, 도착지, 예상 요금을 확인하고 '호출하기'를 누르세요." },
    { id: "share", say: "택시가 배정됐어요! 차량 번호를 기억하고, '가족에게 알리기'로 탑승 정보를 보내 보세요." },
    { id: "plate-ok", say: `택시가 도착했어요. 차량 번호 ${R.plate} 와 같은 차를 고르세요.` },
    { id: "rate", say: "도착했어요. 요금을 확인하고 '확인'을 누르세요. 별점은 건너뛰어도 돼요." },
  ])[0];
  const [toastNode, toast, clearToast] = useToast();
  const T = useTask("taxi", STEPS, toast);
  const [view, setView] = useState<View>("home"), [payWay, setPayWay] = useState("");
  useEffect(() => { clearToast(); }, [view]);
  useAutoScroll(T, "taxi-phone", [view]);
  // 호출 중 → 배차(2.6초), 타고 가는 중 → 도착(2.2초): 기다리는 시간도 실제처럼
  useEffect(() => {
    if (view === "calling") { const t = window.setTimeout(() => setView("matched"), 2600); return () => window.clearTimeout(t); }
    if (view === "ride") { const t = window.setTimeout(() => setView("arrived"), 2200); return () => window.clearTimeout(t); }
  }, [view]);

  const btn = T.mark;
  const act = (id: string, pay?: string) => {
    const cur = T.step?.id;
    const destWrong = DESTS.some(d => d.id === id) && id !== R.dest.id ? `이번에 갈 곳은 '${R.dest.name}'이에요. 목록에서 이름을 다시 읽어 보세요` : undefined;
    if (!T.hit(id, destWrong ?? WRONG[id])) return;
    if (pay) setPayWay(pay);
    if (cur === "share") window.setTimeout(() => toast("탑승 정보(차량 번호·도착 예정)를 가족에게 보냈어요(연습)"), 50);
    if (cur && AFTER[cur]) setView(AFTER[cur]);
  };
  if (T.result) return <TaskDone title="택시 부르기" r={T.result} guided={T.guided} tip={TIP} from="from-honey-soft"
    onAgain={() => { if (T.guided) store.set("guided", false); onAgain(); }} onHome={() => nav("/")} />;

  const tip = (warn: boolean, children: React.ReactNode) => (
    <p className="mt-2 flex items-start gap-2 rounded-2xl bg-white/80 p-3 text-[0.88rem] font-semibold leading-relaxed">{warn ? <Warning size={20} weight="fill" className="mt-0.5 shrink-0 text-coral" /> : <Lightbulb size={20} weight="fill" className="mt-0.5 shrink-0 text-honey" />}<span>{children}</span></p>);
  const map = (pin: string, label: string, route = false) => (
    <div className="relative h-[190px] overflow-hidden">
      <Art svg={cityMap(route ? "route" : "home")} className="h-full w-full [&>svg]:h-full [&>svg]:w-full" />
      {!route && <span className="absolute top-[48%] size-5 -translate-x-1/2 rounded-full bg-sky ring-4 ring-sky/30" style={{ left: pin }}><span className="absolute inset-0 animate-ping rounded-full bg-sky/60" /></span>}
      {label && <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[0.8rem] font-extrabold shadow-card"><NavigationArrow size={16} weight="fill" className="text-sky" />{label}</span>}
    </div>);
  const sheet = (children: React.ReactNode) => <div className="-mt-4 rounded-t-3xl bg-white px-4 pb-5 pt-2 shadow-[0_-8px_20px_-12px_rgba(0,0,0,.2)]"><span className="mx-auto mb-2 block h-1.5 w-10 rounded-full bg-line" />{children}</div>;
  const D = R.dest, fare = D.fare.toLocaleString("ko-KR");
  const od = <p className="flex flex-wrap items-center gap-1.5 text-[0.95rem] font-bold"><span className="size-3 rounded-full bg-sky" />우리집 <span className="size-3 rounded-full bg-coral" /><b>{D.name}</b> · 약 {D.min}분</p>;
  const row = (id: string, I: typeof House, tone: string, t: string, s: string) => (
    <button {...btn(id, "flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white px-3 py-2 text-left ring-1 ring-line")} onClick={() => act(id)}>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone)}><I size={22} weight="fill" /></span><span><b className="block text-[1.02rem]">{t}</b><small className="text-[0.82rem] font-semibold text-sub">{s}</small></span></button>);
  const pri = (id: string, t: string) => <button {...btn(id, "min-h-14 w-full rounded-2xl bg-[#ffd400] text-[1.08rem] font-extrabold text-ink")} onClick={() => act(id)}>{t}</button>;
  const apps: [typeof House, string, string, string?][] = [[PhoneIc, "전화", "bg-teal"], [ChatCircleText, "메시지", "bg-sky"], [TaxiIc, "택시", "bg-[#f0b400]", "app"], [MapPin, "지도", "bg-coral"],
    [Coffee, "카페", "bg-[#b4532a]"], [Wallet, "은행", "bg-violet"], [GearSix, "설정", "bg-ink-2"], [Star, "사진", "bg-sky"]];
  const svcs: [typeof House, string, string, string?][] = [[TaxiIc, "택시", "bg-honey-soft text-[#8a5a00]", "svc"], [CarProfile, "대리", "bg-sky-soft text-sky"], [Storefront, "주차", "bg-violet-soft text-violet"],
    [NavigationArrow, "바이크", "bg-teal-soft text-teal"], [Train, "기차", "bg-sky-soft text-sky"], [Ticket, "시외버스", "bg-coral-soft text-coral"], [GlobeHemisphereWest, "항공", "bg-sky-soft text-sky"],
    [Bag, "퀵·배송", "bg-honey-soft text-[#8a5a00]"], [CarProfile, "렌터카", "bg-teal-soft text-teal"], [Clock, "예약", "bg-violet-soft text-violet"], [Sparkle, "세차", "bg-sky-soft text-sky"], [ListBullets, "더보기", "bg-paper text-ink-2"]];

  const screen: Record<View, React.ReactNode> = {
    home: (<div className="grid grid-cols-4 gap-x-2 gap-y-5 px-4 pb-8 pt-6">{apps.map(([I, t, c, id]) => (
      <button key={t} {...btn(id ?? "app-" + t, "flex flex-col items-center gap-1.5 rounded-2xl py-1")} onClick={() => act(id ?? "app-" + t)}>
        <span className={cn("grid size-14 place-items-center rounded-2xl text-white shadow-card", c)}><I size={30} weight="fill" /></span><b className="text-[0.85rem]">{t}</b></button>))}</div>),
    svc: (<div className="px-3 pb-5 pt-3"><p className="px-1 pb-3 text-[1.2rem] font-extrabold">어디로 갈까요?</p>
      <div className="grid grid-cols-4 gap-2">{svcs.map(([I, t, c, id], i) => (
        <button key={i} {...btn(id ?? "svc-" + t, "flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-2xl bg-white ring-1 ring-line/70")} onClick={() => act(id ?? "svc-" + t)}>
          <span className={cn("grid size-10 place-items-center rounded-xl", c)}><I size={22} weight="fill" /></span><b className="text-[0.78rem] leading-tight">{t}</b></button>))}</div>
      {tip(false, <>서비스가 많아 헷갈려도 <b>택시는 왼쪽 맨 위</b>에 있어요.</>)}</div>),
    start: (<>{map(R.gpsWrong ? "70%" : "24%", R.gpsWrong ? "현재 위치 · 큰길 건너 공원 앞" : "현재 위치 · 우리집")}{sheet(<>
      <p className="flex items-center gap-2 text-[1.02rem] font-extrabold"><span className="size-3 rounded-full bg-sky" />{R.gpsWrong ? "공원 앞 (큰길 건너)" : "우리집 · 행복아파트 정문"}</p>
      {tip(true, <>파란 점은 GPS라서 <b>실제 위치와 다를 수 있어요.</b> 꼭 확인하세요.</>)}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button {...btn("start-fix", "flex min-h-14 items-center justify-center gap-1 rounded-2xl bg-white text-[0.98rem] font-extrabold ring-1 ring-line")} onClick={() => act("start-fix")}><MapPin size={20} weight="fill" />출발지 고치기</button>
        <button {...btn("start-ok", "min-h-14 rounded-2xl bg-[#ffd400] text-[0.98rem] font-extrabold")} onClick={() => act("start-ok")}>여기서 탈게요</button>
      </div></>)}</>),
    fix: (<div className="space-y-2 px-4 pb-6 pt-3"><p className="flex min-h-12 items-center gap-2 rounded-2xl bg-paper px-3 font-bold text-sub ring-1 ring-line"><MapPin size={20} weight="fill" />출발지 검색</p>
      <p className="px-1 pt-2 text-[0.85rem] font-extrabold text-sub">자주 가는 곳</p>
      {row("home", House, "bg-honey-soft text-[#8a5a00]", "우리집", "행복아파트 정문 · 저장된 곳")}{row("park", MapPin, "bg-teal-soft text-teal", "공원 앞", "큰길 건너")}</div>),
    sheet: (<>{map("24%", "출발 · 우리집")}{sheet(<>
      <p className="flex items-center gap-2 text-[1.02rem] font-extrabold"><span className="size-3 rounded-full bg-sky" />우리집 · 행복아파트 정문</p>
      <button {...btn("dest", "mt-3 flex min-h-14 w-full items-center gap-2 rounded-2xl bg-paper px-4 text-left text-[1.05rem] font-extrabold ring-1 ring-line")} onClick={() => act("dest")}><MapPin size={22} weight="fill" className="text-coral" />도착지 검색</button></>)}</>),
    search: (<div className="space-y-2 px-4 pb-6 pt-3"><p className="flex min-h-12 items-center gap-2 rounded-2xl bg-white px-3 font-bold ring-2 ring-sky"><MapPin size={20} weight="fill" />도착지 검색<span className="h-5 w-0.5 animate-pulse bg-ink" /></p>
      <p className="px-1 pt-2 text-[0.85rem] font-extrabold text-sub">최근·자주 가는 곳</p>
      {row("market", Storefront, "bg-honey-soft text-[#8a5a00]", "중앙시장", "시장 · 2.1km")}{row("hospital", Hospital, "bg-coral-soft text-coral", "시민병원 ★", "병원 · 3.4km · 즐겨찾기")}
      {row("center", House, "bg-teal-soft text-teal", "행복동 주민센터", "주민센터 · 1.2km")}{row("station", Train, "bg-sky-soft text-sky", "기차역", "역 · 5.8km")}</div>),
    types: (<>{map("", "", true)}{sheet(<>{od}<p className="pb-2 pt-3 text-[0.95rem] font-extrabold">택시 종류</p><div className="space-y-2">
      {([["normal", "#FFC233", "일반호출", "미터기 요금 · 호출료 없음", `약 ${fare}원`], ["blue", "#3B86F0", "블루", "배차 잘 됨 · 이용료 0~3,000원 추가", `약 ${(D.fare + 2200).toLocaleString("ko-KR")}원`], ["venti", "#2A3160", "대형 승합", "6명 이상 · 비쌈", "약 18,000원"]] as const).map(([id, c, t, s, fare]) => (
        <button key={id} {...btn(id, "flex min-h-[72px] w-full items-center gap-2 rounded-2xl bg-white px-2 text-left ring-1 ring-line")} onClick={() => act(id)}>
          <Art svg={taxiCar(c, 52)} className="size-[52px] shrink-0" /><span className="min-w-0 flex-1"><b className="block text-[1rem]">{t}</b><small className="text-[0.78rem] font-semibold leading-snug text-sub">{s}</small></span><b className="shrink-0 text-[0.9rem]">{fare}</b></button>))}</div></>)}</>),
    size: (<>{map("", "", true)}{sheet(<>{od}<p className="pb-2 pt-3 text-[0.95rem] font-extrabold">일반호출 · 차 크기</p><div className="grid grid-cols-2 gap-2">
      <button {...btn("mid", "flex min-h-[88px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-white ring-1 ring-line")} aria-pressed={false} onClick={() => act("mid")}><span className="size-5 rounded-full ring-2 ring-line" /><b>중형</b><small className="text-[0.78rem] font-semibold text-sub">4명까지 · 보통 택시</small></button>
      <button {...btn("large", "flex min-h-[88px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-white ring-2 ring-[#f0b400]")} aria-pressed onClick={() => act("large")}><CheckCircle size={22} weight="fill" className="text-[#f0b400]" /><b>대형</b><small className="text-[0.78rem] font-semibold text-sub">짐 많을 때</small></button></div>
      {tip(false, <>보통은 <b>중형</b>이 미리 체크돼 있어요. 대형이 체크돼 있으면 중형으로 바꿔요.</>)}</>)}</>),
    pay: (<>{map("", "", true)}{sheet(<>{od}<p className="pb-2 pt-3 text-[0.95rem] font-extrabold">결제 방법</p><div className="space-y-2">
      {([["자동결제", CreditCard, "앱에 등록한 카드로 내릴 때 자동"], ["직접결제", Wallet, "내릴 때 기사님께 카드·현금"]] as const).map(([w, I, s]) => (
        <button key={w} {...btn("pay", "flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white px-3 text-left ring-1 ring-line")} data-pay={w} onClick={() => act("pay", w)}>
          <I size={26} weight="fill" className="shrink-0 text-ink-2" /><span><b className="block">{w}</b><small className="text-[0.8rem] font-semibold text-sub">{s}</small></span></button>))}</div>
      {tip(false, <>어느 쪽도 괜찮아요. 카드를 등록하기 어렵다면 <b>직접결제</b>로 해요.</>)}</>)}</>),
    confirm: (<>{map("", "", true)}{sheet(<>{od}
      <dl className="my-3 divide-y divide-line/70 rounded-2xl ring-1 ring-line">{[["택시", "일반호출 · 중형"], ["결제", payWay], ["예상 요금", `약 ${fare}원`]].map(([k, v]) => <div key={k} className="flex justify-between px-3 py-2.5"><dt className="text-[0.88rem] font-bold text-sub">{k}</dt><dd className="font-extrabold">{v}</dd></div>)}</dl>
      {pri("call", "호출하기")}</>)}</>),
    calling: (<div className="relative grid min-h-[380px] place-items-center px-4 py-8 text-center">
      <button {...btn("cancel-top", "absolute right-3 top-2 min-h-12 rounded-full px-4 text-[0.9rem] font-extrabold text-sub")} onClick={() => act("cancel-top")}>호출 취소</button>
      <div><motion.div animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} className="mx-auto grid size-36 place-items-center rounded-full bg-honey-soft ring-8 ring-honey/20"><Art svg={taxiCar("#FFC233", 70)} className="size-[70px]" /></motion.div>
        <b className="mt-4 block text-[1.15rem]">주변 택시를 찾고 있어요</b><small className="font-semibold text-sub">잠시만 기다려 주세요</small></div></div>),
    matched: (<div className="space-y-3 px-4 pb-5 pt-3"><p className="text-[1.2rem] font-extrabold">택시가 배정됐어요 · 약 3분</p>
      <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line"><UserCircle size={48} weight="fill" className="shrink-0 text-sub/60" />
        <p className="min-w-0 flex-1 text-[0.92rem] font-semibold leading-relaxed">{R.color[0]} 중형 택시<br /><b data-testid="taxi-plate" className="inline-block rounded-lg bg-[#2a3160] px-2 py-0.5 text-[1.15rem] font-extrabold tracking-wide text-white">{R.plate}</b><br />김○○ 기사님 · ★4.9</p>
        <Art svg={taxiCar(R.color[1], 64)} className="size-16 shrink-0" /></div>
      <div className="grid grid-cols-2 gap-2">
        <button {...btn("call-driver", "flex min-h-14 items-center justify-center gap-1 rounded-2xl bg-white text-[0.92rem] font-extrabold ring-1 ring-line")} onClick={() => act("call-driver")}><PhoneIc size={20} weight="fill" />기사님께 전화</button>
        <button {...btn("share", "flex min-h-14 items-center justify-center gap-1 rounded-2xl bg-white text-[0.92rem] font-extrabold ring-1 ring-line")} onClick={() => act("share")}><ChatCircleText size={20} weight="fill" />가족에게 알리기</button></div>
      {tip(true, <><b>탈 때 차량 번호를 꼭 비교</b>하세요. 잘못 불렀으면 화면 아래 '호출 취소'.</>)}
      <button {...btn("cancel-bottom", "min-h-12 w-full rounded-2xl text-[0.92rem] font-extrabold text-sub")} onClick={() => act("cancel-bottom")}>호출 취소</button></div>),
    curb: (<div className="space-y-3 px-4 pb-6 pt-3"><p className="text-[1.2rem] font-extrabold">택시가 도착했어요</p>
      <p className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 text-[0.95rem] font-bold ring-1 ring-line">내 택시 번호 <b className="rounded-lg bg-[#2a3160] px-2 py-0.5 text-[1.15rem] font-extrabold tracking-wide text-white">{R.plate}</b></p>
      <div className="grid grid-cols-3 gap-2">{R.cars.map(c => (
        <button key={c.id} {...btn(c.id, "flex min-h-[112px] flex-col items-center justify-center gap-1 rounded-2xl bg-white px-1 ring-1 ring-line")} onClick={() => act(c.id)}>
          <Art svg={taxiCar(c.col, 52)} className="size-[52px]" /><b className="rounded-md bg-[#2a3160] px-1 py-0.5 text-[0.78rem] font-extrabold tracking-wide text-white">{c.p}</b></button>))}</div></div>),
    ride: (<div className="grid min-h-[340px] place-items-center px-4 py-8 text-center"><div>
      <motion.div animate={{ x: [-12, 12, -12] }} transition={{ repeat: Infinity, duration: 1.6 }}><Art svg={taxiCar(R.color[1], 90)} className="mx-auto size-[90px]" /></motion.div>
      <b className="mt-3 block text-[1.15rem]">{D.name}{ro(D.name)} 가는 중</b><small className="font-semibold text-sub">도착까지 약 {D.min}분</small></div></div>),
    arrived: (<div className="space-y-3 px-4 pb-6 pt-3"><p className="text-[1.2rem] font-extrabold">도착했어요</p>
      <dl className="divide-y divide-line/70 rounded-2xl bg-white ring-1 ring-line">{[["요금", `${fare}원`], ["결제", payWay === "자동결제" ? "등록 카드로 자동 결제됨" : "기사님께 직접 결제"]].map(([k, v]) => <div key={k} className="flex justify-between gap-2 px-3 py-2.5"><dt className="shrink-0 text-[0.88rem] font-bold text-sub">{k}</dt><dd className="text-right font-extrabold">{v}</dd></div>)}</dl>
      <p className="text-[0.95rem] font-extrabold">기사님은 어떠셨나요? (안 해도 돼요)</p><p className="text-[1.6rem] tracking-widest text-honey">★★★★★</p>
      {pri("rate", "확인")}</div>),
  };

  return (
    <div className="space-y-4">
      {toastNode}
      <TaskHead T={T} icon={TaxiIc} tone="coral">집에서 <b>{R.dest.name}</b>까지 <b>일반호출 · 중형</b>으로 부르고, <b>번호가 같은 차</b>에 타기</TaskHead>
      <div data-testid="taxi-phone">
        <Phone><motion.div key={view} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>{screen[view]}</motion.div></Phone>
      </div>
      <p className="text-center text-[0.85rem] font-semibold text-sub">연습용 화면이에요(실제 앱과 글자·색이 조금 다를 수 있어요). 실제 결제·호출은 일어나지 않아요.</p>
    </div>
  );
}
