import { useEffect } from "react";
import { Link } from "react-router-dom";
import { CaretRight, PhoneCall, CreditCard, SpeakerHigh, EnvelopeSimple, Coffee, Snowflake, Wallet, YoutubeLogo, ArrowSquareOut, type Icon } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { IconTile } from "@/components/IconTile";
import { EPISODES as ALL, OFFICIAL_TV, durLabel } from "@/data/episodes";
// v30(사용성 검토): 사기 영상이 7편 중 4편이라 목록에는 2편(각본·문자)만. 나머지 2편(카드 배송·가족 목소리)은 주소(/tv/card·/tv/voice)와 강의 연결로만 열린다
const EPISODES = ALL.filter(e => !["card", "voice"].includes(e.id));
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { Ansimi } from "@/components/Ansimi";

export const EP_ICON: Record<string, Icon> = { "phone-call": PhoneCall, "credit-card": CreditCard, "speaker-high": SpeakerHigh, "envelope-simple": EnvelopeSimple, coffee: Coffee, snowflake: Snowflake, wallet: Wallet };

// 안심이 TV: 1분 안팎 짧은 영상 7편(공식 기관 자료로 이 앱이 새로 만든 영상) + 공식 기관 영상은 유튜브 검색으로 연결
export default function TvList() {
  const seen = store.get<string[]>("tv_seen", []);
  useEffect(() => { say("안심이 티비예요. 보고 싶은 영상을 눌러 주세요."); }, []);
  return (
    <div className="space-y-4">
      <Card className="flex items-center gap-4 overflow-hidden bg-gradient-to-br from-[#2b2f55] to-[#151933] p-5 text-white">
        <Ansimi mood="wow" listen className="size-20 shrink-0" />
        <div><p className="text-[1.4rem] font-extrabold leading-tight">안심이 TV</p><p className="text-[0.92rem] font-semibold text-white/85">1분 안팎 짧은 영상. 큰 자막과 목소리로 보여 드려요</p></div>
      </Card>
      <SectionTitle title="영상 고르기" hint={`${seen.filter(id => EPISODES.some(e => e.id === id)).length} / ${EPISODES.length}편 봤어요`} />
      <Card className="divide-y divide-line/70 overflow-hidden">
        {/* v30: 생활에 바로 쓰는 영상(키오스크·건강·연금)을 먼저, 사기 예방 영상은 뒤로 */}
        {[...EPISODES].sort((a, b) => +/^(scam|smish)/.test(a.practice) - +/^(scam|smish)/.test(b.practice)).map(e => (
          <Link key={e.id} to={`/tv/${e.id}`} data-ep={e.id} className="flex min-h-[92px] items-center gap-4 px-4 py-3 active:bg-black/[0.03]">
            <IconTile icon={EP_ICON[e.icon] ?? PhoneCall} tone={e.tone} />
            <span className="min-w-0 flex-1">
              <b className="flex flex-wrap items-center gap-2 text-[1.05rem] font-extrabold leading-snug">{e.title}{seen.includes(e.id) && <span className="rounded-full bg-teal px-2 py-0.5 text-[0.72rem] font-extrabold text-white">봤어요</span>}</b>
              <small className="block text-[0.84rem] font-medium leading-snug text-sub">{e.sub} · 약 {durLabel(e.dur)}</small>
            </span>
            <CaretRight size={22} weight="bold" className="shrink-0 text-sub/70" />
          </Link>))}
      </Card>
      <SectionTitle title="공식 영상 더 보기" hint="유튜브에서 열려요" />
      <Card className="divide-y divide-line/70 overflow-hidden">
        {OFFICIAL_TV.map(([t, by, q]) => (
          <a key={t} href={`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer" data-official
            className="flex min-h-[76px] items-center gap-3 px-4 py-3 active:bg-black/[0.03]">
            <YoutubeLogo size={34} weight="fill" className="shrink-0 text-danger" />
            <span className="min-w-0 flex-1"><b className="block text-[1rem] font-extrabold leading-snug">{t}</b><small className="text-[0.82rem] font-semibold text-sub">{by} · 유튜브에서 검색해 열어요</small></span>
            <ArrowSquareOut size={22} className="shrink-0 text-sub" />
          </a>))}
      </Card>
      <p className="px-1 text-[0.85rem] font-semibold leading-relaxed text-sub">안심이 TV는 공식 기관 자료를 바탕으로 이 앱이 새로 만든 영상이에요. 공식 영상은 각 기관 채널에서 보세요.</p>
    </div>
  );
}
