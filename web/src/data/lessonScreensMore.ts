// 배움 교실 '휴대폰 따라 하기' — 스마트폰 기초 강의 9개(전화·문자·카카오톡·와이파이·사진·앱·잠금·QR·지도).
// 규칙은 lessonScreens.ts 머리말과 같다: 메뉴·버튼 이름은 data/lessons.json 단계 문장과 같은 이름만, 실제 번호·주소·기업 대신 연습용 이름.
// - 연습 번호 010-0000-xxxx(국번 0000은 쓰이지 않는 번호) · 주소는 .example(인터넷 예시용으로 정해 둔 이름) · '안심은행'·'꿈결시장'은 지어낸 이름.
import { Phone, PhoneDisconnect, Star, Plus, Microphone, PaperPlaneRight, ChatCircleText, NotePencil, UserCircle, Image, Camera, VideoCamera,
  WifiHigh, Bluetooth, SpeakerSimpleHigh, Flashlight, Airplane, DeviceRotate, CameraRotate, Trash, ShareNetwork, PencilSimple,
  MagnifyingGlass, Bus, Car, PersonSimpleWalk, Bank, Info, Eye, MapPin } from "@phosphor-icons/react";
import { home, HOME_G, DOCK, G_SETTINGS, I_SETTINGS, KAKAO_TABS, KAKAO_FONT, type El, type Scene, type StepScreens } from "./lessonScreens";

const WALL = "linear-gradient(180deg,#7fa6c9,#a9c2d6 55%,#e7d9c8)";
const DARK = "linear-gradient(180deg,#2b3a55,#141a26)";
const W = "#ffffff", G = "#f4f4f6", I = "#f2f2f7", KBG = "#b2c7d9";
const T = (id: string, x: number, y: number, w: number, h: number, label: string, o: Partial<El> = {}): El => ({ id, x, y, w, h, t: "text", label, al: "left", fg: "#1c1916", ...o });
const B = (id: string, x: number, y: number, w: number, h: number, label: string, o: Partial<El> = {}): El => ({ id, x, y, w, h, label, ...o });
/** 사진 칸(3열). first = 반짝일 칸 번호, alias = 다른 칸을 눌러도 정답으로 칠 때 target 이름 */
function photos(y: number, n: number, target: string, o: { alias?: boolean; why?: string } = {}): El[] {
  return Array.from({ length: n }, (_, k) => ({ id: k === 0 ? target : `p${k}`, x: 3 + (k % 3) * 32, y: y + Math.floor(k / 3) * 21, w: 30.5, h: 20, t: "photo" as const, v: k, r: "md" as const,
    ...(k && o.alias ? { as: target } : {}), ...(k && o.why ? { why: o.why } : {}), aria: `사진 ${k + 1}` }));
}
const title = (s: string, o: Partial<El> = {}) => T("title", 5, 2, 70, 9, s, { fs: 1.35, fw: 800, ...o });

// ── 전화 ──
const callIn = (os: "galaxy" | "iphone"): Scene => ({
  k: "free", os, bg: DARK, dark: true, target: "accept",
  hint: os === "galaxy" ? "초록 버튼에 손가락을 댄 채 옆이나 위로 밀어요." : "'밀어서 응답'의 초록 동그라미를 오른쪽으로 밀어요.",
  els: [
    T("lbl", 10, 8, 80, 6, "전화가 왔어요", { al: undefined, fg: "#cfd6e4", fs: 0.85 }), T("who", 10, 15, 80, 10, "큰딸", { al: undefined, fg: "#fff", fs: 1.8, fw: 800 }),
    T("num", 10, 26, 80, 6, "010-0000-5678", { al: undefined, fg: "#cfd6e4", fs: 0.85 }),
    ...(os === "galaxy" ? [
      B("decline", 12, 70, 22, 17, "", { r: "full", bg: "#e5484d", fg: "#fff", icon: PhoneDisconnect, is: 30, aria: "거절", why: "빨간 버튼은 '거절'이에요. 받으려면 초록 버튼을 밀어요." }),
      B("accept", 66, 70, 22, 17, "", { r: "full", bg: "#2fa36b", fg: "#fff", icon: Phone, is: 30, aria: "받기", gesture: "swipe-any" }),
    ] : [
      { id: "track", x: 8, y: 76, w: 84, h: 13, t: "track" as const, r: "full" as const, bg: "rgba(255,255,255,.18)", fg: "#fff", label: "      밀어서 응답", fs: 0.95 },
      B("accept", 9, 77, 18, 11, "", { r: "full", bg: "#2fa36b", fg: "#fff", icon: Phone, is: 26, aria: "받기", gesture: "swipe-right" }),
    ]),
  ],
});
const contactForm = (filled: boolean): Scene => ({
  k: "free", os: "galaxy", bg: W, target: filled ? "save" : "name",
  hint: filled ? "이름이 들어갔어요. 아래 '저장'을 눌러요." : "'이름' 칸을 눌러 이름을 적어요.",
  els: [title("새 연락처"),
    filled ? T("name", 6, 16, 88, 11, "큰딸", { bg: "#f1f1f4", r: "xl", al: "left", fs: 1.05 }) : B("name", 6, 16, 88, 11, "이름", { t: "input", bg: "#f1f1f4", r: "xl", al: "left", fg: "#1c1916" }),
    T("phone", 6, 30, 88, 11, "010-0000-1234", { bg: "#f1f1f4", r: "xl", fs: 1.05 }),
    filled ? B("save", 6, 84, 88, 12, "저장", { bg: "#3d7bd8", fg: "#fff", r: "xl", fs: 1.1 }) : T("save", 6, 84, 88, 12, "저장", { bg: "#c9d6ea", fg: "#fff", r: "xl", al: undefined, fs: 1.1 }),
  ],
});
const contactCard: Scene = {
  k: "free", os: "galaxy", bg: W, target: "star", hint: "이름 옆 별(☆)을 눌러 '즐겨찾기'에 넣어요.",
  els: [
    { id: "pic", x: 36, y: 6, w: 28, h: 18, t: "box", r: "full", bg: "#e9dfd3", icon: UserCircle, is: 54, fg: "#9a8a78" },
    T("nm", 20, 27, 46, 10, "큰딸", { al: undefined, fs: 1.6, fw: 800 }), B("star", 66, 27, 14, 10, "", { icon: Star, iw: "bold", is: 28, aria: "즐겨찾기 별", r: "full" }),
    T("ph", 10, 38, 80, 7, "010-0000-1234", { al: undefined, fg: "#6b6f78" }),
    B("c1", 10, 50, 24, 13, "통화", { icon: Phone, bg: "#eef1f6", r: "xl", fs: 0.8, why: "지금은 즐겨찾기를 연습해요. 이름 옆 별을 눌러요." }),
    B("c2", 38, 50, 24, 13, "문자", { icon: ChatCircleText, bg: "#eef1f6", r: "xl", fs: 0.8, why: "지금은 즐겨찾기를 연습해요. 이름 옆 별을 눌러요." }),
    B("c3", 66, 50, 24, 13, "영상", { icon: VideoCamera, bg: "#eef1f6", r: "xl", fs: 0.8, why: "지금은 즐겨찾기를 연습해요. 이름 옆 별을 눌러요." }),
  ],
};

