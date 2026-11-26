import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Siren, LockKey, ChatCircleText, PhoneCall, Phone, LinkBreak, Prohibit, PhoneX, Sparkle, GlobeHemisphereWest, Wallet, IdentificationCard, Lifebuoy, type Icon } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { IconTile, type Tone } from "@/components/IconTile";
import { say } from "@/lib/speech";
import { Ansimi } from "@/components/Ansimi";

// 안심 정보 — 기존 앱 info()와 같은 내용·출처. 번호는 공식 번호만.
const TELS: [string, Icon, Tone, string, string][] = [
  ["112", Siren, "danger", "돈을 보냈다면 · 피해 신고", "경찰 (보이스피싱 통합신고)"],
  ["1332", LockKey, "teal", "계좌 지급정지 · 피해구제", "금융감독원"],
  ["118", ChatCircleText, "violet", "수상한 문자·링크·해킹 상담", "한국인터넷진흥원 · 24시간"],
  ["1394", PhoneCall, "ink", "피싱 사기 문의·상담", "경찰청 전기통신금융사기 통합대응단"],
];
const SVC: [Icon, Tone, string, string, string | null][] = [
  [ChatCircleText, "honey", "보호나라 카카오톡 채널", "의심 문자를 보내면 스미싱인지 확인 (한국인터넷진흥원)", null],
  [GlobeHemisphereWest, "violet", "118내비게이션", "상담·신고를 한곳에 (2026.1 신설)", "https://118.kr"],
  [Siren, "danger", "통합신고대응센터", "스미싱 문자 인터넷 신고", "https://counterscam112.go.kr"],
  [Wallet, "teal", "계좌정보 통합관리서비스", "내 이름으로 몰래 만든 계좌·대출 확인", "https://www.payinfo.or.kr"],
  [IdentificationCard, "sky", "엠세이퍼(M-Safer)", "내 이름으로 개통된 휴대폰 확인·추가 개통 차단", null],
];
const Src = ({ children }: { children: React.ReactNode }) => <p className="px-1 text-[0.8rem] font-semibold leading-relaxed text-sub">{children}</p>;

export default function Info() {
  useEffect(() => { say("안심 정보입니다. 돈을 보냈다면 바로 112에 신고하세요."); }, []);
  return (
    <div className="space-y-4">
      <Card className="flex items-center gap-4 p-5"><Ansimi listen className="size-16 shrink-0" />
        <div><p className="text-[1.25rem] font-extrabold">당황하지 마세요</p><p className="text-[0.92rem] font-semibold text-sub">이 순서대로 하면 피해를 줄일 수 있어요</p></div></Card>
      <SectionTitle title="이럴 땐 여기로 전화하세요" />
      <Card className="divide-y divide-line/70 overflow-hidden">
        {TELS.map(([n, I, tone, t, s]) => (
          <a key={n} href={`tel:${n}`} data-tel={n} className="flex min-h-[84px] items-center gap-4 px-4 py-3 active:bg-black/[0.03]">
            <IconTile icon={I} tone={tone} size={48} />
            <span className="min-w-0 flex-1"><b className="block text-[1.35rem] font-extrabold leading-none">{n}</b><span className="block text-[0.98rem] font-extrabold">{t}</span><small className="text-[0.8rem] font-semibold text-sub">{s}</small></span>
            <Phone size={26} weight="fill" className="shrink-0 text-teal" />
          </a>))}
      </Card>
      <Src>출처: 금융위원회 보도자료(2023.9.26) “피해신고는 112, 지급정지는 1332, 범행수단 차단은 118” · 금융감독원 안내(KB국민카드 게시)</Src>
      <SectionTitle title="이미 돈을 보냈다면" />
      <ol className="space-y-2">
        {[<><b>112</b>에 바로 신고해요</>, <>돈을 보낸 <b>은행 고객센터</b>나 <b>1332</b>에 <b>지급정지</b>를 요청해요</>, <>이상한 앱을 깔았다면 <b>비행기 모드</b>로 바꾸고 앱을 지워요</>, <>개인정보가 새었다면 <b>개인정보 노출자 사고예방시스템</b>에 등록해요</>].map((x, i) => (
          <li key={i} className="flex items-start gap-3 rounded-2xl bg-white p-4 text-[1rem] font-semibold leading-relaxed shadow-card ring-1 ring-line/70"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-danger text-[0.95rem] font-extrabold text-white">{i + 1}</span><span>{x}</span></li>))}
      </ol>
      <Link to="/sos" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-danger text-[1.05rem] font-extrabold text-white shadow-[0_5px_0_#8e1c1c]"><Lifebuoy size={24} weight="fill" />상황별 할 일 순서 보기</Link>
      <Src>출처: 금융감독원 · 경찰청 피해 대응 안내 (KB국민카드, 메리츠화재 게시 자료)</Src>
      <SectionTitle title="매일 지키는 세 가지 습관" />
      <div className="grid gap-2">
        {([[LinkBreak, "coral", "문자 링크 안 누르기", "택배·지원금 문자도 공식 앱이나 대표번호로 확인"], [Prohibit, "violet", "모르는 앱 안 깔기", "기관은 전화로 앱 설치를 요구하지 않아요"], [PhoneX, "teal", "끊고 직접 확인", "가족 목소리라도 알고 있는 번호로 다시 전화"]] as [Icon, Tone, string, string][]).map(([I, tone, t, d]) => (
          <Card key={t} className="flex items-center gap-3 p-4"><IconTile icon={I} tone={tone} size={44} /><span><b className="block text-[1.02rem] font-extrabold">{t}</b><small className="text-[0.88rem] font-semibold text-sub">{d}</small></span></Card>))}
      </div>
      <SectionTitle title="AI가 건 전화, 어떻게 구별하나요?" />
      <p className="flex items-start gap-2 rounded-2xl bg-violet-soft p-4 text-[0.98rem] font-semibold leading-relaxed"><Sparkle size={22} weight="fill" className="mt-0.5 shrink-0 text-violet" />
        <span>요즘은 AI 비서가 예약 전화를 대신 걸기도 해요. 정상적인 AI 전화는 처음에 <b>AI라고 밝히고</b> 예약·문의만 해요. <b>돈, 앱 설치, 비밀번호</b>를 요구하면 AI든 사람이든 사기예요.</span></p>
      <SectionTitle title="도움이 되는 서비스" />
      <Card className="divide-y divide-line/70 overflow-hidden">
        {SVC.map(([I, tone, t, d, u]) => { const inner = <><IconTile icon={I} tone={tone} size={44} /><span className="min-w-0 flex-1"><b className="block text-[1rem] font-extrabold">{t}</b><small className="text-[0.85rem] font-semibold leading-snug text-sub">{d}</small></span></>;
          return u ? <a key={t} href={u} target="_blank" rel="noopener noreferrer" className="flex min-h-[76px] items-center gap-3 px-4 py-3 active:bg-black/[0.03]">{inner}</a>
            : <div key={t} className="flex min-h-[76px] items-center gap-3 px-4 py-3">{inner}</div>; })}
      </Card>
      <Src>출처: 한국인터넷진흥원 누리집·보도자료, 금융감독원 안내. 번호와 서비스는 바뀔 수 있으니 공식 누리집에서 다시 확인하세요.</Src>
    </div>
  );
}
