import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { House, HandPointing, GraduationCap, Robot, UserCircle, SpeakerHigh, Siren } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { say, lastSpeech } from "@/lib/speech";

const TABS: { to: string; label: string; icon: typeof House; also?: string[] }[] = [
  { to: "/", label: "홈", icon: House },
  { to: "/practice", label: "연습", icon: HandPointing, also: ["/scam", "/smish", "/bank", "/kiosk", "/hospital", "/pet", "/walk", "/taxi", "/guard", "/move", "/cook"] },
  { to: "/learn", label: "배우기", icon: GraduationCap, also: ["/classroom", "/tv", "/health", "/benefit", "/info"] },
  { to: "/assistant", label: "AI 비서", icon: Robot, also: ["/talk"] },
  { to: "/me", label: "내 정보", icon: UserCircle, also: ["/promise"] },
];
const TITLE: Record<string, string> = { "/": "꿈결 안심 마을", "/practice": "연습하기", "/learn": "배우기", "/assistant": "AI 비서", "/me": "내 정보", "/scam": "사기 전화 막기", "/scam/play": "사기 전화 막기", "/smish": "문자 퀴즈", "/promise": "안심 약속", "/bank": "안심 송금", "/kiosk": "키오스크", "/kiosk/play": "키오스크", "/hospital": "병원 접수", "/pet": "반려동물", "/pet/pick": "친구 고르기", "/walk": "꿈결 산책", "/taxi": "택시 부르기", "/assistant/chat": "무엇이든 물어보세요", "/assistant/apps": "내 폰 앱 등록", "/talk": "말벗 안심이",
  "/info": "안심 정보", "/guard": "내 돈 지킴이", "/move": "몸 풀기·걷기", "/cook": "절기 요리 놀이", "/health": "건강·날씨", "/benefit": "어르신 혜택", "/brag": "가족에게 자랑" };

export function AppShell() {
  const loc = useLocation();
  const title = TITLE[loc.pathname] ?? (loc.pathname.startsWith("/classroom") ? (loc.pathname.endsWith("/cert") ? "수료증" : "배움 교실")
    : loc.pathname.startsWith("/tv") ? "안심이 TV" : loc.pathname.startsWith("/sos") ? "지금 도와드릴게요" : loc.pathname.startsWith("/cook") ? "절기 요리 놀이" : "꿈결 안심 마을");
  const inSos = loc.pathname.startsWith("/sos");
  // 머리글·아래 메뉴의 실제 높이(글자 크게 설정·아이폰 노치에 따라 달라짐)를 CSS 변수로: 위에 붙는 카드(--hdr)·아래 띠(--nav)가 가려지지 않게(2026-11-29)
  const hdr = useRef<HTMLElement>(null), nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const set = () => { const s = document.documentElement.style;
      if (hdr.current) s.setProperty("--hdr", `${Math.round(hdr.current.getBoundingClientRect().height)}px`);
      if (nav.current) s.setProperty("--nav", `${Math.round(nav.current.getBoundingClientRect().height)}px`); };
    set(); const ro = new ResizeObserver(set); hdr.current && ro.observe(hdr.current); nav.current && ro.observe(nav.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="mx-auto flex min-h-dvh max-w-[560px] flex-col">
      <header ref={hdr} className="sticky top-0 z-30 flex items-center gap-2 border-b border-line/60 bg-paper/80 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-xl">
        {/* 360px 휴대폰에서 '꿈결 안심 …'으로 잘렸다(2026-11-29) → 좁은 화면에선 글자를 조금 줄인다 */}
        <h1 className="min-w-0 flex-1 truncate text-[clamp(1rem,5vw,1.25rem)] font-extrabold tracking-tight">{title}</h1>
        {!inSos && <Link to="/sos" className="flex min-h-12 items-center gap-1.5 rounded-full bg-danger px-4 text-[0.85rem] font-extrabold text-white shadow-[0_4px_0_#8e1c1c] active:translate-y-0.5" aria-label="혹시 사기를 당했어요? 지금 도움 받기">
          <Siren size={22} weight="fill" /> 도와줘요
        </Link>}
        <button onClick={() => say(lastSpeech || "꿈결 안심 마을이에요.")} className="grid size-12 place-items-center rounded-full bg-white ring-1 ring-line shadow-card" aria-label="안내 다시 듣기">
          <SpeakerHigh size={24} weight="fill" className="text-coral" />
        </button>
      </header>

      <AnimatePresence mode="wait">
        <motion.main key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="flex-1 px-4 pb-36 pt-4">
          <Outlet />
        </motion.main>
      </AnimatePresence>

      <nav ref={nav} aria-label="주 메뉴" className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[560px] border-t border-line/70 bg-white/90 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl">
        <ul className="grid grid-cols-5">
          {TABS.map(({ to, label, icon: I, also }) => (
            <li key={to}>
              <NavLink to={to} end={to === "/"} className="relative flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl">
                {({ isActive: own }) => { const isActive = own || !!also?.some(p => loc.pathname.startsWith(p)); return (<>
                  {isActive && <motion.span layoutId="tabpill" className="absolute inset-x-1 inset-y-0 rounded-2xl bg-coral-soft" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <I size={30} weight={isActive ? "fill" : "regular"} className={cn("relative", isActive ? "text-coral" : "text-sub")} />
                  <span className={cn("relative text-[0.82rem] font-extrabold", isActive ? "text-coral" : "text-sub")}>{label}</span>
                </>); }}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
