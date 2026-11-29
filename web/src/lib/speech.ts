// 안내 음성: 서버의 ElevenLabs 음성(/api/tts)을 먼저, 안 되면 브라우저 음성으로. 설정에서 끈 경우 말하지 않는다.
// 말하는 동안에는 onSpeaking 구독자(안심이)에 알리고, speechLevel() 로 지금 소리 크기(0~1)를 준다 → 안심이 입이 음성에 맞춰 열린다.
import { store } from "./store";
let audio: HTMLAudioElement | null = null;
export let lastSpeech = "";

const subs = new Set<(on: boolean) => void>();
let speaking = false;
function emit(on: boolean) { if (on === speaking) return; speaking = on; if (!on) pulse = 0; subs.forEach(f => f(on)); }
export function onSpeaking(f: (on: boolean) => void) { subs.add(f); return () => { subs.delete(f); }; }
export const isSpeaking = () => speaking;

// 소리 크기 재기(Web Audio). 오디오를 이 경로로 돌리면, 경로가 멈춰 있을 때(사용자 터치 전) 소리가 안 나므로
// 이미 돌아가는(running) 상태일 때만 연결한다. 아니면 그냥 재생하고, 입은 음절 박자(아래 pulse)로 움직인다.
let ctx: AudioContext | null = null, an: AnalyserNode | null = null, buf: Uint8Array<ArrayBuffer> | null = null;
function wake() { try { ctx ??= new AudioContext(); if (ctx.state !== "running") void ctx.resume(); } catch { ctx = null; } }
if (typeof window !== "undefined") { addEventListener("pointerdown", wake, { passive: true }); addEventListener("keydown", wake); }
function measure(a: HTMLAudioElement) {
  an = null;
  try {
    if (!ctx || ctx.state !== "running") return;
    const src = ctx.createMediaElementSource(a), n = ctx.createAnalyser();
    n.fftSize = 512; src.connect(n); n.connect(ctx.destination);
    an = n; buf = new Uint8Array(new ArrayBuffer(n.fftSize));
  } catch { an = null; }
}
// 브라우저 음성은 소리를 잴 수 없어서, 단어가 시작될 때마다(onboundary) 입을 한 번 크게 연다.
let pulse = 0;
/** 지금 말소리 크기 0~1. 잴 수 없으면 null(안심이가 음절 박자로 대신 움직임) */
export function speechLevel(): number | null {
  if (!speaking) return 0;
  if (an && buf) {
    an.getByteTimeDomainData(buf);
    let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
    return Math.min(1, Math.sqrt(s / buf.length) * 5.5);
  }
  if (pulse) { const k = Math.max(0, 1 - (performance.now() - pulse) / 260); return k > 0 ? 0.35 + 0.65 * k : null; }
  return null;
}

// 말 차례 번호: 앞 말의 음성을 받아 오는 사이에 새 말이 시작되면, 늦게 도착한 앞 말은 버린다.
// (2026-11-29 엄마 폰 시연: 버튼을 빨리 누르면 두 목소리가 겹치거나 버벅임 — 받아 오는 중인 음성은 취소되지 않았다)
let turn = 0;
export async function say(text: string) {
  lastSpeech = text;
  if (!store.get("voice", true)) return;
  const my = ++turn;
  try { audio?.pause(); speechSynthesis.cancel(); } catch { /* 없음 */ }
  audio = null;
  emit(false);
  try {
    const r = await fetch(`/api/tts?t=${encodeURIComponent(text)}`);
    if (my !== turn) return;                                  // 그사이 다른 말이 시작됨
    if (r.ok && r.status !== 204) {
      const blob = await r.blob();
      if (my !== turn) return;
      try { (audio as HTMLAudioElement | null)?.pause(); speechSynthesis.cancel(); } catch { /* 없음 */ }
      const a = new Audio(URL.createObjectURL(blob));
      audio = a; measure(a);
      a.onplay = () => emit(true);
      a.onended = a.onpause = a.onerror = () => { if (audio === a) emit(false); };
      try { await a.play(); }
      catch {
        // v30: 화면을 아직 한 번도 누르지 않아 브라우저가 소리 자동 재생을 막은 경우(들어오자마자 하는 인사 등).
        // 예전엔 여기서 기계음으로 넘어가 '사이사이 어색한 목소리'가 났다 → 기계음 대신, 처음 누르는 순간 이 목소리로 들려준다.
        const go = () => { if (audio === a) a.play().catch(() => { }); };
        window.addEventListener("pointerdown", go, { once: true, capture: true });
      }
      return;
    }
  } catch { emit(false); /* 네트워크 문제 → 브라우저 음성 */ }
  if (my !== turn) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = "ko-KR"; u.rate = 0.95;
    an = null;
    u.onstart = () => emit(true);
    u.onboundary = () => { pulse = performance.now(); };
    u.onend = u.onerror = () => emit(false);
    speechSynthesis.speak(u);
  } catch { /* 음성 미지원 */ }
}
