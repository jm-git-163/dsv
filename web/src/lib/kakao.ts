// 카카오톡 공유(AC-K3·AC-K4) — 기존 앱과 같은 SDK·같은 판단. 키(KAKAO_JS_KEY, /api/config)가 있으면 공유창을 열고,
// 실패하면 이유(no_key·sdk_load·init·domain·bad_key·upload_failed·other)를 돌려준다. 화면은 이유와 고치는 순서, 다른 보내기 방법을 함께 보여 준다.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type KakaoResult = { ok: true } | { ok: false; reason: string; code?: string; msg?: string };
let ready: Promise<boolean> | null = null, lastErr: string | null = null;
const K = () => (window as any).Kakao;
export function kakaoReady(): Promise<boolean> {
  if (ready) return ready;
  ready = fetch("/api/config").then(r => r.json()).then((cfg: { kakao_js_key?: string }) => new Promise<boolean>(res => {
    if (!cfg.kakao_js_key) { lastErr = "no_key"; return res(false); }
    if (K()) { try { if (!K().isInitialized()) K().init(cfg.kakao_js_key); } catch { /* 이미 시작됨 */ } return res(!!K()?.Share); }
    const sc = document.createElement("script");
    sc.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.2/kakao.min.js";
    sc.integrity = "sha384-zt/G7/KfaRQ9dT/QIkS0ujMtzouJqzuSJcXVQu50x0rl/+mD1dc70AeOejVbMD9E"; sc.crossOrigin = "anonymous";
    sc.onload = () => { try { K().init(cfg.kakao_js_key); res(true); } catch { lastErr = "init"; res(false); } };
    sc.onerror = () => { lastErr = "sdk_load"; res(false); }; document.head.appendChild(sc);
    setTimeout(() => res(false), 8000);
  })).catch(() => false);
  return ready;
}
// 카톡 미리보기 카드는 그림을 정사각형 가까이로 잘라 보여 준다 → 세로로 긴 성적표(1080×1350)는 아래가 잘렸다(2026-11-29 시연).
// 카톡으로 보낼 때만 그림 전체가 들어가는 정사각형(여백 채움)으로 바꿔 올린다.
async function toSquare(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file), S = Math.max(bmp.width, bmp.height);
    if (bmp.width === bmp.height) return file;
    const c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d")!;
    x.fillStyle = "#FFF6EE"; x.fillRect(0, 0, S, S); x.drawImage(bmp, (S - bmp.width) / 2, (S - bmp.height) / 2);
    const b = await new Promise<Blob | null>(r => c.toBlob(r, "image/png"));
    return b ? new File([b], file.name, { type: "image/png" }) : file;
  } catch { return file; }
}
export async function kakaoShareImage(file: File, title: string, desc: string): Promise<KakaoResult> {
  if (!(await kakaoReady())) return { ok: false, reason: lastErr || "no_key" };
  try {
    file = await toSquare(file);
    const up = await K().Share.uploadImage({ file: [file] });
    const url = up?.infos?.original?.url; if (!url) return { ok: false, reason: "upload_failed" };
    const link = { mobileWebUrl: location.origin, webUrl: location.origin };
    K().Share.sendDefault({ objectType: "feed", content: { title, description: desc, imageUrl: url, imageWidth: 800, imageHeight: 800, link }, buttons: [{ title: "꿈결 안심 마을 가 보기", link }] });
    return { ok: true };
  } catch (e: any) {
    const code = String(e?.code ?? e?.status ?? e?.error ?? ""), msg = String(e?.msg || e?.message || e || "");
    console.warn("kakao share", e);
    return { ok: false, code, reason: /4019|KOE009|domain|도메인/i.test(code + msg) ? "domain" : /4011|key|키/i.test(code + msg) ? "bad_key" : "other", msg: msg.slice(0, 120) };
  }
}
export const KAKAO_WHY: Record<string, string> = {
  no_key: "서버에 카카오 JavaScript 키(KAKAO_JS_KEY)가 없어요.", sdk_load: "카카오 SDK를 불러오지 못했어요(인터넷 연결 확인).", init: "카카오 키로 시작하지 못했어요(키 종류 확인: JavaScript 키).",
  domain: "이 주소가 카카오에 등록되지 않았어요.", bad_key: "카카오 키가 잘못됐거나 지워졌어요(4011).", upload_failed: "사진 올리기에 실패했어요.", other: "카카오가 요청을 거절했어요.",
};
