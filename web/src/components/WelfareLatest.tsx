// 혜택 화면 '복지로 최신 목록'(v30, 강의 2주차 DataOps 자동 수집) — 서버가 공공데이터포털 공식 API에서 하루마다 받아 둔 완성본(/api/welfare/latest).
// 수집한 적이 없으면(인증키 없음) 아무것도 그리지 않는다. 글은 복지로가 준 그대로, 자세한 건 복지로 원문으로 연결.
import { useEffect, useState } from "react";
import { ArrowSquareOut, ArrowsClockwise } from "@phosphor-icons/react";
import { Card, SectionTitle } from "@/components/ui/card";

type Item = { id: string; name: string; summary: string; link: string; ministry: string; contact: string; cycle: string; kind: string; online: boolean };
type Conflict = { name: string; label: string; message: string };
type Resp = { source: string | null; fetched_at: string | null; count: number; items: Item[]; conflicts?: Conflict[] };

export function WelfareLatest() {
  const [d, setD] = useState<Resp | null>(null), [more, setMore] = useState(false);
  useEffect(() => { fetch("/api/welfare/latest?limit=30").then(r => r.json()).then(setD).catch(() => setD(null)); }, []);
  if (!d || !d.items.length) return null;
  const list = more ? d.items : d.items.slice(0, 5);
  return (
    <div data-testid="welfare-latest">
      <SectionTitle title="🆕 복지로 최신 목록" hint="65세 이상 · 매일 자동 확인" />
      {/* 상충 정보(#80): 정리해 둔 안내와 숫자가 다르면 하나를 고르지 않고 양쪽 값·출처·날짜를 그대로 보여 준다 */}
      {!!d.conflicts?.length && (
        <Card className="mb-3 bg-honey-soft p-4" data-testid="welfare-conflicts">
          <b className="block text-[1rem] font-extrabold">⚠ 자료마다 숫자가 달라요</b>
          {d.conflicts.map((c, i) => <p key={i} className="mt-1 text-[0.92rem] font-semibold leading-relaxed">{c.message}</p>)}
        </Card>)}
      <Card className="divide-y divide-line/70 overflow-hidden">
        {list.map(it => (
          <a key={it.id} href={it.link} target="_blank" rel="noopener noreferrer" className="block px-4 py-3 active:bg-black/[0.03]" data-welfare={it.id}>
            <b className="flex items-start justify-between gap-2 text-[1.02rem] font-extrabold leading-snug">{it.name}<ArrowSquareOut size={20} className="mt-0.5 shrink-0 text-sub" /></b>
            <span className="mt-1 block text-[0.92rem] font-medium leading-relaxed text-sub">{it.summary}</span>
            <small className="mt-1 block text-[0.8rem] font-bold text-sub">{[it.ministry, it.cycle && `지원 ${it.cycle}`, it.online ? "온라인 신청 가능" : "", it.contact && `문의 ${it.contact}`].filter(Boolean).join(" · ")}</small>
          </a>))}
      </Card>
      {d.items.length > 5 && <button onClick={() => setMore(m => !m)} className="mt-2 flex min-h-12 w-full items-center justify-center gap-1 rounded-2xl bg-white text-[0.98rem] font-extrabold ring-1 ring-line">{more ? "접기" : `${d.items.length - 5}개 더 보기`}</button>}
      <p className="mt-2 flex items-center gap-1 px-1 text-[0.78rem] font-semibold text-sub"><ArrowsClockwise size={14} />출처: {d.source} · 마지막 확인 {d.fetched_at?.replace("T", " ").slice(0, 16)} · 자세한 내용과 신청은 복지로 원문에서</p>
    </div>);
}
