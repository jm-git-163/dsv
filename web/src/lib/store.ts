// 기존 앱과 같은 주소(같은 출처)라서 localStorage를 함께 쓴다 → 별·도장·반려동물이 두 앱에서 이어진다.
export const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v === null ? d : (JSON.parse(v) as T); } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 공간 부족·사생활 모드 */ } },
};
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function daily() {
  const t = ymd(), d = store.get<{ date: string; tasks: Record<string, boolean>; stamps: string[] }>("daily", { date: t, tasks: {}, stamps: [] });
  if (d.date !== t) return { date: t, tasks: {}, stamps: d.stamps || [] };
  return { ...d, stamps: d.stamps || [] };
}
export const stars = () => +store.get("stars", 0) || 0;
