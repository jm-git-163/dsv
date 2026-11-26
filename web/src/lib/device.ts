// v30: 휴대폰 종류를 묻기 전에 브라우저 정보로 먼저 짐작한다(아이폰·아이패드 → iphone, 안드로이드 → galaxy).
// 짐작이 안 되면(컴퓨터 등) null → 화면이 예전처럼 물어본다. 사용자가 직접 고른 값(device 키)이 있으면 그게 먼저.
import { store } from "./store";
export type Dev = "galaxy" | "iphone" | null;
export function guessDevice(ua = typeof navigator === "undefined" ? "" : navigator.userAgent): Dev {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Android/i.test(ua)) return "galaxy";
  return null;
}
export const myDevice = (): Dev => store.get<Dev>("device", null) ?? guessDevice();
