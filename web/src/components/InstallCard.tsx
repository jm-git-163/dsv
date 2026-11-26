import { useEffect, useState } from "react";
import { DownloadSimple, X, CheckCircle } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { canPrompt, isStandalone, onInstallChange, promptInstall, wasInstalled, whichBrowser, type Browser } from "@/lib/install";
import { store } from "@/lib/store";
import { sfx } from "@/lib/sfx";

// 휴대폰 첫 화면(바탕화면)에 '꿈결 안심' 아이콘 만들기. 창을 띄울 수 있으면 단추 하나, 아니면 브라우저별로 누를 곳을 번호로 안내(알림창 없이).
// 어르신은 링크를 카카오톡에서 여는 일이 많다 → 카카오톡 안 창은 아이콘을 못 만드니 '다른 브라우저로 열기'부터.
// compact: 홈 화면용 — 설치 창을 띄울 수 있거나 아이폰일 때만, '닫기'를 누르면 홈에는 다시 안 보임(내 정보에는 늘 있음).
const STEPS: Record<Browser, React.ReactNode[]> = {
  kakao: [<>오른쪽 아래(또는 위) <b>점 세 개 ⋮</b>를 누르세요.</>, <><b>'다른 브라우저로 열기'</b>를 누르세요.</>, <>새로 열린 화면에서 이 안내를 다시 따라 하세요.</>],
  inapp: [<>오른쪽 위 <b>점 세 개 ⋮</b>를 누르세요.</>, <><b>'다른 브라우저로 열기'</b>를 누르세요.</>, <>새로 열린 화면에서 이 안내를 다시 따라 하세요.</>],
  samsung: [<>화면 <b>오른쪽 아래 줄 세 개 ≡</b>를 누르세요.</>, <><b>'현재 페이지 추가'</b>를 누르세요.</>, <><b>'홈 화면'</b>을 누르면 끝이에요.</>],
  chrome: [<>화면 <b>오른쪽 위 점 세 개 ⋮</b>를 누르세요.</>, <><b>'홈 화면에 추가'</b>를 누르세요.</>, <><b>'추가'</b>(또는 '설치')를 누르면 끝이에요.</>],
  ios: [<>화면 아래 가운데 <b>공유 단추</b>(네모에 위쪽 화살표)를 누르세요.</>, <>나온 목록을 <b>위로 밀어 올려</b> <b>'홈 화면에 추가'</b>를 찾으세요.</>, <>오른쪽 위 <b>'추가'</b>를 누르면 끝이에요.</>],
  other: [<>브라우저 <b>메뉴</b>(점 세 개 ⋮ 또는 줄 세 개 ≡)를 누르세요.</>, <><b>'홈 화면에 추가'</b> 또는 <b>'앱 설치'</b>를 누르세요.</>, <>못 찾으시면 가족이나 강사님께 이 화면을 보여 주세요.</>],
};

export function InstallCard({ compact = false }: { compact?: boolean }) {
  const [, re] = useState(0);
  const [msg, setMsg] = useState<"" | "ok" | "manual">("");
  const [hide, setHide] = useState(() => store.get("installHide", false));
  useEffect(() => onInstallChange(() => re(x => x + 1)), []);
  if (isStandalone()) return null;
  const can = canPrompt(), br = whichBrowser();
  if (compact && (hide || wasInstalled() || !(can || br === "ios"))) return null;

  return (
    <Card className="relative p-5" data-testid="install-card" data-browser={br}>
      {compact && <button aria-label="안내 닫기" onClick={() => { store.set("installHide", true); setHide(true); }} className="absolute right-2 top-2 grid size-12 place-items-center rounded-full text-sub"><X size={22} weight="bold" /></button>}
      <div className="flex items-start gap-3 pr-8">
        <img src="/static/icons/icon-192.png" alt="" className="size-14 shrink-0 rounded-2xl shadow-card" />
        <div>
          <b className="block text-[1.08rem] font-extrabold">휴대폰 첫 화면에 '꿈결 안심' 단추 만들기</b>
          <p className="mt-1 text-[0.98rem] font-semibold leading-relaxed text-ink-2">카카오톡 단추처럼, 다음부터 그 단추만 누르면 바로 열려요.</p>
        </div>
      </div>
      {msg === "ok" ? <p className="mt-4 flex items-center gap-2 rounded-2xl bg-teal-soft p-3 text-[1rem] font-extrabold text-teal"><CheckCircle size={24} weight="fill" />다 됐어요! 휴대폰 첫 화면이나 앱 목록에서 '꿈결 안심'을 찾아보세요.</p>
        : (can && msg !== "manual" && br !== "kakao" && br !== "inapp")
          ? <Button className="mt-4 w-full" onClick={async () => { sfx("press"); const r = await promptInstall(); setMsg(r === "accepted" ? "ok" : r === "manual" ? "manual" : ""); }}><DownloadSimple size={26} weight="fill" />단추 만들기</Button>
          : <ol className="mt-4 space-y-2" data-testid="install-how">
              {(br === "kakao" || br === "inapp") && <li className="rounded-2xl bg-honey-soft p-3 text-[0.98rem] font-bold leading-relaxed text-[#6b4600]">지금은 카카오톡 같은 앱 안에서 열려 있어서 단추를 바로 만들 수 없어요.</li>}
              {STEPS[br].map((s, i) => (
                <li key={i} className="flex items-start gap-3 rounded-2xl bg-paper p-3 text-[1.02rem] font-semibold leading-relaxed [&_b]:font-extrabold">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-coral text-[1rem] font-black text-white">{i + 1}</span><span>{s}</span>
                </li>))}
            </ol>}
    </Card>
  );
}
