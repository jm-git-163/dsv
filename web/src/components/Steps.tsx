// 만보기 화면 조각(v30) — 처음 한 번 '걸음 세기' 동의 → 그 뒤로는 앱을 열 때마다 저절로 센다(누를 것 없음).
// 기록은 이 휴대폰 안(localStorage 'steps')에만 있고 서버로 보내지 않는다.
import { Sneaker, CheckCircle } from "@phosphor-icons/react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { store } from "@/lib/store";
import { startAutoSteps, enableMotion, useSteps, refreshSteps } from "@/lib/pedometer";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";

export const stepsConsent = () => store.get<boolean | null>("steps_ok", null);

/** 처음 한 번만 묻는 동의 카드. '네'를 누르는 순간 아이폰 센서 허락도 함께 받는다(브라우저 규칙상 누른 순간에만 가능). */
export function StepsConsent({ onDone }: { onDone?: () => void }) {
  const [ok, setOk] = useState(stepsConsent());
  if (ok !== null) return null;
  const yes = async () => {
    store.set("steps_ok", true); setOk(true); startAutoSteps(); await enableMotion(); sfx("success");
    say("좋아요. 이제 앱을 켜 두면 걸음을 저절로 세어 드릴게요."); refreshSteps(); onDone?.();
  };
  const no = () => { store.set("steps_ok", false); setOk(false); refreshSteps(); onDone?.(); };
  return (
    <Card className="space-y-3 p-5" data-testid="steps-consent">
      <p className="flex items-center gap-2 text-[1.15rem] font-extrabold"><Sneaker size={28} weight="fill" className="text-teal" />매일 걸음 수를 세어 드릴까요?</p>
      <p className="text-[0.95rem] font-semibold leading-relaxed text-sub">한 번만 허락하면 앱을 켤 때마다 휴대폰 센서로 걸음을 저절로 세요. 기록은 이 휴대폰 안에만 있어요.</p>
      <div className="grid gap-2">{/* 글자를 키워도 잘리지 않게 위아래로 */}
        <Button className="w-full" onClick={yes} data-testid="steps-yes"><CheckCircle size={24} weight="fill" />네, 세어 주세요</Button>
        <Button variant="secondary" className="w-full" onClick={no}>괜찮아요</Button>
      </div>
    </Card>
  );
}

/** 동의한 뒤: 오늘 걸음(홈은 한 줄, 몸 풀기는 7일 막대까지) */
export function StepsNow({ full = false, to }: { full?: boolean; to?: string }) {
  const { today, week, state } = useSteps();
  if (stepsConsent() !== true) return null;
  // v30: 홈에서는 0걸음이면 숨김(앱을 켠 동안만 세서 '0'이 자주 보이면 오히려 믿음이 떨어진다 — 사용성 검토 ★9)
  if (!full && today === 0 && state !== "need-tap") return null;
  const max = Math.max(1, ...week.map(w => w.n)), yest = week[5].n;
  const turnOn = async (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); if (await enableMotion()) { sfx("success"); say("걸음 세기를 켰어요."); } };
  const card = (
    <Card className="space-y-3 p-4" data-testid="steps-card">
      <p className="flex items-baseline justify-between">
        <b className="flex items-center gap-2 text-[1.1rem] font-extrabold"><Sneaker size={24} weight="fill" className="text-teal" />오늘 걸음</b>
        <span className="text-[1.8rem] font-extrabold" data-testid="walk-today">{today.toLocaleString()}<small className="ml-1 text-[1rem]">걸음</small></span>
      </p>
      {full && (
        <>
          <div className="flex h-24 items-end gap-2" aria-label="최근 7일 걸음">
            {week.map((w, i) => (
              <div key={w.day} className="flex flex-1 flex-col items-center gap-1">
                <span className={`w-full rounded-t-lg ${i === 6 ? "bg-teal" : "bg-teal/35"}`} style={{ height: `${Math.max(4, (w.n / max) * 72)}px` }} title={`${w.n}걸음`} />
                <small className={`text-[0.75rem] font-bold ${i === 6 ? "text-teal" : "text-sub"}`}>{i === 6 ? "오늘" : "일월화수목금토"[new Date(w.day).getDay()]}</small>
              </div>))}
          </div>
          <p className="text-[0.95rem] font-bold">{today > yest && yest > 0 ? `어제보다 ${(today - yest).toLocaleString()}걸음 더 걸으셨어요! 👏` : yest > 0 ? `어제는 ${yest.toLocaleString()}걸음 걸으셨어요.` : "앱을 켜 두고 걸으면 걸음이 쌓여요."}</p>
        </>
      )}
      {state === "need-tap" && <Button className="w-full" variant="secondary" onClick={turnOn} data-testid="steps-on">걸음 세기 켜기 (한 번 누르기)</Button>}
      {full && <p className="text-[0.8rem] font-semibold text-sub">앱이 켜져 있는 동안 휴대폰 센서로 세요. 앱을 닫은 동안의 걸음은 삼성 헬스·건강 앱에 있어요.{state === "none" ? " 이 기기에는 걸음 센서가 없어요." : ""}</p>}
    </Card>
  );
  // 홈에서는 카드 전체가 몸 풀기(7일 기록)로 가는 큰 버튼. 동의 전에는 아무것도 그리지 않는다(빈 링크 없음)
  return to ? <Link to={to} className="block" aria-label="오늘 걸음 자세히 보기">{card}</Link> : card;
}