// ── 문자 ──
const threads: El[] = [
  T("t1", 5, 15, 90, 11, "큰딸\n엄마 내일 갈게요", { fs: 0.9, bg: W, r: "xl" }), T("t2", 5, 28, 90, 11, "손자\n할머니 사랑해요", { fs: 0.9, bg: W, r: "xl" }),
  T("t3", 5, 41, 90, 11, "동창회\n다음 달 모임 장소예요", { fs: 0.9, bg: W, r: "xl" }),
];
const smsList = (os: "galaxy" | "iphone"): Scene => ({
  k: "free", os, bg: os === "iphone" ? I : G, target: "compose",
  hint: os === "galaxy" ? "오른쪽 아래 말풍선(새 문자) 버튼을 눌러요." : "오른쪽 위 연필 모양(새 문자) 버튼을 눌러요.",
  els: [title("메시지"), ...threads,
    os === "galaxy" ? B("compose", 74, 80, 18, 14, "", { r: "full", bg: "#3d7bd8", fg: "#fff", icon: ChatCircleText, is: 28, aria: "새 문자" })
      : B("compose", 80, 1, 15, 11, "", { r: "full", fg: "#0a6cf0", icon: NotePencil, iw: "bold", is: 28, aria: "새 문자" })],
});
const pickTo: Scene = {
  k: "free", os: "galaxy", bg: W, target: "c1", hint: "보낼 사람 '큰딸'을 눌러요.",
  els: [title("받는 사람"), T("to", 5, 13, 90, 10, "이름이나 번호", { bg: "#f1f1f4", r: "xl", fg: "#8a8f98" }),
    B("c1", 5, 27, 90, 12, "큰딸", { icon: UserCircle, al: "left", bg: W, fg: "#1c1916", r: "xl", fs: 1.05 }),
    B("c2", 5, 40, 90, 12, "손자", { icon: UserCircle, al: "left", bg: W, fg: "#1c1916", r: "xl", fs: 1.05, why: "이번엔 '큰딸'에게 보내 봐요." }),
    B("c3", 5, 53, 90, 12, "동생", { icon: UserCircle, al: "left", bg: W, fg: "#1c1916", r: "xl", fs: 1.05, why: "이번엔 '큰딸'에게 보내 봐요." })],
};
const chatHead: El[] = [T("hd", 5, 2, 70, 9, "큰딸", { fs: 1.25, fw: 800 }), T("b1", 5, 14, 62, 10, "엄마 저녁 드셨어요?", { bg: "#e9e9ee", r: "xl", fs: 0.92 })];
const KEYS: El[] = [
  { id: "kb", x: 0, y: 55, w: 100, h: 45, t: "box", bg: "#d5d8dd", r: "none" },
  T("k1", 2, 58, 96, 10, "ㅂ ㅈ ㄷ ㄱ ㅅ ㅛ ㅕ ㅑ ㅐ ㅔ", { al: undefined, fs: 1.05, fw: 600 }), T("k2", 2, 70, 96, 10, "ㅁ ㄴ ㅇ ㄹ ㅎ ㅗ ㅓ ㅏ ㅣ", { al: undefined, fs: 1.05, fw: 600 }),
  T("k3", 2, 82, 96, 10, "ㅋ ㅌ ㅊ ㅍ ㅠ ㅜ ㅡ", { al: undefined, fs: 1.05, fw: 600 }),
];
const smsWrite: Scene[] = [
  { k: "free", os: "galaxy", bg: W, target: "input", hint: "아래 '메시지 입력' 칸을 눌러요.",
    els: [...chatHead, B("input", 4, 86, 78, 10, "메시지 입력", { t: "input", bg: "#f1f1f4", r: "full", fg: "#1c1916" })] },
  { k: "free", os: "galaxy", bg: W, target: "mic", hint: "자판이 나왔어요. 마이크 버튼을 누르면 말로도 쓸 수 있어요. 눌러 보세요.",
    els: [...chatHead, T("input", 4, 43, 74, 10, "|", { bg: "#f1f1f4", r: "full" }), B("mic", 80, 42, 15, 11, "", { r: "full", bg: "#3d7bd8", fg: "#fff", icon: Microphone, is: 24, aria: "마이크" }), ...KEYS] },
];
const smsPhoto = (os: "galaxy" | "iphone"): Scene[] => [
  { k: "free", os, bg: W, target: "plus", hint: "입력칸 왼쪽 '＋'를 눌러요.",
    els: [...chatHead, B("plus", 3, 86, 12, 10, "", { r: "full", bg: "#eef1f6", icon: Plus, iw: "bold", is: 24, aria: "더하기" }), T("input", 17, 86, 66, 10, "메시지 입력", { bg: "#f1f1f4", r: "full", fg: "#8a8f98" })] },
  { k: "free", os, bg: W, target: "gallery", hint: `'${os === "iphone" ? "사진" : "갤러리"}'를 눌러요.`,
    els: [...chatHead, { id: "panel", x: 0, y: 52, w: 100, h: 48, t: "box", bg: "#f4f4f6", r: "none" },
      B("gallery", 8, 60, 24, 16, os === "iphone" ? "사진" : "갤러리", { icon: Image, bg: "#d9457e", fg: "#fff", r: "xl", fs: 0.8 }),
      B("camera", 38, 60, 24, 16, "카메라", { icon: Camera, bg: "#5b5f6b", fg: "#fff", r: "xl", fs: 0.8, why: "카메라는 새로 찍을 때예요. 있는 사진은 갤러리(사진)에서 골라요." })] },
  { k: "free", os, bg: W, target: "p0", hint: "보낼 사진을 하나 눌러 골라요.", els: [title(os === "iphone" ? "사진" : "갤러리"), ...photos(14, 9, "p0", { alias: true })] },
];
const smsSend: Scene = {
  k: "free", os: "galaxy", bg: W, target: "send", hint: "화살표(보내기) 버튼을 눌러요.",
  els: [...chatHead, { id: "att", x: 50, y: 50, w: 30, h: 22, t: "photo", v: 0, r: "md", tap: false }, T("txt", 17, 86, 62, 10, "사진 보내요", { bg: "#f1f1f4", r: "full" }),
    T("plus", 3, 86, 12, 10, "＋", { al: undefined, fs: 1.3, fg: "#8a8f98" }), B("send", 82, 86, 14, 10, "", { r: "full", bg: "#3d7bd8", fg: "#fff", icon: PaperPlaneRight, is: 22, aria: "보내기" })],
};

