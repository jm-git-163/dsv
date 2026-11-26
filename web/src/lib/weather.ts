// 날씨·미세먼지(AC-W3·AC-G1) — 기존 앱과 같은 방식: 브라우저가 Open-Meteo에서 직접 받는다(위치는 서버로 보내지 않음), 30분 저장, 같은 키(city·geo·wx_*).
import { store } from "./store";
export const CITIES: Record<string, [number, number]> = { "서울": [37.5665, 126.978], "부산": [35.1796, 129.0756], "대구": [35.8714, 128.6014], "인천": [37.4563, 126.7052], "광주": [35.1595, 126.8526], "대전": [36.3504, 127.3845], "울산": [35.5384, 129.3114], "세종": [36.48, 127.289], "수원": [37.2636, 127.0286], "춘천": [37.8813, 127.7298], "강릉": [37.7519, 128.8761], "청주": [36.6424, 127.489], "전주": [35.8242, 127.148], "포항": [36.019, 129.3435], "창원": [35.2281, 128.6811], "제주": [33.4996, 126.5312] };
export const GEO = "__geo";
export type Wx = { temp: number; feel: number; code: number; feelMax: number; min: number; max: number; pm10: number | null; pm25: number | null };
type Rules = { heat: [number, string, string][]; cold: [number, string, string][]; pm10: [number, string, string][]; pm25: [number, string, string][] };
export const nearestCity = (lat: number, lon: number) => Object.entries(CITIES).sort((a, b) => Math.hypot(a[1][0] - lat, a[1][1] - lon) - Math.hypot(b[1][0] - lat, b[1][1] - lon))[0][0];
export function placeLabel(city: string) { if (city !== GEO) return city; const g = store.get<{ lat: number; lon: number } | null>("geo", null); return g ? `내 위치(${nearestCity(g.lat, g.lon)} 근처)` : "내 위치"; }
export function locateMe(): Promise<boolean> {
  return new Promise(res => {
    if (!navigator.geolocation) return res(false);
    navigator.geolocation.getCurrentPosition(pos => { store.set("geo", { lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3), t: Date.now() }); store.set("city", GEO); res(true); },
      () => res(false), { enableHighAccuracy: false, timeout: 10000, maximumAge: 30 * 60e3 });
  });
}
export async function weather(city: string): Promise<Wx | null> {
  const g = store.get<{ lat: number; lon: number } | null>("geo", null), c = city === GEO ? (g && [g.lat, g.lon]) : CITIES[city]; if (!c) return null;
  const key = "wx_" + (city === GEO ? `${c[0]},${c[1]}` : city), cached = store.get<{ t: number; v: Wx } | null>(key, null);
  if (cached && Date.now() - cached.t < 30 * 60e3) return cached.v;
  const to = (ms: number) => { const a = new AbortController(); setTimeout(() => a.abort(), ms); return a.signal; };
  try {
    const [f, a] = await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c[0]}&longitude=${c[1]}&current=temperature_2m,apparent_temperature,weather_code&daily=apparent_temperature_max,temperature_2m_min,temperature_2m_max&timezone=Asia%2FSeoul&forecast_days=1`, { signal: to(6000) }).then(r => r.json()),
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${c[0]}&longitude=${c[1]}&current=pm10,pm2_5&timezone=Asia%2FSeoul`, { signal: to(6000) }).then(r => r.json()).catch(() => null)]);
    const v: Wx = { temp: f.current.temperature_2m, feel: f.current.apparent_temperature, code: f.current.weather_code, feelMax: f.daily.apparent_temperature_max[0], min: f.daily.temperature_2m_min[0], max: f.daily.temperature_2m_max[0], pm10: a?.current?.pm10 ?? null, pm25: a?.current?.pm2_5 ?? null };
    store.set(key, { t: Date.now(), v }); return v;
  } catch { return null; }
}
// 기상청 특보 기준·환경부 미세먼지 등급(서버 /api/health/today 의 weather_rules)으로 경고 고르기: [종류, 제목, 할 일]
export function wxAlerts(v: Wx | null, R: Rules): ["heat" | "cold" | "dust", string, string][] {
  if (!v) return [];
  const out: ["heat" | "cold" | "dust", string, string][] = [], pick = (arr: [number, string, string][], val: number, cmp: (x: number, t: number) => boolean) => arr.find(([th]) => cmp(val, th));
  const h = pick(R.heat, v.feelMax, (x, t) => x >= t); if (h) out.push(["heat", h[1], h[2]]);
  const c = pick(R.cold, v.min, (x, t) => x <= t); if (c) out.push(["cold", c[1], c[2]]);
  const p1 = v.pm10 != null && pick(R.pm10, v.pm10, (x, t) => x >= t); if (p1) out.push(["dust", p1[1], p1[2]]);
  const p2 = v.pm25 != null && pick(R.pm25, v.pm25, (x, t) => x >= t); if (p2) out.push(["dust", p2[1], p2[2]]);
  return out;
}
export const wxIcon = (c: number) => c === 0 ? "☀️" : c <= 3 ? "⛅" : c <= 48 ? "🌫️" : c <= 67 ? "🌧️" : c <= 77 ? "❄️" : c <= 82 ? "🌦️" : "⛈️";
