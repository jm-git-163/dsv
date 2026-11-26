// 배움 교실 '휴대폰 따라 하기' 화면: 강의 단계마다 실제 휴대폰 화면과 같은 배치의 그림 화면을 띄우고, 어르신이 직접 눌러 보게 한다.
// 글로만 '설정 → 디스플레이 → …'를 읽는 것보다, 누를 곳이 화면 어디에 있는지 보는 게 훨씬 쉽다(사용자 지적 2026-11-25).
// - 메뉴 이름·순서는 강의 출처(data/lessons.json 의 source)와 같은 이름만 쓴다. 기종·버전마다 조금 다를 수 있다는 안내는 강의 note.
// - 실제 화면 캡처가 아니라 같은 배치로 다시 그린 연습용 화면(상표 그림·사진 없음).
// 한 단계 = 장면 여러 개(누를 때마다 다음 장면). 마지막 장면을 끝내면 그 단계 '해냈어요'.
import type { Icon } from "@phosphor-icons/react";
import { GearSix, Sun, WifiHigh, Bell, SpeakerHigh, BatteryFull, Palette, House, LockSimple, Phone, ChatCircle, Camera, Image, Calendar,
  Clock, MapPin, Bluetooth, PersonArmsSpread, TextAa, MagnifyingGlass, SquaresFour, Fingerprint, UserCircle, Moon, ChatsCircle, DotsThree } from "@phosphor-icons/react";

export type App = { id: string; label: string; icon: Icon; bg: string; why?: string; as?: string };
export type Row = { id: string; label: string; sub?: string; icon?: Icon; bg?: string; toggle?: boolean; why?: string };
/** 자유 배치 화면의 부품. x·y·w·h 는 화면(상태 줄 아래) 대비 %. why = 이걸 잘못 눌렀을 때 들려줄 설명 */
export type El = {
  id: string; x: number; y: number; w: number; h: number;
  t?: "btn" | "text" | "box" | "photo" | "input" | "qr" | "map" | "track"; tap?: boolean;
  label?: string; aria?: string; icon?: Icon; is?: number; iw?: "fill" | "bold" | "regular";
  bg?: string; fg?: string; border?: string; r?: "full" | "xl" | "md" | "none"; fs?: number; fw?: number; al?: "left";
  v?: number; gesture?: "swipe-right" | "swipe-up" | "swipe-any" | "pull-down" | "long"; why?: string;
  /** 이걸 눌러도 target 을 누른 것으로 친다(사진 여러 장 중 아무거나 등) */ as?: string;
};
export type Scene =
  | { k: "free"; os: "galaxy" | "iphone" | "kakao"; bg: string; dark?: boolean; els: El[]; target: string; hint: string }
  | { k: "keypad"; os: "galaxy" | "iphone"; number: string; then: "call" | "add"; hint: string }
  | { k: "home"; apps: App[]; dock?: App[]; target: string; hint: string }
  | { k: "list"; os: "galaxy" | "iphone" | "kakao"; title: string; back?: string; top?: { id: string; icon: Icon; label: string }[];
      groups: Row[][]; tabs?: { id: string; label: string; icon: Icon }[]; target: string; hint: string }
  | { k: "slider"; os: "galaxy" | "iphone" | "kakao"; title: string; back?: string; sample: string; label: string; steps: number; start: number; goal: number; hint: string;
      extra?: Row[] };
export type StepScreens = { galaxy?: Scene[]; iphone?: Scene[]; both?: Scene[] };

// ── 공용 부품 ──
export const HOME_APPS: App[] = [
  { id: "calendar", label: "캘린더", icon: Calendar, bg: "#3d7bd8" }, { id: "clock", label: "시계", icon: Clock, bg: "#3b3f4a" },
  { id: "gallery", label: "갤러리", icon: Image, bg: "#d9457e" }, { id: "map", label: "지도", icon: MapPin, bg: "#2fa36b" },
  { id: "camera", label: "카메라", icon: Camera, bg: "#5b5f6b" }, { id: "settings", label: "설정", icon: GearSix, bg: "#6c7383" },
  { id: "kakao", label: "카카오톡", icon: ChatsCircle, bg: "#f2c94c" }, { id: "store", label: "앱 장터", icon: SquaresFour, bg: "#4f8cf0" },
];
export const DOCK: App[] = [
  { id: "phone", label: "전화", icon: Phone, bg: "#2fa36b" }, { id: "sms", label: "메시지", icon: ChatCircle, bg: "#3d7bd8" },
  { id: "camera2", label: "카메라", icon: Camera, bg: "#5b5f6b", as: "camera" },
];
const homeTo = (target: string, label: string): Scene => ({ k: "home", apps: HOME_APPS, dock: DOCK, target, hint: `톱니바퀴 모양 '${label}'을 눌러 보세요.` });
// 기종별 홈 화면(앱 이름이 다른 것: 갤러리↔사진, Play 스토어↔App Store)
export const HOME_I: App[] = HOME_APPS.map(a => a.id === "gallery" ? { ...a, label: "사진" } : a.id === "store" ? { ...a, label: "App Store" } : a);
export const HOME_G: App[] = HOME_APPS.map(a => a.id === "store" ? { ...a, label: "Play 스토어" } : a);
export const home = (os: "galaxy" | "iphone", target: string, hint: string): Scene => ({ k: "home", apps: os === "iphone" ? HOME_I : HOME_G, dock: DOCK, target, hint });

