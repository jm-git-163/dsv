// '앱으로 설치'(홈 화면·바탕화면 아이콘). 브라우저가 설치 창을 띄울 수 있다고 알려 주면(beforeinstallprompt) 붙잡아 두었다가
// 어르신이 단추를 누를 때 띄운다. 아이폰 사파리는 이 신호가 없어 '공유 → 홈 화면에 추가' 안내로 대신한다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let deferred: any = null;
const subs = new Set<() => void>();
const ping = () => subs.forEach(f => f());

export function initInstall() {
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; ping(); });
  addEventListener("appinstalled", () => { deferred = null; try { localStorage.setItem("dsv.installed", "1"); } catch { /* 저장 불가 */ } ping(); });
  // 서비스워커: 연결이 약해도 화면이 열리게(static/sw.js). 개발 서버(5173)에는 없다.
  if (import.meta.env.PROD && "serviceWorker" in navigator && !new URLSearchParams(location.search).has("nosw"))
    addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => { /* 없어도 앱은 동작 */ }); });
}
export const onInstallChange = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const canPrompt = () => !!deferred;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
/** 어떤 브라우저로 열었는지: 안내 문구를 고르기 위함(카카오톡·밴드 안 창에서는 아이콘을 만들 수 없다) */
export type Browser = "kakao" | "inapp" | "samsung" | "ios" | "chrome" | "other";
export function whichBrowser(ua = navigator.userAgent): Browser {
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/NAVER\(inapp|BAND\/|Line\/|Instagram|FBAN|FBAV/i.test(ua)) return "inapp";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/SamsungBrowser/i.test(ua)) return "samsung";
  if (/Chrome\//i.test(ua) && /Android/i.test(ua)) return "chrome";
  return "other";
}
export const isStandalone = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
export const wasInstalled = () => { try { return localStorage.getItem("dsv.installed") === "1"; } catch { return false; } };

/** 설치 창 띄우기. 창을 띄울 수 없으면 "manual"(메뉴에서 직접 추가하도록 안내) */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "manual"> {
  if (!deferred) return "manual";
  const d = deferred; deferred = null; ping();
  d.prompt();
  const { outcome } = await d.userChoice;
  return outcome === "accepted" ? "accepted" : "dismissed";
}
