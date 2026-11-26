import {
  Coffee, Taxi, PhoneCall, EnvelopeSimple, Wallet, Hospital, ShieldCheck, GraduationCap, Television, DeviceMobile,
  PersonSimpleWalk, Barbell, ForkKnife, PawPrint, ChatCircleText, FirstAidKit, HandCoins, Info, Trophy, GearSix, LockKey, Sparkle, type Icon,
} from "@phosphor-icons/react";
import type { Tone } from "@/components/IconTile";

// 앱의 모든 기능 목록(한 곳에서 관리). v26부터 모든 화면이 React. 기존 앱 바로가기(/?go=…)는 안전망으로만 남김.
export type Item = { id: string; title: string; sub: string; icon: Icon; tone: Tone; to: string; img?: string };
export const ITEMS: Record<string, Item> = {
  kiosk: { id: "kiosk", title: "카페 키오스크", sub: "메뉴 고르고 카드 결제", icon: Coffee, tone: "coral", to: "/kiosk", img: "kiosk.jpg" },
  hospital: { id: "hospital", title: "병원 키오스크", sub: "접수·수납·처방전", icon: Hospital, tone: "sky", to: "/hospital", img: "center.jpg" },
  taxi: { id: "taxi", title: "택시 부르기", sub: "목적지·차량 번호 확인", icon: Taxi, tone: "honey", to: "/taxi", img: "taxi.jpg" },
  bank: { id: "bank", title: "안심 송금 연습", sub: "용돈 보내기·가족 사칭 문자", icon: Wallet, tone: "violet", to: "/bank" },
  scam: { id: "scam", title: "사기 전화 막기", sub: "AI 가상 통화로 연습", icon: PhoneCall, tone: "violet", to: "/scam", img: "scamcall.jpg" },
  smish: { id: "smish", title: "진짜? 가짜? 문자", sub: "문자 퀴즈 5문제", icon: EnvelopeSimple, tone: "danger", to: "/smish", img: "smish.jpg" },
  guard: { id: "guard", title: "내 돈 지킴이", sub: "사기 오기 전에 해 두기 8가지", icon: ShieldCheck, tone: "teal", to: "/guard" },
  classroom: { id: "classroom", title: "배움 교실", sub: "35강 · 복지관 수업처럼 차근차근", icon: GraduationCap, tone: "violet", to: "/classroom", img: "classroom.jpg" },
  tv: { id: "tv", title: "안심이 TV", sub: "1분 영상 7편 · 큰 자막", icon: Television, tone: "danger", to: "/tv" },
  apps: { id: "apps", title: "내 휴대폰 앱", sub: "사진으로 앱 사용법", icon: DeviceMobile, tone: "sky", to: "/assistant/apps" },
  step: { id: "step", title: "꿈결 스텝", sub: "한옥 마당 3D 산책 · 처음엔 와이파이에서(약 70MB)", icon: Sparkle, tone: "violet", to: "/static/dreamstep/index.html?dsv=1", img: "step.jpg" },
  walk: { id: "walk", title: "꿈결 산책 게임", sub: "한 번 누르면 폴짝", icon: PersonSimpleWalk, tone: "honey", to: "/walk", img: "walk.jpg" },
  move: { id: "move", title: "몸 풀기 체조", sub: "앉아서 하는 5분 체조", icon: Barbell, tone: "teal", to: "/move", img: "stretch.jpg" },
  cook: { id: "cook", title: "절기 요리 놀이", sub: "동지 팥죽 만들기", icon: ForkKnife, tone: "coral", to: "/cook", img: "cook_dongji.jpg" },
  pet: { id: "pet", title: "반려동물 친구", sub: "15종 · 밥 주고 산책하기", icon: PawPrint, tone: "honey", to: "/pet" },
  talk: { id: "talk", title: "말벗 안심이", sub: "심심할 때 도란도란", icon: ChatCircleText, tone: "teal", to: "/talk", img: "companion.jpg" },
  health: { id: "health", title: "건강·날씨", sub: "내 동네 날씨 맞춤", icon: FirstAidKit, tone: "sky", to: "/health", img: "health.jpg" },
  benefit: { id: "benefit", title: "어르신 혜택", sub: "기초연금·돌봄·일자리", icon: HandCoins, tone: "teal", to: "/benefit", img: "benefit.jpg" },
  info: { id: "info", title: "안심 정보", sub: "신고 번호 112·118·1332", icon: Info, tone: "sky", to: "/info" },
  brag: { id: "brag", title: "가족에게 자랑", sub: "성적표 카톡 보내기", icon: Trophy, tone: "coral", to: "/brag", img: "family.jpg" },
  promise: { id: "promise", title: "안심 약속", sub: "진짜 돈·내 정보·AI, 걱정 5가지 답", icon: LockKey, tone: "teal", to: "/promise" },
  set: { id: "set", title: "글자·소리 설정", sub: "글자 크기·음성·효과음", icon: GearSix, tone: "sky", to: "/me" },
};
export const GROUPS = {
  practice: [
    // v30: 생활 연습이 먼저, 사기 예방은 맨 아래 한 곳(짧게)
    { title: "실전처럼 연습", hint: "틀려도 괜찮아요 · 진짜 돈은 오가지 않아요", ids: ["kiosk", "hospital", "taxi", "bank"] },
    { title: "놀면서 익히기", hint: "하루 10분", ids: ["step", "move", "pet", "walk", "cook"] },
    { title: "사기 예방", hint: "미리 해 두기 · 짧은 연습", ids: ["guard", "scam", "smish"] },
  ],
  learn: [
    { title: "배우기", hint: "공식 기관 자료로 만들었어요", ids: ["classroom", "tv", "apps"] },
    { title: "생활 정보", hint: "필요할 때 찾아요", ids: ["benefit", "health", "info"] },
  ],
};
