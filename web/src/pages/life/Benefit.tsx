import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { MapPin, PhoneCall, GlobeHemisphereWest, SpeakerHigh, CaretDown, Warning, ListBullets, Lightbulb, Wallet, Storefront, FirstAidKit, GraduationCap, ChatCircleText, ShieldCheck, type Icon } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { WelfareLatest } from "@/components/WelfareLatest";

// 어르신 혜택·정보(AC-P2) — 기존 앱 publicInfo()와 같은 자료(/api/public)·같은 기록(pubf). '나에게 해당' 고르면 맞는 것부터, 숫자·기간은 출처·확인일과 함께.
// 기간이 지난 정보는 '예전 기준'·'올해 신청 끝'을 붙인다(서버가 판단). 주민센터는 지도 검색으로만 연결하고 위치를 저장하지 않는다.
type Item = { id: string; cat: string; title: string; summary: string; who: string; how: string[]; phones: [string, string][]; links: [string, string][]; source: string; checked: string; tags: string[]; stale: boolean; closed: boolean };
type Pub = { version: string; review_by: string; cats: [string, string, string, string][]; filters: [string, string][]; items: Item[]; docs: [string, string, string][]; note: string };
const CAT_ICON: Record<string, Icon> = { wallet: Wallet, storefront: Storefront, "first-aid-kit": FirstAidKit, "graduation-cap": GraduationCap, "chat-circle-text": ChatCircleText, "shield-check": ShieldCheck };
const PHONE_OK = /^[0-9-]{3,13}$/;