export const G_SETTINGS: Row[][] = [
  [{ id: "conn", label: "연결", sub: "와이파이 · 블루투스", icon: WifiHigh, bg: "#3d7bd8" }, { id: "devices", label: "연결된 기기", icon: Bluetooth, bg: "#3d7bd8" }],
  [{ id: "sound", label: "소리 및 진동", icon: SpeakerHigh, bg: "#8a5cd6" }, { id: "noti", label: "알림", icon: Bell, bg: "#e36b55" },
   { id: "display", label: "디스플레이", sub: "밝기 · 글자 크기", icon: Sun, bg: "#2fa36b" }, { id: "battery", label: "배터리", icon: BatteryFull, bg: "#2fa36b" }],
  [{ id: "wall", label: "배경화면 및 스타일", icon: Palette, bg: "#d9457e" }, { id: "home", label: "홈 화면", icon: House, bg: "#3d7bd8" },
   { id: "lock", label: "잠금 화면", icon: LockSimple, bg: "#3d7bd8" }],
];
export const G_DISPLAY: Row[][] = [
  [{ id: "mode", label: "라이트 / 다크 모드", icon: Moon, bg: "#5b5f6b" }, { id: "bright", label: "밝기" }],
  [{ id: "fontstyle", label: "글자 크기와 스타일", icon: TextAa, bg: "#2fa36b" }, { id: "zoom", label: "화면 크게/작게" }, { id: "full", label: "전체 화면 앱" }],
];
export const I_SETTINGS: Row[][] = [
  [{ id: "me", label: "내 이름", sub: "Apple 계정", icon: UserCircle, bg: "#9aa0ab" }],
  [{ id: "wifi", label: "Wi-Fi", icon: WifiHigh, bg: "#3d7bd8" }, { id: "bt", label: "Bluetooth", icon: Bluetooth, bg: "#3d7bd8" }],
  [{ id: "general", label: "일반", icon: GearSix, bg: "#8e939d" }, { id: "access", label: "손쉬운 사용", icon: PersonArmsSpread, bg: "#3d7bd8" },
   { id: "display", label: "디스플레이 및 밝기", icon: Sun, bg: "#3d7bd8" }, { id: "home", label: "홈 화면 및 앱 보관함", icon: House, bg: "#6457d6" },
   { id: "search", label: "검색", icon: MagnifyingGlass, bg: "#8e939d" }, { id: "faceid", label: "Face ID 및 암호", icon: Fingerprint, bg: "#2fa36b" }],
];
export const I_DISPLAY: Row[][] = [
  [{ id: "look", label: "모양", sub: "라이트 · 다크" }],
  [{ id: "textsize", label: "텍스트 크기" }, { id: "bold", label: "볼드체 텍스트", toggle: true }],
  [{ id: "bright", label: "밝기" }],
];
export const I_ACCESS: Row[][] = [
  [{ id: "voice", label: "VoiceOver" }, { id: "zoomA", label: "확대/축소" }, { id: "dtext", label: "디스플레이 및 텍스트 크기", icon: TextAa, bg: "#3d7bd8" }],
  [{ id: "motion", label: "동작" }, { id: "spoken", label: "말하기 콘텐츠" }],
];
export const KAKAO_TABS = [
  { id: "friends", label: "친구", icon: UserCircle }, { id: "chats", label: "채팅", icon: ChatCircle },
  { id: "now", label: "지금", icon: Clock }, { id: "shop", label: "쇼핑", icon: SquaresFour }, { id: "more", label: "더보기", icon: DotsThree },
];

