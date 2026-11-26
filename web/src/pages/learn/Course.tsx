import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { CaretRight, CheckCircle, Trophy } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/IconTile";
import { useLearn, doneMap, look } from "@/lib/learn";
import { say } from "@/lib/speech";
import { LoadOrFail, Bar } from "./Classroom";

// 과정 화면: 강의 목록(들은 강의는 초록 체크) · 모두 들으면 수료증(AC-L3)
export default function Course() {
  const { cid = "" } = useParams(); const { d, err } = useLearn();
  const c = d?.courses.find(x => x.id === cid);
  useEffect(() => { if (c) say(`${c.title} 과정이에요. 첫 강의부터 차근차근 해 봐요.`); }, [c?.id]);
  if (!d) return <LoadOrFail err={err} />;
  if (!c) return <Card className="p-6 text-center"><p className="text-[1.1rem] font-bold">없는 과정이에요.</p><Link to="/classroom" className="mt-4 block font-extrabold text-coral underline">배움 교실로</Link></Card>;
  const done = doneMap(), n = c.lessons.filter(l => done[l]).length, all = n === c.lessons.length, [I, tone] = look(c);
  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-4"><IconTile icon={I} tone={tone} size={64} />
          <div className="min-w-0"><p className="text-[1.3rem] font-extrabold leading-tight">{c.title}</p><p className="text-[0.88rem] font-semibold leading-snug text-sub">{c.desc}</p></div></div>
        <div className="flex items-center gap-3"><Bar pct={Math.round((n / c.lessons.length) * 100)} className="flex-1" /><b className="text-[0.9rem]">{n} / {c.lessons.length}강</b></div>
      </Card>
      <Card className="divide-y divide-line/70 overflow-hidden">
        {c.lessons.map((id, i) => { const L = d.lessons[id], ok = !!done[id];
          return (
            <Link key={id} to={`/classroom/${c.id}/${id}`} data-lesson={id} className="flex min-h-[84px] items-center gap-3 px-4 py-3 active:bg-black/[0.03]">
              <span className={`grid size-10 shrink-0 place-items-center rounded-full text-[1rem] font-extrabold ${ok ? "bg-teal-soft text-teal" : "bg-paper text-ink-2 ring-1 ring-line"}`}>
                {ok ? <CheckCircle size={26} weight="fill" aria-label="들은 강의" /> : i + 1}</span>
              <span className="min-w-0 flex-1"><b className="block text-[1.05rem] font-extrabold leading-snug">{L.title}</b><small className="block text-[0.84rem] font-medium leading-snug text-sub">{L.goal} · {L.minutes}분</small></span>
              <CaretRight size={22} weight="bold" className="shrink-0 text-sub/70" />
            </Link>); })}
      </Card>
      {all ? <Button className="w-full" asChild><Link to={`/classroom/${c.id}/cert`}><Trophy size={26} weight="fill" />수료증 받기</Link></Button>
        : <p className="text-center text-[0.92rem] font-semibold text-sub">모든 강의를 마치면 수료증을 드려요</p>}
    </div>
  );
}
