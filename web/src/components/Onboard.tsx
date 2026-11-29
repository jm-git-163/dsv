// 처음 실행 3문항(v30, 사용성 검토 ★1): 부르실 이름 · 휴대폰 종류 · 글자 크기. 한 장씩, 언제든 '건너뛰기'.
// 답은 기존 설정과 같은 키(alias·device·zoom)에 저장 → '내 정보'에서 언제든 바꿀 수 있다. 다 끝나면 걸음 세기 동의(StepsConsent)가 이어서 나온다.
import { useState } from "react";
import { ArrowRight, DeviceMobile, TextAa, UserCircle } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { store } from "@/lib/store";
import { guessDevice } from "@/lib/device";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

export const onboarded = () => store.get<boolean>("onboarded_v30", false) === true;
const ZOOMS: [number, string][] = [[1, "보통"], [1.15, "크게"], [1.3, "아주 크게"]];

export function Onboard({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0), [name, setName] = useState(store.get("alias", ""));
  const [dev, setDev] = useState<string | null>(store.get<string | null>("device", null) ?? guessDevice());
  const [zoom, setZoom] = useState<number>(store.get("zoom", 1));
  const next = () => { sfx("press"); if (step < 2) setStep(step + 1); else finish(); };
  const finish = () => {
    if (name.trim()) store.set("alias", name.trim().slice(0, 20));
    if (dev) store.set("device", dev);
    store.set("onboarded_v30", true); sfx("success"); say(`${name.trim() ? name.trim() + "님, " : ""}반가워요. 이제 시작해 볼까요?`); onDone();
  };
  const pickZoom = (z: number) => { setZoom(z); store.set("zoom", z); document.documentElement.style.setProperty("--zoom", String(z)); sfx("press"); };
  return (
    <Card className="space-y-4 p-5" data-testid="onboard">
      <p className="text-[0.9rem] font-extrabold text-sub">처음 오셨네요 · {step + 1} / 3</p>
      {step === 0 && <>
        <p className="flex items-center gap-2 text-[1.2rem] font-extrabold"><UserCircle size={28} weight="fill" className="text-coral" />어떻게 불러 드릴까요?</p>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="예: 영희" aria-label="부르실 이름" maxLength={20}
          className="h-14 w-full rounded-2xl bg-paper px-4 text-[1.1rem] font-bold ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-coral" />
        {/* 휴대폰 폭에서 안내 문구가 입력칸 안에서 잘려 보였다(2026-11-29) → 칸 밖에 한 줄로 */}
        <p className="text-[0.95rem] font-semibold text-sub">실명이 아니어도 돼요.</p>
      </>}
      {step === 1 && <>
        <p className="flex items-center gap-2 text-[1.2rem] font-extrabold"><DeviceMobile size={28} weight="fill" className="text-violet" />쓰시는 휴대폰은요?</p>
        <p className="text-[0.92rem] font-semibold text-sub">휴대폰 따라 하기 화면을 같은 모양으로 보여 드려요</p>
        <div className="grid grid-cols-2 gap-2">{[["galaxy", "갤럭시(삼성)"], ["iphone", "아이폰"]].map(([v, l]) => (
          <button key={v} data-dev={v} aria-pressed={dev === v} onClick={() => { setDev(v); sfx("press"); }}
            className={cn("min-h-16 rounded-2xl text-[1.08rem] font-extrabold ring-1", dev === v ? "bg-violet text-white ring-violet" : "bg-white ring-line")}>{l}</button>))}</div>
      </>}
      {step === 2 && <>
        <p className="flex items-center gap-2 text-[1.2rem] font-extrabold"><TextAa size={28} weight="bold" className="text-teal" />글자 크기는 어떠세요?</p>
        <div className="grid grid-cols-3 gap-2">{ZOOMS.map(([z, l]) => (
          <button key={z} data-zoom={z} aria-pressed={zoom === z} onClick={() => pickZoom(z)}
            className={cn("min-h-16 rounded-2xl font-extrabold ring-1", zoom === z ? "bg-teal text-white ring-teal" : "bg-white ring-line")} style={{ fontSize: `${z}rem` }}>{l}</button>))}</div>
      </>}
      {/* 글자를 키워도 넘치지 않게 위아래로: 큰 '다음'이 위, '건너뛰기'는 아래 */}
      <div className="grid gap-2">
        <Button className="w-full" onClick={next} data-testid="onboard-next">{step < 2 ? "다음" : "시작하기"}<ArrowRight size={22} weight="bold" /></Button>
        <Button variant="secondary" className="w-full" onClick={finish}>건너뛰기</Button>
      </div>
    </Card>
  );
}
