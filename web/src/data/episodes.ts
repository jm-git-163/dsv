// 안심이 TV 에피소드(기존 앱 static/app.js EPISODES와 같은 내용). 영상·자막은 tools/make_episode.py 로 만든 static/video/ep_<id>.mp4·.vtt.
// dur(초)는 tools/sync_tv_durations.py 가 실제 영상 길이로 맞춘다(이 파일과 app.js 둘 다 — 'video: …, dur: n' 줄 모양을 바꾸지 말 것).
// scenes 는 영상을 못 불러올 때 대신 보여 주는 그림 슬라이드.
import type { Tone } from "@/components/IconTile";
export type Scene =
  | { k: "mascot"; mood: "smile" | "wow" }
  | { k: "caller"; who: "agency" | "family" }
  | { k: "step"; n: string; text: string; color?: string }
  | { k: "big"; emoji: string }
  | { k: "sms"; text: string }
  | { k: "food" };
export type Episode = { id: string; title: string; sub: string; tone: Tone; icon: string; practice: string; video: string; dur: number; src: string; scenes: [Scene, string][] };

const M = (mood: "smile" | "wow" = "wow"): Scene => ({ k: "mascot", mood });
const step = (n: string | number, text: string, color?: string): Scene => ({ k: "step", n: String(n), text, color });
const big = (emoji: string): Scene => ({ k: "big", emoji });