// ── 카카오톡 ──
const kroom = (extra: El[], target: string, hint: string): Scene => ({
  k: "free", os: "kakao", bg: KBG, target, hint,
  els: [{ id: "bar", x: 0, y: 0, w: 100, h: 10, t: "box", bg: "rgba(255,255,255,.35)", r: "none" }, T("hd", 5, 1, 70, 8, "우리 가족", { fs: 1.15, fw: 800 }),
    T("b1", 5, 14, 60, 9, "주말에 다들 와요~", { bg: W, r: "xl", fs: 0.9 }), T("b2", 35, 26, 60, 9, "네 엄마 토요일에 갈게요", { bg: "#fee500", r: "xl", fs: 0.9 }),
    { id: "bot", x: 0, y: 86, w: 100, h: 14, t: "box", bg: W, r: "none" }, ...extra],
});
const kPlus = (hint = "입력칸 왼쪽 '＋'를 눌러요.") => kroom([B("plus", 2, 88, 12, 10, "", { icon: Plus, iw: "bold", is: 24, aria: "더하기", r: "full" }), T("in", 15, 88, 70, 10, "", { bg: "#f1f1f4", r: "full" })], "plus", hint);
const kMenu = (target: "album" | "call", hint: string) => kroom([
  { id: "panel", x: 0, y: 48, w: 100, h: 52, t: "box", bg: W, r: "none" },
  B("album", 6, 54, 26, 17, "앨범", { icon: Image, bg: "#7cc28f", fg: "#fff", r: "xl", fs: 0.8, why: target === "call" ? "영상통화는 '통화하기'에 있어요." : undefined }),
  B("cam", 37, 54, 26, 17, "카메라", { icon: Camera, bg: "#5aa0d8", fg: "#fff", r: "xl", fs: 0.8, why: "사진을 고르려면 '앨범'이에요." }),
  B("call", 68, 54, 26, 17, "통화하기", { icon: Phone, bg: "#e8735a", fg: "#fff", r: "xl", fs: 0.8, why: target === "album" ? "사진을 보내려면 '앨범'이에요." : undefined }),
], target, hint);

