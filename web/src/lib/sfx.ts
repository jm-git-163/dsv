// 효과음(기존 앱과 같은 파일). 설정에서 끄면 소리 없음.
import { store } from "./store";
const cache: Record<string, HTMLAudioElement> = {};
export function sfx(name: "press" | "success" | "error" | "achievement" | "notification" | "bonus", vol = 0.55) {
  if (!store.get("sfx", true)) return;
  try { const a = (cache[name] ||= new Audio(`/static/sfx/${name}.mp3`)); a.volume = vol * (store.get("vol_sfx", 80) / 80); a.currentTime = 0; void a.play(); } catch { /* 소리 막힘 */ }
}
