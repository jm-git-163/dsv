import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LockKey, Sparkle, CheckCircle, Cube } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { syncFacts } from "@/lib/helper";
import { post } from "@/lib/progress";
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { Ansimi } from "@/components/Ansimi";

// 내 폰 앱 등록 — 기존 앱 myApps()와 같은 목록(/api/helper/catalog)·같은 기록(myapps). 홈 화면 사진은 저장하지 않고 앱 이름만 찾는다.
function shrink(file: File): Promise<string> {
  return new Promise(res => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k; c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL("image/jpeg", 0.82).split(",")[1]); URL.revokeObjectURL(img.src); }; img.src = URL.createObjectURL(file); });
}
export default function MyApps() {
  const nav = useNavigate(); const [toastNode, toast] = useToast(5000);
  const [apps, setApps] = useState<string[]>([]), [mine, setMine] = useState<Set<string>>(new Set(store.get<string[]>("myapps", [])));
  useEffect(() => { fetch("/api/helper/catalog").then(r => r.json()).then(d => setApps(d.apps ?? [])).catch(() => setApps([])); say("휴대폰에 있는 앱을 골라 주세요. 그 앱 기준으로 설명해 드려요."); }, []);
  const toggle = (a: string) => setMine(s => { const n = new Set(s); n.has(a) ? n.delete(a) : n.add(a); return n; });
  const photo = async (f: File | undefined) => {
    if (!f) return; toast("사진에서 앱을 찾는 중이에요…");
    try { const r = await post<{ ok: boolean; apps: string[]; message?: string }>("/api/helper/apps-from-photo", { image_b64: await shrink(f) });
      if (r.ok) { setMine(s => new Set([...s, ...r.apps])); toast(`${r.apps.length}개 앱을 찾았어요. 맞는지 확인해 주세요.`); } else toast(r.message || "앱을 찾지 못했어요. 목록에서 골라 주세요."); }
    catch { toast("앱을 찾지 못했어요. 목록에서 골라 주세요."); }
  };
  return (
    <div className="space-y-4">
      {toastNode}
      <Card className="flex items-center gap-4 p-5"><Ansimi listen className="size-16 shrink-0" />
        <div><p className="text-[1.25rem] font-extrabold leading-tight">내 휴대폰에 있는 앱</p><p className="text-[0.9rem] font-semibold text-sub">골라 두시면 그 앱 기준으로 설명해 드려요</p></div></Card>
      <p className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 text-[0.92rem] font-semibold leading-relaxed text-[#6b4600]"><LockKey size={22} weight="fill" className="mt-0.5 shrink-0" />
        <span>웹 앱은 개인정보 보호 때문에 휴대폰에 깔린 앱 목록을 직접 볼 수 없어요. 그래서 아래에서 고르시거나, <b>홈 화면 사진</b>을 올려 주시면 AI가 앱 아이콘을 찾아 드려요. 사진은 저장하지 않아요.</span></p>
      <label className="flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-honey text-[1.08rem] font-extrabold text-ink shadow-[0_6px_0_#b9860f]">
        <Sparkle size={24} weight="fill" />홈 화면 사진으로 찾기<input type="file" accept="image/*" hidden onChange={e => photo(e.target.files?.[0])} /></label>
      <div className="grid grid-cols-3 gap-2" data-testid="app-grid">
        {apps.map(a => <button key={a} aria-pressed={mine.has(a)} onClick={() => toggle(a)}
          className={cn("flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[0.88rem] font-extrabold leading-tight ring-1", mine.has(a) ? "bg-violet-soft text-violet ring-violet" : "bg-white ring-line")}>
          {mine.has(a) ? <CheckCircle size={26} weight="fill" /> : <Cube size={26} weight="fill" className="text-sub/60" />}{a}</button>)}
      </div>
      <Button className="sticky bottom-28 w-full" onClick={() => { store.set("myapps", [...mine]); syncFacts(); nav("/assistant/chat"); }}><CheckCircle size={24} weight="fill" />{mine.size}개 저장하고 물어보러 가기</Button>
    </div>
  );
}
