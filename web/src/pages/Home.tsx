import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Microphone, MagnifyingGlass, CheckCircle, Coffee, PawPrint, Star, Flame, DeviceMobile, Sparkle, CaretRight } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { Go } from "@/components/Rows";
import { IconTile } from "@/components/IconTile";
import { ITEMS } from "@/data/menu";
import { store, daily, stars, ymd } from "@/lib/store";
import { say } from "@/lib/speech";
import { Ansimi } from "@/components/Ansimi";
import { InstallCard } from "@/components/InstallCard";
import { StepsConsent, StepsNow } from "@/components/Steps";
import { Onboard, onboarded } from "@/components/Onboard";
import { HomeWeather } from "@/components/HomeWeather";
import { DailySaying } from "@/components/DailySaying";

// v30: 생활에 바로 쓰는 연습(휴대폰·키오스크·꿈결 스텝)을 앞에. 사기 연습은 홈에서 빼고 연습 탭 맨 아래 '사기 예방' 한 곳으로
// (사기 이야기가 여러 화면에 반복되고, 잘못 연습하면 나쁜 습관이 될 수 있다는 사용자 판단 2026-11-26). 홈에는 '미리 해 두기'(guard)만.
const DAILY = [
  { k: "learn", t: "따라 하기", icon: DeviceMobile, tone: "violet", go: "/classroom" },
  { k: "practice", t: "생활 연습", icon: Coffee, tone: "coral", go: "/kiosk" },
  { k: "pet", t: "쉬어 가기", icon: PawPrint, tone: "honey", go: "/static/dreamstep/index.html?dsv=1" },   // 꿈결 스텝(3D 산책 + 생활 퀴즈)
] as const;
const CORE = [
  { to: "/classroom", t: "휴대폰 따라 하기", s: "갤럭시 · 아이폰 화면 그대로 · 10강", icon: DeviceMobile, tone: "teal", tag: "먼저 해 보세요" },
  { to: "/kiosk", t: "카페 키오스크 심부름", s: "주문·결제 · 할 때마다 심부름이 바뀌어요", icon: Coffee, tone: "coral", tag: "" },
  { to: "/static/dreamstep/index.html?dsv=1", t: "꿈결 스텝", s: "한옥 마당 3D 산책 · 고리마다 휴대폰·생활 퀴즈", icon: Sparkle, tone: "violet", tag: "" },
] as const;
const QUICK = ["hospital", "taxi", "bank", "apps", "health", "benefit", "tv", "guard"];

function Ring({ pct }: { pct: number }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90" aria-hidden>
      <circle cx="32" cy="32" r={r} stroke="#f3e6da" strokeWidth="7" fill="none" />
      <motion.circle cx="32" cy="32" r={r} stroke="url(#g)" strokeWidth="7" fill="none" strokeLinecap="round" strokeDasharray={c}
        initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
      <defs><linearGradient id="g"><stop offset="0" stopColor="#ff8a65" /><stop offset="1" stopColor="#c9472a" /></linearGradient></defs>
    </svg>
  );
}