// ── 와이파이 ──
const pull = (os: "galaxy" | "iphone"): Scene => ({
  k: "free", os, bg: WALL, dark: true, target: "pull",
  hint: os === "galaxy" ? "화면 맨 위에 손가락을 대고 아래로 쓸어내려요." : "오른쪽 위 모서리에서 아래로 쓸어내려 '제어 센터'를 열어요.",
  els: [T("clock", 10, 30, 80, 14, "9:41", { al: undefined, fg: "#fff", fs: 2.6, fw: 300 }), T("date", 10, 45, 80, 7, "11월 25일 화요일", { al: undefined, fg: "#fff", fs: 0.95 }),
    os === "galaxy" ? B("pull", 3, 0, 94, 13, "↓ 여기서 아래로", { bg: "rgba(255,255,255,.22)", fg: "#fff", r: "xl", fs: 0.85, gesture: "pull-down" })
      : B("pull", 55, 0, 42, 13, "↓ 이 모서리에서", { bg: "rgba(255,255,255,.22)", fg: "#fff", r: "xl", fs: 0.8, gesture: "pull-down" })],
});
const quick: Scene = {
  k: "free", os: "galaxy", bg: "#1f2229", dark: true, target: "wifi", hint: "와이파이(부채꼴) 아이콘을 손가락으로 1초쯤 길게 눌러요.",
  els: [T("q", 6, 3, 80, 7, "빠른 설정", { fg: "#cfd3da", fs: 0.85 }),
    ...[["wifi", "와이파이", WifiHigh], ["bt", "블루투스", Bluetooth], ["sound", "소리", SpeakerSimpleHigh], ["torch", "손전등", Flashlight], ["rot", "화면 회전", DeviceRotate], ["plane", "비행기 탑재 모드", Airplane]]
      .map(([id, lb, ic], k) => B(id as string, 5 + (k % 3) * 31, 13 + Math.floor(k / 3) * 22, 28, 19, lb as string,
        { icon: ic as El["icon"], bg: id === "wifi" ? "#3d7bd8" : "#3a3e47", fg: "#fff", r: "xl", fs: 0.72, ...(id === "wifi" ? { gesture: "long" as const } : { why: "와이파이(부채꼴) 아이콘을 길게 눌러요." }) })),
    { id: "br", x: 6, y: 62, w: 88, h: 7, t: "box", bg: "#3a3e47", r: "full" }],
};
const wifiList = (os: "galaxy" | "iphone"): Scene => ({
  k: "free", os, bg: os === "iphone" ? I : G, target: "home", hint: "공유기나 벽에 붙은 이름 '우리집_WiFi'를 골라요.",
  els: [title(os === "iphone" ? "Wi-Fi" : "와이파이"), T("on", 5, 13, 90, 10, os === "iphone" ? "Wi-Fi                                  켬" : "사용 중", { bg: W, r: "xl", fs: 0.95 }),
    T("ls", 6, 26, 80, 6, "사용 가능한 네트워크", { fg: "#6b6f78", fs: 0.8 }),
    ...[["home", "우리집_WiFi"], ["nb", "이웃집 2.4G"], ["free", "FREE_무료WiFi"]].map(([id, lb], k) => B(id, 5, 33 + k * 13, 90, 12, lb, {
      icon: WifiHigh, al: "left", bg: W, fg: "#1c1916", r: "xl", fs: 1,
      ...(id === "home" ? {} : { why: id === "free" ? "이름을 모르는 무료 와이파이는 은행·결제 때 쓰지 않아요. 우리집 이름을 골라요." : "우리집 공유기에 적힌 이름과 다른 와이파이예요." }) }))],
});
const wifiPw = (filled: boolean): Scene => ({
  k: "free", os: "galaxy", bg: "linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.42)), #f4f4f6", dark: true, target: filled ? "connect" : "pw",
  hint: filled ? "비밀번호는 대·소문자까지 똑같이 적었어요. '연결'을 눌러요." : "'비밀번호' 칸을 눌러 공유기에 적힌 비밀번호를 적어요.",
  els: [{ id: "dlg", x: 6, y: 18, w: 88, h: 52, t: "box", bg: W, r: "xl" }, T("nm", 12, 21, 76, 9, "우리집_WiFi", { fs: 1.15, fw: 800 }),
    filled ? T("pw", 12, 33, 76, 11, "●●●●●●●●", { bg: "#f1f1f4", r: "md", fs: 1 }) : B("pw", 12, 33, 76, 11, "비밀번호", { t: "input", bg: "#f1f1f4", r: "md", fg: "#1c1916" }),
    T("eye", 12, 45, 76, 7, "대·소문자 구분해요", { fg: "#6b6f78", fs: 0.78, icon: Eye, is: 16 }),
    filled ? B("connect", 50, 56, 38, 11, "연결", { bg: "#3d7bd8", fg: "#fff", r: "xl" }) : T("connect", 50, 56, 38, 11, "연결", { bg: "#c9d6ea", fg: "#fff", r: "xl", al: undefined })],
});
const wifiDone: Scene = {
  k: "free", os: "galaxy", bg: WALL, dark: true, target: "icon", hint: "화면 위에 부채꼴 표시가 보이면 연결된 거예요. 그 표시를 눌러 확인해요.",
  els: [B("icon", 66, 1, 30, 10, "연결됨", { icon: WifiHigh, bg: "rgba(0,0,0,.28)", fg: "#fff", r: "full", fs: 0.8 }),
    T("clock", 10, 30, 80, 14, "9:41", { al: undefined, fg: "#fff", fs: 2.6, fw: 300 })],
};

// ── 사진 ──
const cam = (target: "shutter" | "flip", hint: string, selfie = false): Scene => ({
  k: "free", os: "galaxy", bg: "#0d0d0f", dark: true, target, hint,
  els: [{ id: "view", x: 0, y: 4, w: 100, h: 64, t: "photo", v: selfie ? 2 : 3, r: "none", tap: false }, T("mode", 30, 69, 40, 6, "사진", { al: undefined, fg: "#ffd34d", fs: 0.85 }),
    B("thumb", 10, 78, 14, 11, "", { t: "photo", v: 1, r: "md", aria: "최근 사진", why: "여기는 찍은 사진 보기예요." }),
    B("shutter", 39, 76, 22, 16, "", { r: "full", bg: "#fff", border: "4px solid #9aa0ab", aria: "찍기", ...(target === "flip" ? { why: "큰 동그라미는 '찍기'예요. 셀카로 바꾸려면 동그란 화살표 버튼이에요." } : {}) }),
    B("flip", 75, 78, 14, 11, "", { r: "full", bg: "rgba(255,255,255,.2)", fg: "#fff", icon: CameraRotate, is: 24, aria: "앞뒤 카메라 바꾸기", ...(target === "shutter" ? { why: "이건 셀카(앞 카메라)로 바꾸는 버튼이에요. 찍기는 큰 동그라미예요." } : {}) })],
});
const album = (os: "galaxy" | "iphone"): Scene => ({
  k: "free", os, bg: W, target: "new", hint: os === "galaxy" ? "방금 찍은 사진은 맨 앞(왼쪽 위)에 있어요. 눌러 보세요." : "방금 찍은 사진은 맨 끝(오른쪽 아래)에 있어요. 눌러 보세요.",
  els: [title(os === "iphone" ? "사진" : "갤러리"),
    ...photos(13, 9, "x", {}).map((e, k) => ({ ...e, id: (os === "galaxy" ? k === 0 : k === 8) ? "new" : `p${k}`, v: (os === "galaxy" ? k === 0 : k === 8) ? 3 : k + 7,
      why: "방금 찍은 사진은 " + (os === "galaxy" ? "맨 앞(왼쪽 위)" : "맨 끝(오른쪽 아래)") + "에 있어요." }))],
});
const del = (os: "galaxy" | "iphone"): Scene[] => [
  { k: "free", os, bg: "#0d0d0f", dark: true, target: "trash", hint: "아래 휴지통 버튼을 눌러요.",
    els: [{ id: "ph", x: 0, y: 8, w: 100, h: 62, t: "photo", v: 3, r: "none", tap: false },
      B("share", 8, 80, 18, 12, "", { icon: ShareNetwork, fg: "#fff", aria: "공유", why: "이건 남에게 보내는 '공유'예요. 지우려면 휴지통이에요." }),
      B("edit", 41, 80, 18, 12, "", { icon: PencilSimple, fg: "#fff", aria: "편집", why: "이건 '편집'이에요. 지우려면 휴지통이에요." }),
      B("trash", 74, 80, 18, 12, "", { icon: Trash, fg: "#fff", aria: "휴지통", r: "full" })] },
  { k: "free", os, bg: "#0d0d0f", dark: true, target: "ok", hint: `'${os === "galaxy" ? "휴지통으로 이동" : "사진 삭제"}'를 눌러요. 휴지통에 한동안 남아 되살릴 수 있어요.`,
    els: [{ id: "ph", x: 0, y: 8, w: 100, h: 62, t: "photo", v: 3, r: "none", tap: false }, { id: "dim", x: 0, y: 0, w: 100, h: 100, t: "box", bg: "rgba(0,0,0,.45)", r: "none" },
      { id: "dlg", x: 6, y: 52, w: 88, h: 42, t: "box", bg: W, r: "xl" }, T("q", 12, 56, 76, 9, "이 사진을 지울까요?", { fs: 1, fw: 800 }),
      B("ok", 10, 68, 80, 11, os === "galaxy" ? "휴지통으로 이동" : "사진 삭제", { fg: "#e5484d", bg: "#fdecec", r: "xl" }),
      B("cancel", 10, 81, 80, 10, "취소", { fg: "#1c1916", bg: "#f1f1f4", r: "xl", why: "'취소'는 안 지우고 돌아가요. 이번엔 지워 봐요." })] },
];