export default function Benefit() {
  const loc = useLocation(), openId = (loc.state as { open?: string } | null)?.open ?? null;
  const [P, setP] = useState<Pub | null>(null), [cat, setCat] = useState("all"), [mine, setMine] = useState<Set<string>>(new Set(store.get<string[]>("pubf", []))), [open, setOpen] = useState<string | null>(openId);
  const opened = useRef<HTMLDivElement>(null);
  useEffect(() => { fetch("/api/public").then(r => r.json()).then(setP).catch(() => setP(null));
    say(mine.size ? "나에게 해당할 수 있는 혜택부터 보여 드려요. 제목을 누르면 자세히 나와요." : "받을 수 있는 혜택을 찾아볼까요? 나에게 해당하는 것을 먼저 눌러 주세요."); }, []);
  useEffect(() => { if (P && openId) requestAnimationFrame(() => opened.current?.scrollIntoView({ block: "start" })); }, [P]);
  if (!P) return <div className="grid min-h-[50vh] place-items-center"><img src="/static/icons/mascot_think.png" alt="불러오는 중" className="size-20 animate-bounce" /></div>;
  const match = (it: Item) => it.tags.includes("all") || it.tags.some(t => mine.has(t) || (t === "age60" && mine.has("age65")) || (t === "lowincome" && (mine.has("pension_recv") || mine.has("recipient"))));
  let list = P.items.filter(it => cat === "all" || it.cat === cat);
  if (mine.size) list = [...list.filter(match), ...list.filter(it => !match(it))];
  const toggleF = (k: string) => { const n = new Set(mine); n.has(k) ? n.delete(k) : n.add(k); store.set("pubf", [...n]); setMine(n); sfx("press"); };
  // 조건·분류를 눌러도 결과 목록은 한참 아래에서 바뀌어 안 보였다(2026-11-29 시연) → 고른 결과 수를 바로 밑에 보여 주고, 분류를 고르면 목록으로 내려 준다
  const hits = mine.size ? list.filter(it => match(it) && !it.tags.includes("all")).length : 0;
  const toList = () => requestAnimationFrame(() => { const el = document.querySelector<HTMLElement>("[data-testid=benefit-list]"); if (!el) return;
    const top = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 0) + 8; scrollBy({ top: el.getBoundingClientRect().top - top - 60, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  const mapQ = encodeURIComponent("행정복지센터");
  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden">
        <img src="/static/scenes/benefit.jpg" alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white"><p className="text-[1.4rem] font-extrabold">받을 수 있는 혜택 찾기</p><p className="text-[0.92rem] font-semibold text-white/90">연금·생활비·일자리·돌봄·배움·상담을 한곳에 모았어요</p></div>
      </Card>
      <Card className="space-y-3 p-4">
        <p className="flex items-start gap-2"><MapPin size={24} weight="fill" className="mt-0.5 shrink-0 text-teal" /><span><b className="block text-[1.02rem] font-extrabold">우리 동네 주민센터(행정복지센터)</b><small className="text-[0.85rem] font-semibold text-sub">주소·전화는 지도 앱이 최신으로 알려 줘요. 내 위치는 이 앱에 저장되지 않아요.</small></span></p>
        <div className="grid grid-cols-2 gap-2">
          <a href={`https://map.kakao.com/link/search/${mapQ}`} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-1 rounded-xl bg-paper text-[0.92rem] font-extrabold ring-1 ring-line"><MapPin size={18} weight="fill" />카카오맵에서 찾기</a>
          <a href={`https://map.naver.com/p/search/${mapQ}`} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-1 rounded-xl bg-paper text-[0.92rem] font-extrabold ring-1 ring-line"><MapPin size={18} weight="fill" />네이버지도에서 찾기</a>
        </div>
      </Card>
      <p className="px-1 text-[0.95rem] font-extrabold">나에게 해당하는 것을 눌러 주세요(여러 개 가능)</p>
      <div className="flex flex-wrap gap-2" data-testid="filters">{P.filters.map(([k, t]) => (
        <button key={k} aria-pressed={mine.has(k)} data-f={k} onClick={() => toggleF(k)} className={cn("min-h-12 rounded-full px-4 text-[0.95rem] font-extrabold ring-1", mine.has(k) ? "bg-teal text-white ring-teal" : "bg-white ring-line")}>{mine.has(k) ? "✓ " : ""}{t}</button>))}</div>
      {mine.size > 0 && <button onClick={() => { sfx("press"); toList(); }} data-testid="benefit-hits" aria-live="polite"
        className="sticky bottom-[calc(var(--nav,95px)+8px)] z-20 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-teal-soft px-4 text-[1rem] font-extrabold text-[#0a524c] shadow-lift ring-1 ring-teal/30">
        나에게 해당할 수 있는 혜택 {hits}개 · 바로 보기 ↓</button>}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button aria-pressed={cat === "all"} onClick={() => { setCat("all"); toList(); }} className={cn("min-h-12 shrink-0 rounded-full px-4 text-[0.92rem] font-extrabold ring-1", cat === "all" ? "bg-ink text-white ring-ink" : "bg-white ring-line")}>전체</button>
        {P.cats.map(([k, t, ic]) => { const I = CAT_ICON[ic] ?? ListBullets; return (
          <button key={k} aria-pressed={cat === k} data-cat={k} onClick={() => { setCat(k); toList(); }} className={cn("flex min-h-12 shrink-0 items-center gap-1 rounded-full px-4 text-[0.92rem] font-extrabold ring-1", cat === k ? "bg-ink text-white ring-ink" : "bg-white ring-line")}><I size={18} weight="fill" />{t}</button>); })}
      </div>
      <div className="space-y-2" data-testid="benefit-list">
        {list.map(it => { const hit = mine.size > 0 && match(it) && !it.tags.includes("all"), isOpen = open === it.id;
          return (
            <Card key={it.id} ref={it.id === openId ? opened : undefined} data-item={it.id} className={cn("scroll-mt-24 overflow-hidden", hit && "ring-2 ring-teal/60")}>
              <button aria-expanded={isOpen} onClick={() => { setOpen(isOpen ? null : it.id); sfx("press"); }} className="flex min-h-[76px] w-full items-center gap-3 px-4 py-3 text-left">
                <span className="min-w-0 flex-1"><b className="flex flex-wrap items-center gap-1.5 text-[1.05rem] font-extrabold">{it.title}
                  {it.closed && <span className="rounded-full bg-[#5f6580] px-2 py-0.5 text-[0.7rem] font-extrabold text-white">올해 신청 끝</span>}
                  {hit && <span className="rounded-full bg-teal px-2 py-0.5 text-[0.7rem] font-extrabold text-white">나에게 해당할 수 있어요</span>}</b>
                  <small className="text-[0.86rem] font-semibold leading-snug text-sub">{it.summary}</small></span>
                <CaretDown size={22} weight="bold" className={cn("shrink-0 text-sub transition-transform", isOpen && "rotate-180")} />
              </button>
              {isOpen && <div className="space-y-3 border-t border-line/70 px-4 pb-4 pt-3">
                {it.stale && <p className="flex items-start gap-2 rounded-xl bg-honey-soft p-3 text-[0.92rem] font-semibold text-[#6b4600]"><Warning size={20} weight="fill" className="shrink-0" /><span><b>예전 기준 정보예요.</b> 금액·기간이 바뀌었을 수 있어요. 신청 전에 아래 번호로 꼭 확인하세요.</span></p>}
                <p className="text-[1rem] font-semibold leading-relaxed"><b className="mr-1 font-extrabold text-teal">누가</b>{it.who}</p>
                <ol className="list-decimal space-y-1 pl-5 text-[0.98rem] font-semibold leading-relaxed">{it.how.map(h => <li key={h}>{h}</li>)}</ol>
                <div className="grid gap-2">
                  {it.phones.filter(([, n]) => PHONE_OK.test(n)).map(([n, num]) => <a key={num} href={`tel:${num}`} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-teal text-[0.98rem] font-extrabold text-white"><PhoneCall size={20} weight="fill" />{n} {num}</a>)}
                  {it.links.map(([n, u]) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-white text-[0.98rem] font-extrabold ring-1 ring-line"><GlobeHemisphereWest size={20} weight="fill" />{n}</a>)}
                </div>
                <button onClick={() => say(`${it.title}. ${it.summary} 대상은 ${it.who} 방법. ${it.how.join(". ")}`)} className="flex min-h-12 w-full items-center justify-center gap-1.5 rounded-xl bg-paper text-[0.95rem] font-extrabold ring-1 ring-line"><SpeakerHigh size={20} weight="fill" className="text-coral" />읽어 주세요</button>
                <p className="text-[0.8rem] font-semibold text-sub">출처: {it.source} · 확인 {it.checked}</p>
              </div>}
            </Card>); })}
      </div>
      {/* v30: 공공데이터포털 공식 API로 매일 자동 수집한 복지로 목록(키가 있을 때만 보임) */}
      <WelfareLatest />
      <SectionTitle title="📚 공식 안내서·교재(원문 보기)" />
      <Card className="divide-y divide-line/70 overflow-hidden">{P.docs.map(([t, by, u]) => (
        <a key={t} href={encodeURI(u)} target="_blank" rel="noopener noreferrer" className="flex min-h-[72px] items-center gap-3 px-4 py-3"><ListBullets size={26} weight="fill" className="shrink-0 text-violet" /><span><b className="block text-[0.98rem] font-extrabold leading-snug">{t}</b><small className="text-[0.82rem] font-semibold text-sub">{by}</small></span></a>))}</Card>
      <p className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 text-[0.95rem] font-semibold leading-relaxed text-[#6b4600]"><Lightbulb size={22} weight="fill" className="mt-0.5 shrink-0" /><span>{P.note} 잘 모르겠으면 <b>129(보건복지상담)</b>에 물어보세요.</span></p>
      <p className="px-1 text-[0.8rem] font-semibold text-sub">자료 기준일 {P.version} · 다음 점검 {P.review_by}</p>
    </div>
  );
}
