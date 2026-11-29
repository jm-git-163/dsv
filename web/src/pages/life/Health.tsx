import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { NavigationArrow, FirstAidKit, Lightbulb, Fire, Snowflake, Warning, CheckCircle, Trophy } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { useToast } from "@/components/Toast";
import { CITIES, GEO, placeLabel, locateMe, weather, wxAlerts, wxIcon, type Wx } from "@/lib/weather";
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { cn } from "@/lib/utils";

// 오늘의 건강·안전(AC-W1·W2·W3·AC-G1) — 기존 앱 health()와 같은 자료(/api/health/today)·같은 날씨 기준. 위치는 날씨 찾는 데만 쓰고 서버로 보내지 않는다.
type Health = { term?: { name: string; meaning: string; next?: { name: string; days: number } }; tips: [string, string, string][];
  vaccines: { name: string; who: string; from: string; to: string; detail: string; source: string }[];
  weather_rules: Parameters<typeof wxAlerts>[1] & { sources: string }; air_note: string; data_version: string; stale: boolean };

export default function HealthPage() {
  const picked = useRef(false);   // 사람이 방금 고름 → 날씨가 오면 보이게 내려 줌
  const [H, setH] = useState<Health | null>(null), [city, setCity] = useState(store.get("city", "")), [wx, setWx] = useState<Wx | null | undefined>(undefined), [locating, setLocating] = useState(false);
  const [toastNode, toast] = useToast(4500);
  useEffect(() => { fetch("/api/health/today").then(r => r.json()).then(setH).catch(() => setH(null)); }, []);
  // v30: 위치를 이미 허락해 두었으면 버튼을 누르지 않아도 저절로 찾는다(허락 창은 띄우지 않음). 한 번 찾은 곳은 기억(city 키).
  useEffect(() => {
    if (store.get("city", "")) return;
    navigator.permissions?.query({ name: "geolocation" as PermissionName }).then(p => {
      if (p.state !== "granted") return;
      setLocating(true); locateMe().then(ok => { setLocating(false); if (ok) setCity(store.get("city", "")); });
    }).catch(() => { });
  }, []);
  useEffect(() => {
    if (!H) return;
    if (!city) { setWx(undefined); say(`오늘은 절기 ${H.term?.name}이에요. '지금 내 위치로 알려 주세요'를 누르면 계신 곳 날씨에 맞춰 알려 드려요.`); return; }
    setWx(undefined);
    weather(city).then(v => { setWx(v); if (picked.current) { picked.current = false; showWx(); } const al = wxAlerts(v, H.weather_rules);
      say(v ? `${placeLabel(city)} 지금 ${Math.round(v.temp)}도, 체감 ${Math.round(v.feel)}도예요. ${al.map(a => a[1] + ". " + a[2]).join(" ")}` : "날씨를 불러오지 못했어요."); });
  }, [H, city]);
  if (!H) return <div className="grid min-h-[50vh] place-items-center"><img src="/static/icons/mascot_think.png" alt="불러오는 중" className="size-20 animate-bounce" /></div>;
  // 도시를 눌러도 날씨 칸이 아래에 떠서 안 보였다(2026-11-29 시연) → 고르면 날씨 칸이 보이게 내려 준다
  const showWx = () => setTimeout(() => { const el = document.querySelector<HTMLElement>("[data-testid=wx-box]"); if (!el) return;
    const r = el.getBoundingClientRect(), nav = document.querySelector("nav[aria-label='주 메뉴']")?.getBoundingClientRect().top ?? innerHeight;
    const top = (document.querySelector("header")?.getBoundingClientRect().bottom ?? 0) + 8;
    if (r.bottom > nav - 8) scrollBy({ top: Math.min(r.bottom - nav + 16, r.top - top), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, 350);
  const pickCity = (c: string) => { store.set("city", c); setCity(c); picked.current = true; showWx(); };
  const geo = async () => { setLocating(true); const ok = await locateMe(); setLocating(false);
    picked.current = true;
    if (!ok) toast("위치를 알 수 없었어요. 휴대폰 위치 기능이 켜져 있는지 확인하거나 도시를 골라 주세요."); setCity(store.get("city", "")); };
  const al = wx ? wxAlerts(wx, H.weather_rules) : [];
  return (
    <div className="space-y-4">
      {toastNode}
      <Card className="relative overflow-hidden">
        <img src="/static/scenes/health.jpg" alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white"><p className="text-[1.4rem] font-extrabold">{H.term?.name} · {H.term?.meaning}</p>
          {H.term?.next && <p className="text-[0.92rem] font-semibold text-white/90">다음 절기 {H.term.next.name}까지 {H.term.next.days}일</p>}</div>
      </Card>
      <SectionTitle title="내 위치 날씨·미세먼지" />
      <button onClick={geo} data-testid="geo-btn" className={cn("flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl text-[1.05rem] font-extrabold", city === GEO ? "bg-sky-soft text-sky ring-2 ring-sky" : "bg-sky text-white")}>
        <NavigationArrow size={24} weight="fill" />{locating ? "위치 찾는 중… (허용을 눌러 주세요)" : city === GEO ? `${placeLabel(city)} · 다시 찾기` : "지금 내 위치로 알려 주세요"}</button>
      <p className="px-1 text-[0.85rem] font-semibold text-sub">위치는 날씨를 찾는 데만 쓰고 서버에 보내지 않아요. 위치를 허용하지 않으려면 아래에서 도시를 골라 주세요.</p>
      <div className="grid grid-cols-4 gap-1.5">{Object.keys(CITIES).map(c => (
        <button key={c} aria-pressed={c === city} data-city={c} onClick={() => pickCity(c)} className={cn("min-h-12 rounded-xl text-[0.92rem] font-extrabold ring-1", c === city ? "bg-sky text-white ring-sky" : "bg-white ring-line")}>{c}</button>))}</div>
      <div data-testid="wx-box">
        {!city ? <Card className="p-5 text-center text-[0.98rem] font-bold text-sub">사는 곳을 고르면 오늘 날씨에 맞춰 알려 드려요</Card>
          : wx === undefined ? <Card className="animate-pulse p-5 text-center font-bold text-sub">날씨 불러오는 중…</Card>
          : wx === null ? <p className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 font-semibold text-[#6b4600]"><Warning size={22} weight="fill" className="shrink-0" />지금은 날씨를 불러오지 못했어요. 인터넷 연결을 확인하거나 기상청 날씨누리를 확인하세요.</p>
          : <div className="space-y-2">
              <Card className="p-5"><p className="text-[2rem] font-extrabold">{wxIcon(wx.code)} {Math.round(wx.temp)}℃ <span className="text-[1rem] font-bold text-sub">{placeLabel(city)}</span></p>
                <p className="text-[0.95rem] font-semibold text-ink-2">체감 {Math.round(wx.feel)}℃ · 최저 {Math.round(wx.min)}℃ / 최고 {Math.round(wx.max)}℃{wx.pm10 != null && ` · 미세먼지 ${Math.round(wx.pm10)} · 초미세 ${Math.round(wx.pm25 ?? 0)}㎍/㎥`}</p></Card>
              {al.length ? al.map(([k, h, d]) => (
                <p key={h} data-alert={k} className="flex items-start gap-2 rounded-2xl bg-coral-soft p-4 text-[1rem] font-semibold text-[#8e2a14]">{k === "heat" ? <Fire size={24} weight="fill" className="shrink-0" /> : k === "cold" ? <Snowflake size={24} weight="fill" className="shrink-0" /> : <Warning size={24} weight="fill" className="shrink-0" />}<span><b>{h}</b> {d}</span></p>))
                : <p className="flex items-start gap-2 rounded-2xl bg-teal-soft p-4 font-semibold text-[#0a524c]"><CheckCircle size={22} weight="fill" className="shrink-0" />오늘은 날씨로 인한 특별한 주의는 없어요(예측값 기준).</p>}
            </div>}
      </div>
      {H.vaccines.length > 0 && <>
        <SectionTitle title="💉 지금 맞을 수 있는 무료 접종" />
        <div className="space-y-2" data-testid="vaccines">{H.vaccines.map(v => (
          <Card key={v.name} className="flex items-start gap-3 p-4"><FirstAidKit size={28} weight="fill" className="mt-0.5 shrink-0 text-teal" />
            <span><b className="block text-[1.02rem] font-extrabold">{v.name} ({v.who})</b><span className="text-[0.95rem] font-semibold">{v.from} ~ {v.to}</span><small className="mt-0.5 block text-[0.82rem] font-semibold text-sub">{v.detail} · {v.source}</small></span></Card>))}</div>
        <p className="px-1 text-[0.82rem] font-semibold text-sub">주소지와 관계없이 가까운 위탁의료기관·보건소. 문의 질병관리청 1339</p></>}
      <SectionTitle title="🍂 요즘 철 건강 수칙" />
      <div className="space-y-2">{H.tips.map(([t, d, s]) => (
        <Card key={t} className="flex items-start gap-3 p-4"><Lightbulb size={26} weight="fill" className="mt-0.5 shrink-0 text-honey" />
          <span><b className="text-[1.02rem] font-extrabold">{t}</b> — <span className="text-[0.98rem] font-semibold">{d}</span><small className="mt-0.5 block text-[0.8rem] font-semibold text-sub">{s}</small></span></Card>))}</div>
      <Link to="/classroom/health" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white text-[1.02rem] font-extrabold shadow-card ring-1 ring-line"><Trophy size={22} weight="fill" className="text-violet" />건강·안전 강의 듣기</Link>
      <p className="px-1 text-[0.8rem] font-semibold leading-relaxed text-sub">{H.air_note} · 기준: {H.weather_rules.sources} · 자료 {H.data_version}{H.stale && " · ⚠ 점검 기한이 지났어요. 최신 공식 안내를 함께 확인하세요"}</p>
    </div>
  );
}