// ── 앱 설치·삭제 (안심은행 = 지어낸 은행) ──
const store = (os: "galaxy" | "iphone", typed: boolean): Scene => ({
  k: "free", os, bg: W, target: typed ? "go" : "search",
  hint: typed ? "'안심은행'이라고 적었어요. 돋보기(검색) 버튼을 눌러요." : "위쪽 검색창을 눌러요.",
  els: [title(os === "galaxy" ? "Play 스토어" : "App Store"),
    typed ? T("search", 5, 13, 74, 10, "안심은행", { bg: "#f1f1f4", r: "full", fs: 1 }) : B("search", 5, 13, 90, 10, "앱 검색", { t: "input", icon: MagnifyingGlass, is: 18, bg: "#f1f1f4", r: "full", fg: "#1c1916" }),
    ...(typed ? [B("go", 81, 13, 14, 10, "", { icon: MagnifyingGlass, iw: "bold" as const, bg: "#3d7bd8", fg: "#fff", r: "full" as const, aria: "검색" }), ...KEYS] : [
      T("rec", 5, 28, 90, 8, "추천 앱", { fw: 800 }), { id: "a1", x: 5, y: 38, w: 28, h: 16, t: "photo" as const, v: 4, r: "xl" as const, tap: false }, { id: "a2", x: 36, y: 38, w: 28, h: 16, t: "photo" as const, v: 5, r: "xl" as const, tap: false }]),
  ],
});
const results: Scene = {
  k: "free", os: "galaxy", bg: W, target: "real", hint: "만든 회사(개발자)가 '안심은행'인 진짜 앱을 골라요. 내려받은 수·평점도 봐요.",
  els: [title("'안심은행' 검색 결과", { fs: 1.05 }),
    // 글씨는 카드(버튼) 안에 — 따로 겹쳐 두면 반짝이는 카드가 위로 올라와 글씨를 가린다
    B("fake", 5, 13, 90, 22, "안심은행 빠른대출\n개발자: FastLoan Co\n1천+ · ★2.1", { al: "left", icon: Bank, is: 30, bg: "#fafafa", fg: "#1c1916", border: "1px solid #e3e3e8", r: "xl", fs: 0.85, fw: 700,
      aria: "안심은행 빠른대출 앱", why: "개발자가 'FastLoan Co'예요. 은행 앱은 개발자가 은행 이름이어야 해요. 이런 앱은 깔지 마세요." }),
    B("real", 5, 38, 90, 22, "안심은행\n개발자: 안심은행\n1000만+ · ★4.5", { al: "left", icon: Bank, is: 30, bg: "#fafafa", fg: "#1c1916", border: "1px solid #e3e3e8", r: "xl", fs: 0.85, fw: 700, aria: "안심은행 앱" })],
};
const appPage = (os: "galaxy" | "iphone"): Scene => ({
  k: "free", os, bg: W, target: "install", hint: `'${os === "galaxy" ? "설치" : "받기"}'를 눌러요.`,
  els: [{ id: "ic", x: 6, y: 4, w: 22, h: 16, t: "box", r: "xl", bg: "#3d7bd8", fg: "#fff", icon: Bank, is: 34 },
    T("n", 32, 5, 62, 8, "안심은행", { fs: 1.2, fw: 800 }), T("d", 32, 13, 62, 6, "개발자: 안심은행", { fs: 0.8, fg: "#6b6f78" }),
    B("install", 6, 25, 88, 11, os === "galaxy" ? "설치" : "받기", { bg: "#2f8f5b", fg: "#fff", r: os === "galaxy" ? "xl" : "full", fs: 1.05 }),
    T("info", 6, 40, 88, 8, "★4.5 · 1000만+ 다운로드", { fs: 0.85, fg: "#6b6f78", icon: Info, is: 16 }),
    { id: "s1", x: 6, y: 50, w: 42, h: 40, t: "photo", v: 1, r: "xl", tap: false }, { id: "s2", x: 52, y: 50, w: 42, h: 40, t: "photo", v: 4, r: "xl", tap: false }],
});
const homeIcons = (pressed: boolean): El[] => [
  ...[["i1", "캘린더", "#3d7bd8"], ["i2", "시계", "#3b3f4a"], ["bank", "안심은행", "#3d7bd8"], ["i4", "지도", "#2fa36b"]].map(([id, lb, c], k) =>
    B(id, 4 + k * 24, 6, 20, 17, lb, { icon: id === "bank" ? Bank : k === 3 ? Image : Camera, bg: c, fg: "#fff", r: "xl", fs: 0.68,
      ...(id === "bank" ? (pressed ? { tap: false } : { gesture: "long" as const }) : { why: "지울 앱 '안심은행'을 길게 눌러요." }) })),
  ...(pressed ? [{ id: "menu", x: 30, y: 26, w: 62, h: 30, t: "box" as const, bg: W, r: "xl" as const }] : []),
];
const uninstall = (os: "galaxy" | "iphone"): Scene[] => [
  { k: "free", os, bg: WALL, dark: true, target: "bank", hint: "지울 앱 '안심은행' 아이콘을 손가락으로 1초쯤 길게 눌러요.", els: homeIcons(false) },
  { k: "free", os, bg: WALL, dark: true, target: "rm", hint: `'${os === "galaxy" ? "설치 삭제" : "앱 제거"}'를 눌러요.`,
    els: [...homeIcons(true), B("info", 32, 28, 58, 12, "앱 정보", { al: "left", fg: "#1c1916", fs: 0.9, why: `지우려면 '${os === "galaxy" ? "설치 삭제" : "앱 제거"}'예요.` }),
      B("rm", 32, 42, 58, 12, os === "galaxy" ? "설치 삭제" : "앱 제거", { al: "left", fg: "#e5484d", fs: 0.9 })] },
  ...(os === "iphone" ? [{ k: "free" as const, os, bg: "linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,.45)), " + WALL, dark: true, target: "rm2", hint: "'앱 삭제'를 눌러요.",
    els: [{ id: "dlg", x: 8, y: 30, w: 84, h: 40, t: "box" as const, bg: W, r: "xl" as const }, T("q", 12, 33, 76, 9, "'안심은행'을 제거할까요?", { fs: 0.95, fw: 800, al: undefined }),
      B("rm2", 12, 45, 76, 10, "앱 삭제", { fg: "#e5484d", bg: "#fdecec", r: "xl" }),
      B("home", 12, 57, 76, 10, "홈 화면에서 제거", { fg: "#0a6cf0", bg: "#eef4fe", r: "xl", why: "이건 아이콘만 숨겨요. 완전히 지우려면 '앱 삭제'예요." })] } as Scene] : []),
];

