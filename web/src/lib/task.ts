// 단계별 연습의 공통 규칙 — 기존 앱(static/app.js makeTask)과 같다:
// 지금 단계의 버튼을 누르면 다음 단계로, 다른 버튼이면 '다시 누른 횟수'가 늘고, 같은 단계에서 두 번 헤매면 눌러야 할 버튼만 또렷하게(AC-CN).
// 끝나면 별(도움 받기 1개·혼자 하기 2개)·완료 횟수·오늘의 연습 도장을 한 번만 쌓는다.
import { useEffect, useRef, useState } from "react";
import { store } from "./store";
import { addStar, bump, markDaily, post } from "./progress";
import { say } from "./speech";
import { sfx } from "./sfx";
import { cn } from "./utils";

export type Step = { id: string; say: string };
export type TaskResult = { dur: number; mistakes: number; got: number };
export const starsFor = (mistakes: number) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);
const LOGGED = new Set(["kiosk", "taxi"]);   // 서버가 받는 연습 기록(app/main.py task_log)과 같은 목록

export function useTask(scene: string, steps: Step[], onWrong: (msg: string) => void) {
  const guided = useRef(store.get("guided", true)).current;
  const [index, setIndex] = useState(0), [mistakes, setMistakes] = useState(0), [stepMiss, setStepMiss] = useState(0);
  const [result, setResult] = useState<TaskResult | null>(null);
  const t0 = useRef(Date.now()), ended = useRef(false), cur = useRef(0), miss = useRef(0);
  useEffect(() => { if (steps[index]) say(steps[index].say); }, [index]);

  const hit = (id: string, wrongMsg?: string): boolean => {
    if (ended.current || !steps[cur.current]) return false;   // 마지막 버튼을 두 번 눌러도 상·기록이 두 번 쌓이지 않게
    if (steps[cur.current].id === id) {
      sfx("success"); setStepMiss(0); cur.current += 1; setIndex(cur.current);
      if (cur.current >= steps.length) {
        ended.current = true; const got = guided ? 1 : 2, dur = (Date.now() - t0.current) / 1000;
        addStar(got); bump(scene); markDaily("practice"); sfx("achievement");
        if (LOGGED.has(scene)) post("/api/task/log", { alias: store.get("alias", "") || "손님", scene, duration_s: dur, mistakes: miss.current }).catch(() => {});
        setResult({ dur, mistakes: miss.current, got });
      }
      return true;
    }
    miss.current += 1; setMistakes(miss.current); setStepMiss(s => s + 1); sfx("error");
    if (wrongMsg !== "") onWrong(wrongMsg ?? (guided ? "괜찮아요. 노란 테두리 버튼을 눌러 보세요." : "다시 한 번! 위의 안내 문장을 읽어 보세요."));   // "" = 화면이 직접 설명하므로 안내 생략
    return false;
  };
  const step = steps[index] as Step | undefined, spot = stepMiss >= 2;
  // 연습 화면의 버튼: 지금 눌러야 할 버튼이면 노란 테두리(도움 받기), 같은 단계에서 두 번 헤매면 나머지는 흐리게(AC-CN)
  const mark = (id: string, base: string) => {
    const on = step?.id === id;
    return { "data-id": id, "data-target": on ? "true" : undefined,
      className: cn(base, "transition", on && (guided || spot) && "relative z-10 ring-4 ring-honey ring-offset-2 ring-offset-white", !on && spot && "opacity-35 grayscale") };
  };
  return { step, index, total: steps.length, guided, mistakes, spot, hit, mark, result };
}
export type Task = ReturnType<typeof useTask>;

// 눌러야 할 곳으로 화면 맞추기: 확인 카드가 있으면 카드 맨 위(누구에게·얼마를)부터, 아니면 눌러야 할 버튼이 아래 메뉴에 가리지 않게(도움 받기·두 번 헤맸을 때)
export function useAutoScroll(T: Task, frameTestId: string, deps: unknown[]) {
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const card = document.querySelector("[data-testid='confirm-card']"), help = T.guided || T.spot;
      const el = card ?? document.querySelector(help ? "[data-target='true']" : `[data-testid='${frameTestId}']`);
      if (!el) return;
      // 위에 붙어 있는 머리글·미션 카드(task-head)와 아래 메뉴에 가리지 않는 '보이는 칸' 안에 맞춘다(2026-11-29)
      const bar = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;     // 미션 카드는 내려가면 이 아래에 붙는다
      const head = document.querySelector("[data-testid='task-head']")?.getBoundingClientRect().height ?? 0;
      const nav = document.querySelector("nav[aria-label='주 메뉴']")?.getBoundingClientRect().height ?? 0;
      const top = bar + head + 8, bottom = innerHeight - nav - 8, r = el.getBoundingClientRect();
      let dy: number;
      if (card) dy = r.top - top;                                                         // 확인 카드: 맨 위부터
      else if (help) dy = (r.top + r.bottom) / 2 - (top + bottom) / 2;                    // 눌러야 할 곳: 보이는 칸 한가운데
      else dy = r.top < top || r.height > bottom - top ? r.top - top : r.bottom > bottom ? r.bottom - bottom : 0;  // 연습 화면: 가능한 만큼 보이게
      if (Math.abs(dy) > 2) scrollBy({ top: dy, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [...deps, T.index, T.spot]);
}
