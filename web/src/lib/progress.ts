// 별·도장·완료 횟수 — 기존 앱(static/app.js)과 같은 키·규칙을 쓴다(두 화면이 기록을 함께 씀).
import { store, daily, stars } from "./store";
export const addStar = (n: number) => store.set("stars", stars() + n);
export const bump = (k: string) => store.set("done_" + k, +store.get("done_" + k, 0) + 1);
export function markDaily(k: "learn" | "practice" | "pet") {
  const d = daily(); if (d.tasks[k]) return;
  d.tasks[k] = true;
  // v30(사용성 검토): 3가지를 다 해야 찍히던 도장 → 하나만 해도 찍힘(매일 조금이라도 열면 칭찬)
  if (!d.stamps.includes(d.date)) d.stamps.push(d.date);
  store.set("daily", d);
}
export async function post<T = any>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}
