// 반려동물 상태 — 기존 앱(static/app.js petState)과 같은 키(pet)·같은 규칙. 옛 저장값·깨진 값도 안전하게 채운다(AC-PA).
import { store, ymd } from "./store";
export type Pet = { kind?: string; name: string; hunger: number; joy: number; energy: number; t: number; days: string[]; newDay?: boolean;
  wear: Record<string, string>; closet: string[]; learned: string[]; word?: string; outfit?: string };
// v30 옷장: 옷 입은 그림 한 벌을 통째로 바꿔 끼운다(static/pets/cut/<종>-<옷>_<자세>.webp, tools/build_pet_cuts.py)
export const OUTFIT_IDS = ["hanbok", "winter"] as const;
const KEY = "pet";
export function petState(): Pet {
  const now = Date.now(), d: Pet = { hunger: 70, joy: 70, energy: 80, t: now, days: [], name: "복실이", wear: {}, closet: [], learned: [] };
  const raw = store.get<unknown>(KEY, d), p = { ...d, ...(raw && typeof raw === "object" ? raw as Partial<Pet> : {}) } as Pet;
  for (const k of ["hunger", "joy", "energy", "t"] as const) p[k] = Number.isFinite(+p[k]) ? +p[k] : d[k];
  if (!Array.isArray(p.days)) p.days = [];
  if (!p.wear || typeof p.wear !== "object") p.wear = {};
  if (!Array.isArray(p.closet)) p.closet = [];
  if (!Array.isArray(p.learned)) p.learned = [];
  if (!OUTFIT_IDS.includes(p.outfit as never)) delete p.outfit;
  if (typeof p.name !== "string" || !p.name) p.name = d.name;
  const h = (now - p.t) / 36e5;                    // 시간이 지나면 배고프고 심심해져요(하루에 천천히)
  p.hunger = Math.max(0, p.hunger - h * 3); p.joy = Math.max(0, p.joy - h * 2); p.energy = Math.min(100, p.energy + h * 5); p.t = now;
  const today = new Date().toISOString().slice(0, 10);   // 기존 앱과 같은 날짜 방식(함께한 날 기록이 두 화면에서 이어지게)
  if (!p.days.includes(today)) { p.days = [...p.days.slice(-29), today]; p.newDay = true; } else p.newDay = false;
  store.set(KEY, p); return p;
}
export const savePet = (p: Pet) => store.set(KEY, p);
export const hasPet = () => { const r = store.get<unknown>(KEY, null); return !!(r && typeof r === "object" && (r as Pet).kind); };
export const dressed = (p: Pet) => Object.values(p.wear || {}).some(Boolean);
export function streakOf(p: Pet) { let n = 0; const d = new Date(); for (;;) { const k = d.toISOString().slice(0, 10); if (p.days.includes(k)) { n++; d.setDate(d.getDate() - 1); } else break; } return n; }
export const moodOf = (p: Pet) => (p.energy < 25 ? "sleepy" : p.hunger < 30 ? "hungry" : p.joy > 80 ? "love" : "happy");
// 이번 주 걷기 기록(기존 앱 moveState와 같은 키·주 시작=월요일)
export function weekKey(d = new Date()) { const t = new Date(d); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return ymd(t); }
export function moveState(): { week: string; walk: number; stretchDays: string[] } {
  const s = store.get<{ week?: string; walk?: number; stretchDays?: string[] }>("move", {});
  return s.week !== weekKey() ? { week: weekKey(), walk: 0, stretchDays: [] } : { week: s.week, walk: +(s.walk ?? 0) || 0, stretchDays: s.stretchDays ?? [] };
}