// ── 화면 잠금 ──
const pin: Scene = {
  k: "free", os: "galaxy", bg: W, target: "p3", hint: "생일·전화번호·1234처럼 쉬운 숫자는 피해요. 나만 아는 숫자를 골라 보세요.",
  els: [title("새 PIN 고르기"), T("s", 5, 12, 90, 8, "어떤 번호가 안전할까요?", { fg: "#6b6f78", fs: 0.9 }),
    B("p1", 5, 23, 90, 14, "1 2 3 4", { bg: "#f1f1f4", r: "xl", fs: 1.3, why: "1234는 누구나 제일 먼저 눌러 보는 번호예요." }),
    B("p2", 5, 40, 90, 14, "0 5 0 3  (내 생일)", { bg: "#f1f1f4", r: "xl", fs: 1.1, why: "생일은 남도 알 수 있어요(신분증·문자에 나와요)." }),
    B("p3", 5, 57, 90, 14, "8 2 7 5  (나만 아는 숫자)", { bg: "#f1f1f4", r: "xl", fs: 1.1 }),
    T("tip", 5, 76, 90, 14, "정한 번호는 가족과 정한 곳에 따로 적어 두세요.", { fg: "#6b6f78", fs: 0.85 })],
};

// ── QR (주소는 .example — 인터넷 예시용으로 정해 둔 이름) ──
const qrAim: Scene = {
  k: "free", os: "galaxy", bg: "#3a3128", dark: true, target: "qr", hint: "QR코드가 화면 가운데 오도록 비추고, QR을 눌러 봐요.",
  els: [{ id: "card", x: 18, y: 8, w: 64, h: 62, t: "box", bg: "#fff8ec", r: "xl" }, T("shop", 18, 10, 64, 8, "꿈결분식 메뉴판", { al: undefined, fs: 1, fw: 800 }),
    { id: "qr", x: 30, y: 20, w: 40, h: 34, t: "qr", r: "md", aria: "QR코드" }, T("s", 18, 56, 64, 8, "QR로 메뉴 보기", { al: undefined, fs: 0.8, fg: "#6b6f78" }),
    { id: "sh", x: 39, y: 78, w: 22, h: 16, t: "box", r: "full", bg: "#fff", border: "4px solid #9aa0ab" }],
};
const qrPop = (good: boolean): Scene => ({
  k: "free", os: "galaxy", bg: "#3a3128", dark: true, target: good ? "open" : "close",
  hint: good ? "가게 이름(꿈결분식 = kkumgyeol)과 주소가 맞아요. 이럴 땐 '열기'를 눌러요." : "이번엔 주차장에 붙은 '과태료 납부' QR이에요. 주소가 기관 이름과 맞는지 보세요.",
  els: [{ id: "card", x: 18, y: 6, w: 64, h: 44, t: "box", bg: good ? "#fff8ec" : "#fff3c4", r: "xl" },
    T("shop", 18, 8, 64, 8, good ? "꿈결분식 메뉴판" : "주차 위반 과태료 납부", { al: undefined, fs: 0.95, fw: 800 }),
    { id: "q", x: 34, y: 18, w: 32, h: 27, t: "qr", r: "md", tap: false },
    { id: "pop", x: 4, y: 56, w: 92, h: 40, t: "box", bg: W, r: "xl" }, T("u", 8, 58, 84, 9, good ? "menu.kkumgyeol.example" : "pay-fine-now.example", { fs: 0.95, fw: 800, fg: good ? "#0a6cf0" : "#b3121f" }),
    T("u2", 8, 67, 84, 7, "이 주소로 이동할까요?", { fs: 0.8, fg: "#6b6f78" }),
    B("open", 8, 77, 40, 13, "열기", { bg: "#3d7bd8", fg: "#fff", r: "xl", ...(good ? {} : { why: "기관 이름과 주소가 달라요. 이런 QR은 열지 말고 닫아요(큐싱)." }) }),
    B("close", 52, 77, 40, 13, "닫기", { bg: "#f1f1f4", fg: "#1c1916", r: "xl", ...(good ? { why: "이건 가게 이름과 맞는 주소라 열어도 돼요." } : {}) })],
});

