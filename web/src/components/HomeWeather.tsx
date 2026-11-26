// 홈 맨 위 '오늘 날씨' 한 줄(v30, 사용성 검토 ★2) — 매일 앱을 열 이유. 건강·날씨 화면과 같은 자료(open-meteo + 기상청·환경부 기준 /api/health/today)를 쓴다.
// 사는 곳을 아직 안 골랐으면 고르러 가는 한 줄만. 누르면 건강·날씨 화면.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CaretRight, MapPin } from "@phosphor-icons/react";
import { store } from "@/lib/store";
import { weather, wxAlerts, wxIcon, placeLabel, type Wx } from "@/lib/weather";

export function HomeWeather() {
  const city = store.get("city", "");
  const [wx, setWx] = useState<Wx | null | undefined>(undefined), [tip, setTip] = useState("");
  useEffect(() => {
    if (!city) return;
    weather(city).then(v => {
      setWx(v); if (!v) return;
      fetch("/api/health/today").then(r => r.json()).then(H => { const al = wxAlerts(v, H.weather_rules); setTip(al.length ? al[0][1] : ""); }).catch(() => { });
    });
  }, [city]);
  const box = "flex min-h-[64px] items-center gap-3 rounded-2xl bg-white px-4 py-2 shadow-card ring-1 ring-line/70";
  if (!city) return (
    <Link to="/health" className={box} data-testid="home-weather"><MapPin size={26} weight="fill" className="shrink-0 text-sky" />
      <span className="flex-1 text-[1rem] font-extrabold">오늘 날씨 보기 <small className="block text-[0.85rem] font-semibold text-sub">사는 곳을 한 번 고르면 매일 여기 나와요</small></span><CaretRight size={20} weight="bold" className="text-sub/70" /></Link>);
  return (
    <Link to="/health" className={box} data-testid="home-weather">
      <span className="text-[1.8rem] leading-none">{wx ? wxIcon(wx.code) : "⛅"}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[1.05rem] font-extrabold">{wx ? `${Math.round(wx.temp)}℃ · 체감 ${Math.round(wx.feel)}℃` : wx === null ? "날씨를 불러오지 못했어요" : "날씨 불러오는 중…"}<small className="ml-2 text-[0.85rem] font-bold text-sub">{placeLabel(city)}</small></b>
        {tip && <small className="block truncate text-[0.88rem] font-bold text-coral">{tip}</small>}
      </span><CaretRight size={20} weight="bold" className="text-sub/70" />
    </Link>);
}
