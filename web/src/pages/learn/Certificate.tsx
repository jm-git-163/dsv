import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DownloadSimple, Trophy, ArrowLeft } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLearn, doneMap, type Course } from "@/lib/learn";
import { store } from "@/lib/store";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { LoadOrFail } from "./Classroom";

// 수료증(AC-L3): 과정의 모든 강의를 마쳤을 때만. '연습용 앱의 학습 기록이며 공식 자격증이 아닙니다'를 그림 안과 화면에 함께 적는다.
const NOT_OFFICIAL = "연습용 앱의 학습 기록이며 공식 자격증이 아닙니다";
async function draw(c: Course): Promise<HTMLCanvasElement> {
  const W = 1350, H = 1000, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d")!;
  try { await Promise.all([document.fonts.load('800 56px "Pretendard"'), document.fonts.load('500 38px "Pretendard"')]); } catch { /* 기본 글꼴로 */ }
  x.fillStyle = "#FFFBF5"; x.fillRect(0, 0, W, H); x.strokeStyle = "#E8B04A"; x.lineWidth = 14; x.strokeRect(40, 40, W - 80, H - 80); x.lineWidth = 3; x.strokeRect(64, 64, W - 128, H - 128);
  const m = await new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "/static/icons/mascot_wow.png"; });
  if (m) x.drawImage(m, W / 2 - 90, 100, 180, 180);
  const F = (w: number, z: number) => `${w} ${z}px "Pretendard", "Noto Sans KR", sans-serif`; x.textAlign = "center"; x.fillStyle = "#1B1D3A";
  x.font = F(900, 84); x.fillText("수 료 증", W / 2, 370);
  x.font = F(800, 56); x.fillText(`${store.get("alias", "") || "어르신"}님`, W / 2, 480);
  x.font = F(500, 38); x.fillStyle = "#3A3F55"; x.fillText(`꿈결 안심 마을 배움 교실 「${c.title}」 과정의`, W / 2, 570);
  x.fillText(`모든 강의(${c.lessons.length}강)와 확인 퀴즈를 마쳤기에 이 증서를 드립니다.`, W / 2, 625);
  const d = new Date(); x.font = F(600, 36); x.fillText(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, W / 2, 740);
  x.font = F(800, 40); x.fillStyle = "#C2410C"; x.fillText("꿈결 안심 마을 · 안심이", W / 2, 810);
  x.font = F(500, 24); x.fillStyle = "#9A9DB2"; x.fillText(NOT_OFFICIAL, W / 2, 890);
  return cv;
}

export default function Certificate() {
  const { cid = "" } = useParams(); const { d, err } = useLearn();
  const [cv, setCv] = useState<HTMLCanvasElement | null>(null);
  const c = d?.courses.find(x => x.id === cid), done = doneMap(), left = c ? c.lessons.filter(l => !done[l]).length : 0;
  useEffect(() => { if (c && !left) draw(c).then(v => { setCv(v); sfx("achievement"); say(`${c.title} 과정을 모두 마치셨어요. 축하드려요!`); }); }, [c?.id, left]);
  if (!d) return <LoadOrFail err={err} />;
  if (!c) return <Card className="p-6 text-center"><p className="text-[1.1rem] font-bold">없는 과정이에요.</p><Link to="/classroom" className="mt-4 block font-extrabold text-coral underline">배움 교실로</Link></Card>;
  if (left) return (
    <Card className="space-y-4 p-6 text-center">
      <img src="/static/icons/mascot_think.png" alt="" className="mx-auto size-20" />
      <p className="text-[1.15rem] font-extrabold">아직 {left}강 남았어요</p>
      <p className="text-[0.95rem] font-semibold text-sub">「{c.title}」 과정의 모든 강의를 마치면 수료증을 드려요.</p>
      <Button className="w-full" asChild><Link to={`/classroom/${c.id}`}><ArrowLeft size={22} weight="bold" />강의 목록으로</Link></Button>
    </Card>);
  const save = () => cv?.toBlob(b => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `수료증_${c.title}.png`; document.body.appendChild(a); a.click(); a.remove(); say("저장했어요. 가족에게 자랑해 보세요!"); });
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden p-2">
        {cv ? <img src={cv.toDataURL("image/png")} alt={`${c.title} 수료증`} data-testid="cert-img" className="w-full rounded-2xl" />
          : <div className="grid aspect-[27/20] place-items-center"><img src="/static/icons/mascot_think.png" alt="만드는 중" className="size-16 animate-bounce" /></div>}
      </Card>
      <p className="text-center text-[0.88rem] font-semibold text-sub">{NOT_OFFICIAL}</p>
      <Button className="w-full" onClick={save} disabled={!cv}><DownloadSimple size={26} weight="bold" />사진으로 저장하기</Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="md" asChild><Link to="/brag"><Trophy size={22} weight="fill" className="text-coral" />가족에게 자랑</Link></Button>
        <Button variant="secondary" size="md" asChild><Link to={`/classroom/${c.id}`}><ArrowLeft size={22} weight="bold" />과정으로</Link></Button>
      </div>
    </div>
  );
}