// ── 지도 (꿈결시장 = 지어낸 장소) ──
const mapBase = (extra: El[], target: string, hint: string, os: "galaxy" | "iphone" = "galaxy"): Scene => ({
  k: "free", os, bg: "#eef2e6", target, hint, els: [{ id: "m", x: 0, y: 0, w: 100, h: 100, t: "map", tap: false }, ...extra],
});
const mapSearch = mapBase([B("search", 5, 3, 90, 11, "장소, 주소 검색", { t: "input", icon: MagnifyingGlass, is: 18, bg: W, r: "full", fg: "#1c1916" })], "search", "위쪽 검색창을 눌러요.");
const mapResults: Scene = {
  k: "free", os: "galaxy", bg: W, target: "r1", hint: "가고 싶은 '꿈결시장'을 눌러요.",
  els: [T("q", 5, 3, 90, 11, "꿈결시장", { bg: "#f1f1f4", r: "full", icon: MagnifyingGlass, is: 18 }),
    B("r1", 5, 18, 90, 14, "꿈결시장\n전통시장 · 1.2km", { al: "left", bg: W, border: "1px solid #e3e3e8", r: "xl", fg: "#1c1916", fs: 0.92, icon: MapPin, is: 22 }),
    B("r2", 5, 35, 90, 14, "꿈결시장 주차장\n주차장 · 1.3km", { al: "left", bg: W, border: "1px solid #e3e3e8", r: "xl", fg: "#1c1916", fs: 0.92, why: "주차장이 아니라 시장을 골라요." })],
};
const mapPlace = mapBase([{ id: "pin", x: 44, y: 30, w: 12, h: 10, t: "box", icon: MapPin, is: 36, fg: "#e5484d" },
  { id: "card", x: 0, y: 62, w: 100, h: 38, t: "box", bg: W, r: "none" }, T("n", 5, 64, 70, 9, "꿈결시장", { fs: 1.2, fw: 800 }), T("d", 5, 73, 70, 7, "전통시장 · 1.2km", { fs: 0.8, fg: "#6b6f78" }),
  B("start", 5, 84, 43, 12, "출발", { bg: "#f1f1f4", fg: "#1c1916", r: "xl", why: "'출발'은 여기서 떠날 때예요. 가려면 '도착'(길찾기)을 눌러요." }),
  B("arrive", 52, 84, 43, 12, "도착", { bg: "#3d7bd8", fg: "#fff", r: "xl" })], "arrive", "'도착'(길찾기)을 누르면 출발지가 지금 위치로 잡혀요.");
const mapRoute = mapBase([{ id: "top", x: 0, y: 0, w: 100, h: 30, t: "box", bg: W, r: "none" }, T("f", 5, 2, 90, 7, "내 위치 → 꿈결시장", { fs: 0.95, fw: 800 }),
  B("bus", 5, 12, 29, 13, "대중교통", { icon: Bus, bg: "#eef4fe", fg: "#0a6cf0", r: "xl", fs: 0.8 }),
  B("car", 36, 12, 29, 13, "자동차", { icon: Car, bg: "#f1f1f4", fg: "#1c1916", r: "xl", fs: 0.8, why: "자동차는 직접 운전할 때예요. 버스·지하철은 '대중교통'이에요." }),
  B("walk", 67, 12, 28, 13, "도보", { icon: PersonSimpleWalk, bg: "#f1f1f4", fg: "#1c1916", r: "xl", fs: 0.8, why: "걸어서 갈 때는 '도보'예요. 이번엔 버스로 가 봐요." }),
  { id: "res", x: 0, y: 70, w: 100, h: 30, t: "box", bg: W, r: "none" }, T("r", 5, 73, 90, 14, "버스 23분 · 1번 갈아타요\n12번 버스 → 꿈결시장 정류장", { fs: 0.85 })], "bus", "버스·지하철로 가려면 '대중교통'을 눌러 시간과 갈아타는 곳을 봐요.");

const both = (sc: Scene | Scene[]): StepScreens => ({ both: Array.isArray(sc) ? sc : [sc] });
const per = (g: Scene | Scene[], i: Scene | Scene[]): StepScreens => ({ galaxy: Array.isArray(g) ? g : [g], iphone: Array.isArray(i) ? i : [i] });

