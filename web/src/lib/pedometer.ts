// 만보기(v30) — 버튼 없이, 앱이 켜져 있는 동안 휴대폰 가속도 센서(devicemotion)로 걸음을 저절로 센다(사용자 요구 2026-11-26: 캐시워크처럼 걸음 수).
// 한계(정직하게): 웹앱은 삼성 헬스·아이폰 건강 앱의 하루 걸음이나 백그라운드 센서를 읽을 수 없다(네이티브 앱 전용).
// 그래서 '앱이 열려 있는 동안'만 센다. 하루 종일 세려면 안드로이드 앱으로 감싸 걸음 센서(TYPE_STEP_COUNTER)·Health Connect 를 써야 한다.
// 아이폰은 브라우저 규칙상 처음 한 번 '걸음 세기 켜기'를 눌러 허락해야 한다(그 외에는 누를 것 없음).
import { useEffect, useState } from "react";
import { store, ymd } from "./store";

/** 가속도 크기(중력 포함, m/s²)의 봉우리로 걸음을 센다.
 *  폰을 만지작거리는 흔들림을 걸음으로 세지 않도록, 0.3~2초 간격 봉우리가 4번 이어져야 '걷는 중'으로 보고 그때부터 센다. */
export class StepDetector {
  private avg = 9.8; private smooth = 9.8; private above = false;
  private last = -1e9; private run = 0;
  steps = 0;
  /** 새로 확정된 걸음 수를 돌려준다(보통 0 또는 1, 걷기 시작이 확정되는 순간에는 4) */
  push(t: number, mag: number): number {
    if (!Number.isFinite(mag)) return 0;
    this.smooth += (mag - this.smooth) * 0.35;
    this.avg += (mag - this.avg) * 0.02;
    const d = this.smooth - this.avg;
    if (!this.above && d > 1.1) {
      this.above = true;
      const gap = t - this.last;
      if (gap < 300) return 0;                       // 너무 잦음 = 흔들림
      this.last = t;
      this.run = gap <= 2000 ? this.run + 1 : 1;     // 2초 넘게 쉬면 처음부터
      if (this.run < 4) return 0;
      const add = this.run === 4 ? 4 : 1;
      this.steps += add; return add;
    } else if (this.above && d < 0.3) this.above = false;
    return 0;
  }
}

// 하루 걸음 기록(최근 14일) — 'steps' 키. 기존 앱의 'move'(주간 걷기 분)와는 따로.
export type StepLog = Record<string, number>;
export const stepLog = (): StepLog => { const s = store.get<StepLog>("steps", {}); return s && typeof s === "object" ? s : {}; };
export function addSteps(n: number, day = ymd()) {
  if (n <= 0) return;
  const s = stepLog(); s[day] = (+(s[day] ?? 0) || 0) + Math.round(n);
  const keep = Object.keys(s).sort().slice(-14); store.set("steps", Object.fromEntries(keep.map(k => [k, s[k]])));
}
export const todaySteps = () => +(stepLog()[ymd()] ?? 0) || 0;
/** 최근 7일(오늘 포함, 오래된 것부터) */
export function lastWeek(): { day: string; n: number }[] {
  const s = stepLog(); return [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const k = ymd(d); return { day: k, n: +(s[k] ?? 0) || 0 }; });
}

// ---- 앱 전체에서 한 번만 켠다(main.tsx). 걸음이 확정될 때마다 바로 저장하고 화면에 알린다.
const subs = new Set<() => void>();
let started = false, gotEvent = false;
export type MotionState = "counting" | "need-tap" | "none";
let state: MotionState = "counting";
const emit = () => subs.forEach(f => f());
/** 동의·설정이 바뀌었을 때 화면을 다시 그리게 */
export const refreshSteps = emit;
export function startAutoSteps() {
  if (started || typeof window === "undefined") return; started = true;
  if (!("DeviceMotionEvent" in window)) { state = "none"; return; }
  const det = new StepDetector();
  window.addEventListener("devicemotion", (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null || a.y == null || a.z == null) return;
    if (!gotEvent) { gotEvent = true; if (state !== "counting") { state = "counting"; emit(); } }
    const add = det.push(e.timeStamp || performance.now(), Math.hypot(a.x, a.y, a.z));
    if (add) { addSteps(add); emit(); }
  });
  // 3초 안에 센서 값이 없고 허락 함수가 있으면(아이폰) '한 번만 켜기' 버튼을 보여 준다. 없으면(컴퓨터) 조용히 '센서 없음'.
  window.setTimeout(() => {
    if (gotEvent) return;
    state = typeof (window as any).DeviceMotionEvent?.requestPermission === "function" ? "need-tap" : "none"; emit();
  }, 3000);
}
/** 아이폰 등: 사용자가 누른 순간에 허락을 받는다(브라우저 규칙). */
export async function enableMotion() {
  const D = (window as any).DeviceMotionEvent;
  try { if (typeof D?.requestPermission === "function" && (await D.requestPermission()) !== "granted") return false; } catch { return false; }
  state = "counting"; emit(); return true;
}
/** 오늘 걸음 + 센서 상태를 화면에 실시간으로 */
export function useSteps() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(x => x + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return { today: todaySteps(), week: lastWeek(), state };
}
