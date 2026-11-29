// 홈 '오늘의 한마디'(v30) — 매일 바뀌는 좋은 글 카드. [카톡으로 보내기] 한 번에 그림(PNG)이 휴대폰 공유 창으로 간다(Web Share, 파일).
// 공유를 못 하는 기기는 그림 저장으로. 카드에는 링크·주소를 넣지 않는다(sayings.ts 머리말). 하루 처음 보내면 별 +1.
import { useState } from "react";
import { ShareNetwork, DownloadSimple, ArrowsClockwise, Quotes } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { sayingOf, type Saying } from "@/data/sayings";
import { store, ymd } from "@/lib/store";
import { addStar } from "@/lib/progress";
import { sfx } from "@/lib/sfx";
import { say } from "@/lib/speech";

const WEEK = "일월화수목금토";
const greet = (d = new Date()) => { const h = d.getHours(); return h < 11 ? "좋은 아침이에요" : h < 18 ? "좋은 오후예요" : "편안한 저녁이에요"; };
const dateLabel = (d = new Date()) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;

/** 1080×1080 카드 그림: 위 60% 장면 그림, 아래 크림색 판에 큰 글씨. 브라우저 안에서만 그린다(서버로 보내지 않음) */
export async function renderSaying(s: Saying, bg: string, d = new Date()): Promise<Blob | null> {
  const W = 1080, c = document.createElement("canvas"); c.width = W; c.height = W; const x = c.getContext("2d")!;
  try { await Promise.all([document.fonts.load('800 64px "Pretendard"'), document.fonts.load('600 36px "Pretendard"')]); } catch { /* 기본 글꼴 */ }
  x.fillStyle = "#FFF6EC"; x.fillRect(0, 0, W, W);
  const im = await new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `/static/scenes/${bg}.jpg`; });
  const top = 560;
  if (im) { // 위쪽 칸(0~top)만 채우고 그 밖으로 넘치지 않게 자른다
    const k = Math.max(W / im.width, top / im.height), w = im.width * k, h = im.height * k;
    x.save(); x.beginPath(); x.rect(0, 0, W, top); x.clip(); x.drawImage(im, (W - w) / 2, (top - h) / 2, w, h); x.restore(); }
  const g = x.createLinearGradient(0, top - 120, 0, top); g.addColorStop(0, "rgba(255,246,236,0)"); g.addColorStop(1, "#FFF6EC"); x.fillStyle = g; x.fillRect(0, top - 120, W, 120);
  x.textAlign = "center"; x.fillStyle = "#C9472A"; x.font = '700 38px "Pretendard", sans-serif'; x.fillText(`${greet(d)} · ${dateLabel(d)}`, W / 2, top + 30);
  // 본문: 줄바꿈(\n) 그대로, 너무 길면 공백에서 한 번 더 나눈다
  const lines: string[] = [];
  let fs = 66; x.font = `800 ${fs}px "Pretendard", sans-serif`;
  for (const raw of s.t.split("\n")) {
    if (x.measureText(raw).width <= W - 140) { lines.push(raw); continue; }
    let cur = ""; for (const w of raw.split(" ")) { const t = cur ? cur + " " + w : w; if (x.measureText(t).width > W - 140 && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur);
  }
  if (lines.length > 3) { fs = 56; x.font = `800 ${fs}px "Pretendard", sans-serif`; }
  const lh = fs * 1.35, h0 = top + 70 + ((W - 90 - (top + 70)) - lh * lines.length) / 2 + fs * 0.85 - (s.by ? 24 : 0);
  x.fillStyle = "#1B1D3A"; lines.forEach((l, i) => x.fillText(l, W / 2, h0 + i * lh));
  if (s.by) { x.fillStyle = "#6B6F86"; x.font = '600 36px "Pretendard", sans-serif'; x.fillText(`— ${s.by}`, W / 2, h0 + lines.length * lh + 14); }
  x.fillStyle = "#9A8F84"; x.font = '600 28px "Pretendard", sans-serif'; x.fillText("오늘의 한마디 · 꿈결 안심 마을", W / 2, W - 40);
  return new Promise(ok => c.toBlob(b => ok(b), "image/png"));
}

export function DailySaying() {
  const [shift, setShift] = useState(0), [busy, setBusy] = useState(false);
  const [toastNode, toast] = useToast();
  const { s, bg } = sayingOf(new Date(), shift);
  const reward = () => { if (store.get("saying_day", "") !== ymd()) { store.set("saying_day", ymd()); addStar(1); return true; } return false; };
  const file = async () => { const b = await renderSaying(s, bg); return b ? new File([b], `오늘의한마디_${ymd()}.png`, { type: "image/png" }) : null; };
  const save = async (f?: File | null) => {
    f = f ?? await file(); if (!f) return;
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    toast("그림을 저장했어요. 사진첩(갤러리)에서 카톡으로 보낼 수 있어요.");
  };
  // 공유 창(Web Share)은 보안 주소(https·localhost)에서만 열린다. 집 와이파이 주소(http://192.168…)로 열면 저장만 되는데
  // 버튼이 '카톡으로 보내기'라 고장처럼 보였다(2026-11-29 엄마 폰 시연) → 그럴 땐 버튼 이름부터 '저장해서 보내기'로.
  const direct = typeof window !== "undefined" && window.isSecureContext && typeof navigator.share === "function";
  const share = async () => {
    if (busy) return; setBusy(true); sfx("press");
    try {
      const f = await file(); if (!f) return;
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [f] })) {
        await nav.share({ files: [f], title: "오늘의 한마디" });          // 링크·주소는 넣지 않는다
        const got = reward(); sfx("achievement"); toast(got ? "보냈어요! 별 1개 받았어요 ⭐" : "보냈어요!"); say("잘 보내셨어요. 받는 분이 기뻐하실 거예요.");
      } else { await save(f); reward(); }
    } catch { /* 공유 창을 닫은 경우 — 아무 일 없음 */ } finally { setBusy(false); }
  };
  return (
    <Card className="overflow-hidden" data-testid="saying">
      {toastNode}
      <div className="relative">
        <img src={`/static/scenes/${bg}.jpg`} alt="" className="aspect-[16/8] w-full object-cover" />
        <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-[0.85rem] font-extrabold text-coral"><Quotes size={16} weight="fill" />오늘의 한마디</span>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-[0.85rem] font-bold text-coral">{greet()} · {dateLabel()}</p>
        <p className="whitespace-pre-line text-[1.35rem] font-extrabold leading-snug" data-testid="saying-text">{s.t}</p>
        {s.by && <p className="text-[0.95rem] font-semibold text-sub">— {s.by}</p>}
        <Button className="w-full" onClick={share} disabled={busy} data-testid="saying-share"><ShareNetwork size={24} weight="fill" />{busy ? "그림 만드는 중…" : direct ? "카톡으로 보내기" : "그림 저장해서 카톡으로 보내기"}</Button>
        {!direct && <p className="text-[0.9rem] font-semibold text-sub">이 주소에서는 카톡 창이 바로 안 열려요. 저장한 그림을 카톡에서 사진으로 보내 주세요.</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="md" onClick={() => save()} data-testid="saying-save"><DownloadSimple size={22} weight="bold" />그림 저장</Button>
          <Button variant="secondary" size="md" onClick={() => { setShift(n => n + 1); sfx("press"); }} data-testid="saying-next"><ArrowsClockwise size={22} weight="bold" />다른 글</Button>
        </div>
      </div>
    </Card>
  );
}