export const MORE_SCREENS: Record<string, StepScreens[]> = {
  s_call: [
    both({ k: "home", apps: HOME_G, dock: DOCK, target: "phone", hint: "초록색 수화기 모양 '전화'를 눌러요." }),
    both({ k: "keypad", os: "galaxy", number: "01000001234", then: "call", hint: "연습 번호를 차례로 누르고, 마지막에 초록 수화기 버튼을 눌러요." }),
    per(callIn("galaxy"), callIn("iphone")),
    both([{ k: "keypad", os: "galaxy", number: "01000001234", then: "add", hint: "번호를 누른 뒤 위쪽 '연락처에 추가'를 눌러요." }, contactForm(false), contactForm(true)]),
    both(contactCard),
  ],
  s_sms: [
    both({ k: "home", apps: HOME_G, dock: DOCK, target: "sms", hint: "말풍선 모양 '메시지'를 눌러요." }),
    per([smsList("galaxy"), pickTo], [smsList("iphone"), pickTo]),
    both(smsWrite),
    per(smsPhoto("galaxy"), smsPhoto("iphone")),
    both(smsSend),
  ],
  s_kakao: [
    both([
      { k: "list", os: "kakao", title: "친구", groups: [[{ id: "me", label: "내 프로필", icon: UserCircle, bg: "#9aa0ab" }], [{ id: "f1", label: "큰딸", icon: UserCircle, bg: "#c9b8a6", why: "대화방은 아래 말풍선(채팅)에 모여 있어요." }]],
        tabs: KAKAO_TABS, target: "chats", hint: "아래 말풍선 모양 '채팅'을 눌러요." },
      { k: "list", os: "kakao", title: "채팅", groups: [[{ id: "family", label: "우리 가족", sub: "주말에 다들 와요~", icon: UserCircle, bg: "#e8b86a" },
        { id: "d1", label: "큰딸", sub: "엄마 내일 갈게요", icon: UserCircle, bg: "#c9b8a6", why: "이번엔 '우리 가족' 방을 열어 봐요." },
        { id: "d2", label: "동창회", sub: "다음 달 모임", icon: UserCircle, bg: "#9cc9f0", why: "이번엔 '우리 가족' 방을 열어 봐요." }]], tabs: KAKAO_TABS, target: "family", hint: "'우리 가족' 대화방을 눌러요." },
    ]),
    both([kPlus(), kMenu("album", "'앨범'을 눌러요."),
      { k: "free", os: "kakao", bg: W, target: "p0", hint: "보낼 사진을 하나 눌러 골라요.", els: [title("앨범"), ...photos(14, 9, "p0", { alias: true })] },
      { k: "free", os: "kakao", bg: W, target: "send", hint: "사진을 골랐어요. 아래 '전송'을 눌러요.",
        els: [title("앨범"), ...photos(14, 6, "sel", {}).map(e => ({ ...e, tap: false, border: e.id === "sel" ? "4px solid #fee500" : undefined })),
          B("send", 5, 84, 90, 12, "전송", { bg: "#fee500", fg: "#1c1916", r: "xl", fs: 1.05 })] }]),
    both([kPlus(), kMenu("call", "'통화하기'를 눌러요."),
      kroom([{ id: "pop", x: 6, y: 44, w: 88, h: 40, t: "box", bg: W, r: "xl" }, T("q", 10, 47, 80, 8, "통화하기", { fw: 800 }),
        B("voice", 10, 57, 80, 11, "보이스톡", { icon: Phone, al: "left", bg: "#f1f1f4", r: "xl", fg: "#1c1916", why: "보이스톡은 목소리만 들려요. 얼굴을 보려면 '페이스톡'이에요." }),
        B("face", 10, 70, 80, 11, "페이스톡", { icon: VideoCamera, al: "left", bg: "#f1f1f4", r: "xl", fg: "#1c1916" })], "face", "얼굴 보며 통화하려면 '페이스톡'을 눌러요.")]),
    both(KAKAO_FONT),
  ],
  s_wifi: [
    per(pull("galaxy"), pull("iphone")),
    { galaxy: [quick], iphone: [{ k: "list", os: "iphone", title: "설정", groups: I_SETTINGS, target: "wifi", hint: "'Wi-Fi'를 눌러 목록을 봐요." }] },
    per([wifiList("galaxy"), wifiPw(false), wifiPw(true)], [wifiList("iphone"), wifiPw(false), wifiPw(true)]),
    both(wifiDone),
  ],
  s_photo: [
    per(home("galaxy", "camera", "카메라 모양 앱을 눌러요."), home("iphone", "camera", "카메라 모양 앱을 눌러요.")),
    both(cam("shutter", "화면 아래 큰 동그라미 버튼을 눌러 찍어요.")),
    both(cam("flip", "동그란 화살표 버튼을 누르면 앞 카메라(셀카)로 바뀌어요.")),
    per([home("galaxy", "gallery", "'갤러리' 앱을 눌러요."), album("galaxy")], [home("iphone", "gallery", "'사진' 앱을 눌러요."), album("iphone")]),
    per(del("galaxy"), del("iphone")),
  ],
  s_app: [
    per(home("galaxy", "store", "'Play 스토어'를 눌러 열어요."), home("iphone", "store", "'App Store'를 눌러 열어요.")),
    per([store("galaxy", false), store("galaxy", true)], [store("iphone", false), store("iphone", true)]),
    both(results),
    per(appPage("galaxy"), appPage("iphone")),
    per(uninstall("galaxy"), uninstall("iphone")),
  ],
  s_lock: [
    per(home("galaxy", "settings", "'설정' 앱을 눌러요."), home("iphone", "settings", "'설정' 앱을 눌러요.")),
    per([{ k: "list", os: "galaxy", title: "설정", groups: G_SETTINGS, target: "lock", hint: "'잠금 화면'을 눌러요." },
      { k: "list", os: "galaxy", title: "잠금 화면", back: "설정", groups: [[{ id: "method", label: "화면 잠금 방식", sub: "밀기" }, { id: "deco", label: "잠금화면 꾸미기" }], [{ id: "noti", label: "알림" }]], target: "method", hint: "'화면 잠금 방식'을 눌러요." }],
      { k: "list", os: "iphone", title: "설정", groups: I_SETTINGS, target: "faceid", hint: "'Face ID 및 암호'를 눌러요." }),
    per({ k: "list", os: "galaxy", title: "화면 잠금 방식", back: "잠금 화면", target: "pinR", hint: "'PIN'(숫자 비밀번호)을 골라요. 지문·얼굴은 PIN을 정한 뒤 더할 수 있어요.",
        groups: [[{ id: "swipe", label: "밀기", why: "'밀기'는 아무나 열 수 있어요." }, { id: "pattern", label: "패턴" }, { id: "pinR", label: "PIN" }, { id: "pw", label: "비밀번호" }, { id: "none", label: "없음", why: "'없음'은 잠금이 없어요." }],
          [{ id: "face", label: "얼굴 인식" }, { id: "finger", label: "지문" }]] },
      { k: "list", os: "iphone", title: "Face ID 및 암호", back: "설정", target: "on", hint: "'암호 켜기'를 눌러요.",
        groups: [[{ id: "setup", label: "Face ID 설정" }], [{ id: "on", label: "암호 켜기" }]] }),
    both(pin),
  ],
  l_qr: [
    per(home("galaxy", "camera", "기본 카메라 앱을 열어요."), home("iphone", "camera", "기본 카메라 앱을 열어요.")),
    both(qrAim),
    both([qrPop(true), qrPop(false)]),
  ],
  l_map: [
    per(home("galaxy", "map", "'지도' 앱을 눌러요."), home("iphone", "map", "'지도' 앱을 눌러요.")),
    both([mapSearch, mapResults]),
    both(mapPlace),
    both(mapRoute),
  ],
};
