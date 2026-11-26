import { useEffect } from "react";
import { Link } from "react-router-dom";
import { CaretRight, Lightbulb } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";
import { IconTile } from "@/components/IconTile";
import { useLearn, doneMap, look } from "@/lib/learn";
import { say } from "@/lib/speech";

export function LoadOrFail({ err }: { err: boolean }) {
  return err
    ? <Card className="p-6 text-center"><p className="text-[1.1rem] font-bold">강의를 불러오지 못했어요.</p><button onClick={() => location.reload()} className="mt-4 min-h-14 w-full rounded-2xl bg-coral font-extrabold text-white">다시 시도하기</button></Card>
    : <div className="grid min-h-[50vh] place-items-center"><img src="/static/icons/mascot_think.png" alt="불러오는 중" className="size-20 animate-bounce" /></div>;
}
export const Bar = ({ pct, className = "" }: { pct: number; className?: string }) =>
  <span className={`block h-2.5 overflow-hidden rounded-full bg-line ${className}`}><span className="block h-full rounded-full bg-violet transition-[width] duration-500" style={{ width: `${pct}%` }} /></span>;

// 배움 교실: 5과정 35강(공식 기관 자료 근거, 강의마다 출처·확인 날짜 — AC-L1)
export default function Classroom() {
  const { d, err } = useLearn();
  useEffect(() => { say("배움 교실이에요. 배우고 싶은 과정을 골라 주세요."); }, []);
  if (!d) return <LoadOrFail err={err} />;
  const done = doneMap(), tot = Object.keys(d.lessons).length, dn = Object.keys(done).filter(k => d.lessons[k]).length;
  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden">
        <img src="/static/scenes/classroom.jpg" alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="text-[1.45rem] font-extrabold leading-tight">배움 교실</p>
          <p className="text-[0.92rem] font-semibold text-white/90">복지관 수업처럼 차근차근. 한 강의 3~6분, 틀려도 괜찮아요</p>
        </div>
      </Card>
      <Card className="p-4">
        <p className="mb-2 flex items-baseline justify-between text-[0.95rem] font-extrabold"><span>내가 들은 강의</span><span data-testid="learn-total">{dn} / {tot}강</span></p>
        <Bar pct={Math.round((dn / tot) * 100)} />
      </Card>
      <SectionTitle title="과정 고르기" hint={`${d.courses.length}과정`} />
      <Card className="divide-y divide-line/70 overflow-hidden">
        {d.courses.map(c => {
          const [I, tone] = look(c), n = c.lessons.filter(l => done[l]).length, all = n === c.lessons.length;
          return (
            <Link key={c.id} to={`/classroom/${c.id}`} className="flex min-h-[104px] items-center gap-4 px-4 py-3 active:bg-black/[0.03]">
              <IconTile icon={I} tone={tone} />
              <span className="min-w-0 flex-1">
                <b className="flex flex-wrap items-center gap-2 text-[1.08rem] font-extrabold leading-snug">{c.title}{all && <span className="rounded-full bg-teal px-2 py-0.5 text-[0.72rem] font-extrabold text-white">수료</span>}</b>
                <small className="line-clamp-2 block text-[0.84rem] font-medium leading-snug text-sub">{c.desc}</small>
                <span className="mt-1.5 flex items-center gap-2"><Bar pct={Math.round((n / c.lessons.length) * 100)} className="flex-1" /><small className="shrink-0 text-[0.8rem] font-extrabold text-sub">{n} / {c.lessons.length}강</small></span>
              </span>
              <CaretRight size={22} weight="bold" className="shrink-0 text-sub/70" />
            </Link>);
        })}
      </Card>
      <p className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 text-[0.9rem] font-semibold leading-relaxed text-[#6b4600]">
        <Lightbulb size={22} weight="fill" className="mt-0.5 shrink-0" />
        <span>모든 강의는 공식 기관(금융위원회·금감원·경찰청·KISA·질병관리청·기상청 등) 자료를 근거로 만들었고, 강의마다 출처와 확인 날짜를 적었어요. 휴대폰 기종마다 메뉴 이름은 조금 다를 수 있어요.
          <small className="mt-1 block text-[0.8rem] text-[#8a6a2a]">자료 기준일 {d.version} · 다음 점검 {d.review_by}</small></span>
      </p>
    </div>
  );
}