export default function Home() {
  const [ob, setOb] = useState(onboarded());
  const name = store.get("alias", ""), st = stars(), lv = Math.floor(st / 5) + 1, d = daily();
  const done = DAILY.filter(x => d.tasks[x.k]).length;
  const h = new Date().getHours(), hi = h < 11 ? "좋은 아침이에요" : h < 18 ? "반가워요" : "편안한 저녁이에요";
  // 이번 주 도장
  const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const week = [...Array(7)].map((_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return ymd(x); });
  const streak = (() => { const s = new Set(d.stamps); let c = 0; const x = new Date(); if (!s.has(ymd(x))) x.setDate(x.getDate() - 1); while (s.has(ymd(x))) { c++; x.setDate(x.getDate() - 1); } return c; })();
  useEffect(() => { say(`${name ? name + "님, " : ""}${hi}. 오늘의 세 가지를 하나씩 해 볼까요?`); }, []);

  return (
    <div className="space-y-4">
      {/* 인사 + 레벨 */}
      <Card className="relative overflow-hidden p-5">
        <div className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-coral-soft" />
        <div className="relative flex items-center gap-4">
          <div className="relative"><Ring pct={(st % 5) / 5} /><Ansimi mood={done === 3 ? "wow" : "smile"} cheer={done === 3 ? 1 : 0} listen className="absolute inset-[8px] size-[48px]" /></div>
          <div className="flex-1">
            <p className="text-[1.35rem] font-extrabold leading-tight">{name ? `${name}님, ` : ""}{hi}</p>
            <p className="mt-1 flex items-center gap-3 text-[0.92rem] font-bold text-sub">
              <span>{lv}단계</span><span className="flex items-center gap-1"><Star size={18} weight="fill" className="text-honey" />별 {st}개</span>
              {streak > 0 && <span className="flex items-center gap-1 text-coral"><Flame size={18} weight="fill" />{streak}일 연속</span>}
            </p>
          </div>
        </div>
      </Card>

      {/* v30: 처음이면 3문항(이름·휴대폰·글자 크기) → 그다음 걸음 세기 동의. 매일 열 이유인 오늘 날씨는 맨 위 */}
      {!ob && <Onboard onDone={() => setOb(true)} />}
      {ob && <HomeWeather />}
      {/* v30: 매일 바뀌는 좋은 글 — 카톡으로 보내기(링크 없는 그림). 다시 열 이유 + 가족에게 앱이 알려지는 길 */}
      {ob && <DailySaying />}
      {/* 만보기(v30): 처음 한 번 동의 → 그 뒤로는 오늘 걸음이 저절로 쌓여 여기 보인다 */}
      {ob && <StepsConsent />}
      <StepsNow to="/move" />

      {/* AI 비서 */}
      <Link to="/assistant" className="flex min-h-[76px] items-center gap-3 rounded-full bg-white px-5 shadow-lift ring-2 ring-coral/25">
        <MagnifyingGlass size={28} weight="bold" className="text-coral" />
        <span className="flex-1 text-[1.05rem] font-bold text-sub">무엇이든 물어보세요</span>
        <span className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-[#9d84ff] to-violet text-white shadow-[0_8px_18px_-8px_#6d4fd8]"><Microphone size={28} weight="fill" /></span>
      </Link>

      {/* 오늘의 3가지 */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[1.2rem] font-extrabold">오늘의 3가지</h2>
          <span className="rounded-full bg-honey-soft px-3 py-1 text-[0.85rem] font-extrabold text-[#8a5a00]">{done} / 3 완료</span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {DAILY.map(x => { const ok = d.tasks[x.k];
            return (
              <Go key={x.k} to={x.go} className={`flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-2xl ring-1 transition ${ok ? "bg-teal-soft ring-teal/30" : "bg-paper ring-line"}`}>
                {ok ? <span className="grid size-14 place-items-center rounded-full bg-teal text-white"><CheckCircle size={34} weight="fill" /></span> : <IconTile icon={x.icon} tone={x.tone} />}
                <b className="text-[0.98rem] font-extrabold">{x.t}</b>
              </Go>); })}
        </div>
      </Card>

      {/* 꼭 해 볼 연습 */}
      <SectionTitle title="꼭 해 볼 연습" hint="틀려도 괜찮아요" />
      <Card className="divide-y divide-line/70 overflow-hidden" data-testid="home-core">
        {CORE.map(c => (
          <Go key={c.to} to={c.to} className="flex min-h-[92px] w-full items-center gap-4 px-4 py-3 text-left active:bg-black/[0.03]">
            <IconTile icon={c.icon} tone={c.tone} />
            <span className="min-w-0 flex-1">
              <b className="flex flex-wrap items-center gap-2 text-[1.1rem] font-extrabold leading-snug">{c.t}{c.tag && <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[0.72rem] font-extrabold text-coral">{c.tag}</span>}</b>
              <small className="block text-[0.88rem] font-medium text-sub">{c.s}</small>
            </span>
            <CaretRight size={22} weight="bold" className="text-sub/70" />
          </Go>))}
      </Card>

      {/* 더 해 보기 */}
      <SectionTitle title="생활 연습 · 정보" />
      <Card className="grid grid-cols-4 gap-y-5 px-2 py-5">
        {QUICK.map(k => { const it = ITEMS[k];
          return (
            <Go key={k} to={it.to} className="flex flex-col items-center gap-2 rounded-2xl px-1 py-1 active:scale-95 transition-transform" label={it.title}>
              <IconTile icon={it.icon} tone={it.tone} size={58} />
              <span className="text-center text-[0.8rem] font-extrabold leading-tight">{it.title.replace(" 연습", "").replace("내 휴대폰 앱", "내 폰 앱")}</span>
            </Go>); })}
      </Card>

      {/* 홈 화면 아이콘(설치 창을 띄울 수 있을 때만, 닫으면 다시 안 보임) */}
      <InstallCard compact />

      {/* 이번 주 도장 */}
      <SectionTitle title="이번 주 출석 도장" hint="오늘의 3가지 중 하나만 해도 도장" />
      <Card className="grid grid-cols-7 gap-1 px-3 py-5">
        {week.map((x, i) => { const on = d.stamps.includes(x), today = x === ymd();
          return (
            <div key={x} className="flex flex-col items-center gap-2">
              <span className={`grid size-10 place-items-center rounded-full text-[0.8rem] leading-none font-black ${on ? "rotate-[-8deg] bg-coral text-white" : today ? "ring-2 ring-coral bg-white" : "bg-paper ring-1 ring-line"}`}>{on ? "✔" : ""}</span>
              <small className={`text-[0.8rem] font-bold ${today ? "text-coral" : "text-sub"}`}>{"월화수목금토일"[i]}</small>
            </div>); })}
      </Card>
    </div>
  );
}