// ── 강의별 화면 ──
export const LESSON_SCREENS: Record<string, StepScreens[]> = {
  s_font: [
    // 1. 설정 열기
    { both: [homeTo("settings", "설정")] },
    // 2. 글자 크기 메뉴로
    {
      galaxy: [
        { k: "list", os: "galaxy", title: "설정", groups: G_SETTINGS, target: "display", hint: "'디스플레이'를 눌러요." },
        { k: "list", os: "galaxy", title: "디스플레이", back: "설정", groups: G_DISPLAY, target: "fontstyle", hint: "'글자 크기와 스타일'을 눌러요." },
      ],
      iphone: [
        { k: "list", os: "iphone", title: "설정", groups: I_SETTINGS, target: "display", hint: "'디스플레이 및 밝기'를 눌러요." },
        { k: "list", os: "iphone", title: "디스플레이 및 밝기", back: "설정", groups: I_DISPLAY, target: "textsize", hint: "'텍스트 크기'를 눌러요." },
      ],
    },
    // 3. 막대를 오른쪽으로
    {
      galaxy: [{ k: "slider", os: "galaxy", title: "글자 크기와 스타일", back: "디스플레이", sample: "안녕하세요. 글자가 이만큼 커져요.", label: "글자 크기", steps: 8, start: 2, goal: 5,
        hint: "막대의 동그라미를 손가락으로 눌러 오른쪽으로 밀어 보세요.", extra: [{ id: "boldG", label: "굵은 글씨", toggle: true }] }],
      iphone: [{ k: "slider", os: "iphone", title: "텍스트 크기", back: "디스플레이 및 밝기", sample: "아래의 슬라이더를 드래그하면 글자 크기가 바뀌어요.", label: "", steps: 7, start: 3, goal: 5,
        hint: "아래 막대의 동그라미를 오른쪽으로 밀어 보세요." }],
    },
    // 4. 더 크게(선택)
    {
      galaxy: [{ k: "list", os: "galaxy", title: "디스플레이", back: "설정", groups: G_DISPLAY, target: "zoom", hint: "'화면 크게/작게'를 누르면 버튼까지 커져요." }],
      iphone: [
        { k: "list", os: "iphone", title: "설정", groups: I_SETTINGS, target: "access", hint: "'손쉬운 사용'을 눌러요." },
        { k: "list", os: "iphone", title: "손쉬운 사용", back: "설정", groups: I_ACCESS, target: "dtext", hint: "'디스플레이 및 텍스트 크기'를 눌러요." },
        { k: "list", os: "iphone", title: "디스플레이 및 텍스트 크기", back: "손쉬운 사용", groups: [[{ id: "bold", label: "볼드체 텍스트", toggle: true }, { id: "bigger", label: "더 큰 텍스트" }]], target: "bigger", hint: "'더 큰 텍스트'를 눌러 켜요." },
      ],
    },
    // 5. 카카오톡 글자
    {
      both: [
        { k: "list", os: "kakao", title: "친구", top: [{ id: "search", icon: MagnifyingGlass, label: "찾기" }], groups: [[{ id: "me", label: "내 프로필", icon: UserCircle, bg: "#9aa0ab" }], [{ id: "f1", label: "큰딸", icon: UserCircle, bg: "#c9b8a6" }, { id: "f2", label: "손자", icon: UserCircle, bg: "#c9b8a6" }]],
          tabs: KAKAO_TABS, target: "more", hint: "오른쪽 아래 '…(더보기)'를 눌러요." },
        { k: "list", os: "kakao", title: "더보기", top: [{ id: "gear", icon: GearSix, label: "설정" }], groups: [[{ id: "wallet", label: "지갑" }, { id: "gift", label: "선물하기" }]],
          tabs: KAKAO_TABS, target: "gear", hint: "오른쪽 위 톱니바퀴(설정)를 눌러요." },
        { k: "list", os: "kakao", title: "설정", back: "더보기", groups: [[{ id: "noticeK", label: "공지사항" }, { id: "noti", label: "알림" }, { id: "screen", label: "화면" }, { id: "privacy", label: "개인/보안" }]], target: "screen", hint: "'화면'을 눌러요." },
        { k: "slider", os: "kakao", title: "글자크기", back: "화면", sample: "엄마 저녁 드셨어요?", label: "글자크기", steps: 6, start: 2, goal: 4, hint: "막대를 오른쪽으로 밀어 대화 글자를 키워 보세요." },
      ],
    },
  ],
};

// 카카오톡 글자 크게(더보기 → 설정 → 화면 → 글자크기): 카카오톡 강의에서도 같은 화면을 쓴다
export const KAKAO_FONT: Scene[] = LESSON_SCREENS.s_font[4].both!;
