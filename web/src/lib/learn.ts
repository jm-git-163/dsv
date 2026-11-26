// 배움 교실 데이터(/api/learn = data/lessons.json)와 학습 기록. 기록은 기존 앱과 같은 키(learn.done·device)를 써서 두 화면이 이어진다.
import { useEffect, useState } from "react";
import { DeviceMobile, Storefront, ShieldCheck, Sparkle, FirstAidKit, type Icon } from "@phosphor-icons/react";
import type { Tone } from "@/components/IconTile";
import { store, ymd } from "./store";
import { addStar, markDaily } from "./progress";
import { classic } from "./classic";

export type LStep = { t: string; d: string; galaxy?: string; iphone?: string };
export type Quiz = { q: string; o: string[]; a: number; why: string };
export type Lesson = { title: string; goal: string; minutes: number; steps: LStep[]; safety: string[]; quiz: Quiz[]; source: string; date: string; practice?: string | null; note?: string };
export type Course = { id: string; title: string; icon: string; tile: string; desc: string; lessons: string[] };
export type Learn = { version: string; review_by: string; courses: Course[]; lessons: Record<string, Lesson> };

let cache: Promise<Learn> | null = null;
const load = () => (cache ??= fetch("/api/learn").then(r => { if (!r.ok) throw new Error(`${r.status}`); return r.json() as Promise<Learn>; })
  .catch(e => { cache = null; throw e; }));
export function useLearn() {
  const [d, setD] = useState<Learn | null>(null), [err, setErr] = useState(false);
  useEffect(() => { load().then(setD).catch(() => setErr(true)); }, []);
  return { d, err };
}

export const doneMap = (): Record<string, string> => store.get<{ done: Record<string, string> }>("learn", { done: {} }).done ?? {};
// 강의를 마치면: 처음이면 날짜를 남기고 별 1개, 오늘의 '배우기' 도장은 늘(기존 앱과 같은 규칙). 처음이었는지를 돌려준다.
export function finishLesson(id: string): boolean {
  const st = store.get<{ done: Record<string, string> }>("learn", { done: {} }); st.done ??= {};
  const first = !st.done[id];
  if (first) { st.done[id] = ymd(); store.set("learn", st); addStar(1); }
  markDaily("learn");
  return first;
}

export const COURSE_LOOK: Record<string, [Icon, Tone]> = {
  "device-mobile": [DeviceMobile, "sky"], storefront: [Storefront, "coral"], "shield-check": [ShieldCheck, "violet"], sparkle: [Sparkle, "ink"], "first-aid-kit": [FirstAidKit, "teal"],
};
export const look = (c: Course): [Icon, Tone] => COURSE_LOOK[c.icon] ?? [Sparkle, "violet"];

// 강의의 '직접 해 보기' → React로 옮긴 연습은 새 화면, 아직이면 기존 화면 바로가기(정해진 값만: data/lessons.json practice)
export function practiceTo(p: string): string {
  const i = p.indexOf(":"), k = i < 0 ? p : p.slice(0, i), a = i < 0 ? "" : p.slice(i + 1);
  if (k === "kiosk") return "/kiosk/play";
  if (k === "bank") return "/bank";
  if (k === "hospital") return "/hospital";
  if (k === "smish") return "/smish";
  if (k === "taxi") return "/taxi";
  if (k === "sos") return "/sos";
  if (k === "guard") return "/guard";
  if (k === "health") return "/health";
  if (k === "benefit") return "/benefit";
  if (k === "ask" && !a) return "/assistant/chat";
  if (k === "scam") return a ? `/scam/play?s=${encodeURIComponent(a)}` : "/scam/play";
  return classic(p);
}
