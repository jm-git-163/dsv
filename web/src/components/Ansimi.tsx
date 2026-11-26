import { useEffect, useRef, useState } from "react";
import { onSpeaking, isSpeaking, speechLevel } from "@/lib/speech";
import { cn } from "@/lib/utils";

// 안심이(앱 마스코트). static/rive/ansimi.riv 가 있으면 Rive 로 살아 움직이고(불규칙 깜빡임·눈썹·표정·폴짝·음성에 맞춘 입),
// 없거나 '움직임 줄이기'를 켠 기기면 그림(mascot_*.png)에 가벼운 CSS 움직임만 준다. 어느 쪽이든 같은 자리·같은 크기.
// 원본: design/rive/ansimi/scene.rml — 뷰모델 Ansimi { mood: 0 웃음·1 놀람·2 생각, cheer: 폴짝, talk: 말하기, mouth: 입 세로 크기 }
export type Mood = "smile" | "joy" | "wow" | "think";
const MOOD_NUM: Record<Mood, number> = { smile: 0, joy: 0, wow: 1, think: 2 };
const REST_MOUTH: Record<Mood, number> = { smile: 1, joy: 1.25, wow: 1, think: 1 };   // 기쁨 = 웃는 입을 활짝
const PNG: Record<Mood, string> = { smile: "smile", joy: "smile", wow: "wow", think: "think" };
const RIV = "/static/rive/ansimi.riv";

let rivOk: Promise<boolean> | null = null;
function hasRiv() {
  if (!rivOk) rivOk = fetch(RIV, { method: "HEAD" }).then(r => r.ok && !(r.headers.get("content-type") || "").includes("text/html")).catch(() => false);
  return rivOk;
}
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 음성 크기를 잴 수 없을 때 쓰는 음절 박자: 0.09~0.17초마다 벌림·닫힘을 번갈아, 크기는 조금씩 다르게 */
function syllable() {
  let t = 0, open = false, target = 0.3;
  return (now: number) => {
    if (now >= t) { open = !open; target = open ? 0.75 + Math.random() * 0.5 : 0.3 + Math.random() * 0.12; t = now + 90 + Math.random() * 80; }
    return target;
  };
}

/** mood: 표정 · cheer: 값이 바뀔 때마다 한 번 폴짝 · talk: 입 모양 · listen: 안내 음성이 나오는 동안 저절로 말하기 */
export function Ansimi({ mood = "smile", cheer = 0, talk = false, listen = false, className }:
  { mood?: Mood; cheer?: number; talk?: boolean; listen?: boolean; className?: string }) {
  const [mode, setMode] = useState<"png" | "rive">("png");
  const [speaking, setSpeaking] = useState(() => listen && isSpeaking());
  const canvas = useRef<HTMLCanvasElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vm = useRef<any>(null);
  const talking = talk || (listen && speaking);
  const cheerRef = useRef(cheer);
  cheerRef.current = cheer;

  useEffect(() => (listen ? onSpeaking(setSpeaking) : undefined), [listen]);

  // Rive 준비: 파일이 있을 때만 런타임(약 2MB)을 불러온다. 실패하면 그림 그대로.
  useEffect(() => {
    if (reduced()) return;
    let dead = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let r: any = null; let ro: ResizeObserver | null = null;
    hasRiv().then(async ok => {
      if (!ok || dead) return;
      const [{ Rive, RuntimeLoader }, wasm] = await Promise.all([import("@rive-app/canvas"), import("@rive-app/canvas/rive.wasm?url")]);
      if (dead) return;
      RuntimeLoader.setWasmUrl(wasm.default);
      setMode("rive");
      await new Promise(requestAnimationFrame);
      const c = canvas.current; if (!c || dead) return;
      r = new Rive({
        src: RIV, canvas: c, autoplay: true, stateMachines: "Ansimi", autoBind: true,
        onLoad: () => {
          if (dead) return;
          r.resizeDrawingSurfaceToCanvas(); vm.current = r.viewModelInstance; apply();
          if (cheerRef.current) vm.current?.trigger("cheer")?.trigger();   // 처음부터 칭찬하는 자리(결과 화면)
        },
        onLoadError: () => { if (!dead) setMode("png"); },
      });
      ro = new ResizeObserver(() => r?.resizeDrawingSurfaceToCanvas());
      ro.observe(c);
    }).catch(() => { if (!dead) setMode("png"); });
    return () => { dead = true; ro?.disconnect(); vm.current = null; try { r?.cleanup(); } catch { /* 이미 정리됨 */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const last = useRef({ mood, talking });
  last.current = { mood, talking };
  function apply() {
    const v = vm.current; if (!v) return;
    const m = v.number("mood"); if (m) m.value = MOOD_NUM[last.current.mood];
    const t = v.boolean("talk"); if (t) t.value = last.current.talking;
    const o = v.number("mouth"); if (o && !last.current.talking) o.value = REST_MOUTH[last.current.mood];
  }
  useEffect(apply, [mood, talking]);
  useEffect(() => { if (cheer) vm.current?.trigger("cheer")?.trigger(); }, [cheer]);

  // 말하는 동안: 음성 크기(잴 수 있으면) 또는 음절 박자로 입을 연다. 부드럽게 따라가되 닫힐 때는 빨리.
  useEffect(() => {
    if (mode !== "rive" || !talking) return;
    let id = 0, cur = 0.3; const beat = syllable();
    const tick = (now: number) => {
      const o = vm.current?.number("mouth");
      if (o) {
        const lvl = listen ? speechLevel() : null;
        const want = lvl === null ? beat(now) : 0.3 + lvl * 0.95;
        cur += (want - cur) * (want > cur ? 0.55 : 0.4);
        o.value = cur;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(id); const o = vm.current?.number("mouth"); if (o) o.value = REST_MOUTH[last.current.mood]; };
  }, [mode, talking, listen]);

  if (mode === "rive") return <canvas ref={canvas} aria-hidden className={cn("block", className)} data-ansimi="rive" data-mood={mood} />;
  return (
    <span aria-hidden className={cn("ansimi relative block", talking && "ansimi-talk", className)} data-ansimi="png" data-mood={mood}>
      <img key={cheer} src={`/static/icons/mascot_${PNG[mood]}.png`} alt="" draggable={false} className={cn("block size-full", cheer ? "ansimi-hop" : "")} />
    </span>
  );
}
