import { useEffect, useState } from "react";
import { ArrowSquareOut, Star, TextAa, SpeakerHigh, SpeakerSlash, MusicNotes } from "@phosphor-icons/react";
import { InstallCard } from "@/components/InstallCard";
import { isStandalone } from "@/lib/install";
import { Card, SectionTitle } from "@/components/ui/card";
import { RowGroup } from "@/components/Rows";
import { ITEMS } from "@/data/menu";
import { store, stars } from "@/lib/store";
import { say } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";


function Seg<T>({ label, value, opts, onChange }: { label: string; value: T; opts: [T, string, React.ReactNode?][]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-2 text-[0.95rem] font-extrabold text-ink-2">{label}</p>
      <div role="group" aria-label={label} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${opts.length},1fr)` }}>
        {opts.map(([v, t, ic]) => (
          <button key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)}
            className={cn("flex min-h-14 items-center justify-center gap-1.5 rounded-2xl text-[0.95rem] font-extrabold ring-1 transition", v === value ? "bg-coral text-white ring-coral" : "bg-paper text-ink ring-line")}>{ic}{t}</button>))}
      </div>
    </div>
  );
}

export default function Me() {
  const [zoom, setZoom] = useState(store.get("zoom", 1)), [voice, setVoice] = useState(store.get("voice", true)), [sfx, setSfx] = useState(store.get("sfx", true)), [music, setMusic] = useState(store.get("music", true));
  const [name, setName] = useState(store.get("alias", ""));
  useEffect(() => { say("내 정보예요. 글자 크기와 소리를 바꿀 수 있어요."); }, []);
  useEffect(() => { document.documentElement.style.setProperty("--zoom", String(zoom)); store.set("zoom", zoom); }, [zoom]);
  return (
    <div className="space-y-4">
      <Card className="flex items-center gap-4 p-5">
        <Ansimi listen className="size-16" />
        <div className="flex-1">
          <input value={name} onChange={e => { setName(e.target.value); store.set("alias", e.target.value); }} placeholder="부르실 이름 (예: 영희)" aria-label="부르실 이름" maxLength={20}
            className="w-full rounded-xl bg-paper px-3 py-2 text-[1.15rem] font-extrabold ring-1 ring-line outline-none focus:ring-2 focus:ring-coral" />
          <p className="mt-1 flex items-center gap-1 text-[0.9rem] font-bold text-sub"><Star size={18} weight="fill" className="text-honey" />별 {stars()}개 · {Math.floor(stars() / 5) + 1}단계</p>
        </div>
      </Card>

      <SectionTitle title="보기·소리 설정" />
      <Card className="space-y-5 p-5">
        <Seg label="글자 크기" value={zoom} onChange={setZoom} opts={[[1, "보통", <TextAa key="a" size={18} />], [1.15, "크게", <TextAa key="b" size={22} />], [1.3, "아주 크게", <TextAa key="c" size={26} />]]} />
        <Seg label="음성 안내" value={voice} onChange={v => { setVoice(v); store.set("voice", v); }} opts={[[true, "켜기", <SpeakerHigh key="on" size={20} weight="fill" />], [false, "끄기", <SpeakerSlash key="off" size={20} weight="fill" />]]} />
        <Seg label="효과음" value={sfx} onChange={v => { setSfx(v); store.set("sfx", v); }} opts={[[true, "켜기"], [false, "끄기"]]} />
        <Seg label="배경 음악" value={music} onChange={v => { setMusic(v); store.set("music", v); }} opts={[[true, "켜기", <MusicNotes key="m" size={20} weight="fill" />], [false, "끄기"]]} />
      </Card>

      {!isStandalone() && (<>
        <SectionTitle title="휴대폰 홈 화면에 추가" />
        <InstallCard /></>)}

      <SectionTitle title="안심하고 쓰기" />
      <RowGroup items={[ITEMS.promise]} />

      <SectionTitle title="나와 가족" />
      <RowGroup items={[ITEMS.pet, ITEMS.brag, ITEMS.info]} />
      <a href="/" className="flex min-h-14 items-center justify-center gap-2 text-[0.95rem] font-bold text-sub underline underline-offset-4"><ArrowSquareOut size={20} />예전 화면(3D 마을)으로 보기</a>
    </div>
  );
}