export const EPISODES: Episode[] = [
  { id: "script", title: "사기는 '짜여진 각본'이에요", sub: "주민센터·검찰 사칭 4단계", tone: "violet", icon: "phone-call", practice: "scam:center",
    video: "/static/video/ep_script.mp4", dur: 50,
    src: "금융감독원 소비자경보(2026.11.12) · 경찰청 '짜여진 각본' 캠페인 · 확인일 2026-11-25", scenes: [
    [M("smile"), "안녕하세요, 안심이예요! 오늘은 사기범의 '각본'을 미리 보여 드릴게요."],
    [{ k: "caller", who: "agency" }, "1단계 · 미끼: '주민센터인데요, 누가 어르신 이름으로 등본을 떼려 해요.'"],
    [step(2, "다른 번호로 연결 — '금감원·검찰에 전화해 보세요'"), "2단계 · 릴레이: 알려 준 번호로 걸면, 그때부터 상대는 모두 한 패예요."],
    [step(3, "겁주고 고립 — '수사 중이니 아무에게도 말하지 마세요'", "#7C5CFF"), "3단계 · 고립: 전화를 못 끊게 하고, 가족에게도 말하지 말라고 해요. 모텔에 혼자 가라고도 해요."],
    [step(4, "돈 요구 — '안전 계좌로 옮기세요'", "#E5372A"), "4단계 · 돈: 안전 계좌, 확인용 송금… 이름만 다를 뿐 모두 사기예요."],
    [big("📵✋"), "정답은 하나! 일단 끊고, 내가 아는 대표번호로 직접 확인하세요. 수사기관은 전화를 끊지 말라고 하지 않아요."],
    [M(), "기억해요. 끊고, 혼자 판단하지 말고, 확인하기! 이제 직접 연습해 볼까요?"]] },
  { id: "card", title: "신청 안 한 카드가 왔다고요?", sub: "카드배송 → 가짜 콜센터 → 앱 설치", tone: "coral", icon: "credit-card", practice: "scam:card",
    video: "/static/video/ep_card.mp4", dur: 48,
    src: "금융감독원 카드배송 사칭 소비자경보(경고) · 금융회사·공공기관은 앱 설치를 요구하지 않음 · 확인일 2026-11-25", scenes: [
    [big("📦💳"), "'카드 배송 기사입니다. 신청하신 카드가 나왔어요.' 신청한 적이 없죠?"],
    [{ k: "caller", who: "agency" }, "'본인이 아니면 이 번호로 신고하세요.' 이 번호가 바로 가짜 콜센터예요."],
    [big("📲❌"), "가짜 콜센터는 '보안 앱'을 깔라고 해요. 깔면 휴대폰이 사기범 손에 넘어가요."],
    [step("✓", "신청 안 한 카드는 일단 끊기 → 내 카드 뒷면 대표번호로 확인", "#16A86B"), "신청 안 한 카드 이야기는 일단 끊고, 내 카드 뒷면에 적힌 대표번호로 확인하세요."],
    [M(), "앱 설치·삭제 지시는 단호히 거절! 연습해 볼까요?"]] },
  { id: "voice", title: "엄마, 나야… 진짜 딸일까?", sub: "AI 가짜 목소리와 가족 암호", tone: "danger", icon: "speaker-high", practice: "scam:voice",
    video: "/static/video/ep_voice.mp4", dur: 37,
    src: "금융위원회 보이스피싱 예방 10계명(2026.2.10) · 미국 FTC 권고 · 확인일 2026-11-25", scenes: [
    [{ k: "caller", who: "family" }, "다급한 목소리로 '엄마, 나 사고 났어. 빨리 돈 좀…'"],
    [big("🤖🎙️"), "요즘은 AI가 몇 초 목소리로 가족 목소리를 흉내 낼 수 있어요."],
    [step(1, "일단 끊기"), "목소리가 똑같아도, 일단 끊어요."],
    [step(2, "저장된 원래 번호로 다시 걸기", "#3B86F0"), "그리고 내가 저장해 둔 원래 번호로 다시 걸어 확인해요."],
    [step(3, "가족 암호 정하기: '우리 첫 강아지 이름은?'", "#16A86B"), "가족끼리만 아는 암호 질문을 미리 정해 두면 더 안전해요."],
    [M(), "오늘 저녁 가족에게 암호 정하자고 말해 볼까요?"]] },
  { id: "sms", title: "이 문자, 누르면 안 돼요", sub: "부고·택배·과태료 링크", tone: "honey", icon: "envelope-simple", practice: "smish",
    video: "/static/video/ep_sms.mp4", dur: 61,
    src: "KISA 보호나라·118 상담센터 · 경찰청·KISA 택배·관세 사칭 스미싱 주의(2026.11) · 금융감독원 안내 · 확인일 2026-11-25", scenes: [
    [{ k: "sms", text: "[부고] 부친께서 별세하셨기에 알려드립니다 ▶ 링크" }, "모르는 번호의 부고장 문자예요. 마음이 급해져서 누르기 쉬워요."],
    [{ k: "sms", text: "[과태료] 쓰레기 무단투기 과태료 부과 ▶ 확인" }, "과태료, 택배 주소 오류, 청첩장… 모두 링크를 누르게 하려는 미끼예요."],
    [big("👆❌"), "링크를 누르면 몰래 앱이 깔리고, 휴대폰 속 정보가 빠져나갈 수 있어요."],
    [step("✓", "링크 대신 공식 앱·대표번호로 확인 · 카톡 '보호나라'에 물어보기", "#16A86B"), "링크 대신 공식 앱이나 대표번호로 확인하고, 헷갈리면 카카오톡 보호나라 채널이나 118에 물어보세요."],
    [M(), "진짜·가짜 문자 퀴즈로 연습해 볼까요?"]] },
  { id: "kiosk", title: "키오스크, 순서만 알면 쉬워요", sub: "장소 → 메뉴 → 옵션 → 담기 → 결제", tone: "coral", icon: "coffee", practice: "kiosk",
    video: "/static/video/ep_kiosk.mp4", dur: 37,
    src: "한국소비자원 고령소비자 키오스크 조사 · 서울디지털재단 어디나 5분 클래스 · 확인일 2026-11-25", scenes: [
    [{ k: "food" }, "키오스크는 가게마다 모양이 달라도, 순서는 거의 같아요."],
    [step(1, "어디서 드세요? 매장 / 포장"), "첫째, 매장에서 먹을지 포장할지 골라요."],
    [step(2, "메뉴 고르기 (위쪽 분류부터)", "#FFC233"), "둘째, 위쪽 분류를 누르고 메뉴를 골라요."],
    [step(3, "옵션 → 담기", "#7C5CFF"), "셋째, 따뜻하게·차갑게 같은 옵션을 고르고 담기를 눌러요."],
    [step(4, "결제하기 → 카드 꽂기", "#16A86B"), "넷째, 결제하기를 누르고 카드를 꽂아요. 뒷사람이 있어도 천천히 해도 괜찮아요."],
    [M(), "이제 연습 키오스크에서 직접 해 볼까요?"]] },
  { id: "winter", title: "겨울철 어르신 건강 3가지", sub: "추위·빙판길·접종", tone: "sky", icon: "snowflake", practice: "health",
    video: "/static/video/ep_winter.mp4", dur: 43,
    src: "질병관리청 2026-27절기 인플루엔자 국가예방접종(65세 이상 2027.4.30까지) · 한랭질환 감시 · 확인일 2026-11-25", scenes: [
    [big("🧣🧤🧢"), "추운 날엔 두꺼운 옷 한 벌보다 얇은 옷을 여러 겹! 장갑·목도리·모자도 챙겨요."],
    [big("🧊🚶"), "빙판길에서는 보폭을 좁게, 주머니에 손을 넣지 말고 걸어요."],
    [big("💉"), "65세 이상 독감 무료 접종은 2027년 4월 30일까지, 코로나19는 6월 30일까지예요."],
    [M(), "오늘 내 위치 날씨에 맞는 건강 정보도 확인해 볼까요?"]] },
  { id: "pension", title: "기초연금, 놓치지 마세요", sub: "2026년 기준 한눈에", tone: "teal", icon: "wallet", practice: "benefit",
    video: "/static/video/ep_pension.mp4", dur: 41,
    src: "보건복지부 2026년 기초연금 선정기준액·기준연금액 · 대한민국 정책브리핑 · 확인일 2026-11-25", scenes: [
    [big("👵👴💰"), "만 65세 이상, 소득 하위 약 70% 어르신께 매달 드리는 기초연금이에요."],
    [step("₩", "2026년 단독 월 소득인정액 247만 원 이하 · 최대 월 349,700원", "#16A86B"), "2026년에는 단독 가구 소득인정액 247만 원 이하면 받을 수 있어요. 자녀 소득은 보지 않아요."],
    [step("📞", "주민센터 · 국민연금공단 1355 · 복지로", "#3B86F0"), "생일 달 한 달 전부터 주민센터나 국민연금공단에서 신청해요. 거동이 불편하면 1355에 전화하세요."],
    [M(), "다른 혜택도 함께 찾아볼까요?"]] },
];
// 공식 기관 영상은 남의 영상을 복제하지 않고 유튜브 검색으로만 연결한다(AC-T1)
export const OFFICIAL_TV: [string, string, string][] = [
  ["경찰청 보이스피싱 예방 영상(짜여진 각본)", "경찰청 유튜브", "경찰청 보이스피싱 짜여진 각본"],
  ["금융감독원 '바로 이 목소리' 실제 사기범 목소리", "금융감독원", "금융감독원 바로 이 목소리 보이스피싱"],
  ["어디나 5분 클래스(스마트폰·키오스크·AI편)", "서울디지털재단·서울AI재단", "어디나 5분 클래스"],
];
export const durLabel = (s: number) => (s < 60 ? `${Math.round(s)}초` : `${Math.floor(s / 60)}분 ${Math.round(s % 60)}초`);
