import { cn } from "@/lib/utils";

// 키오스크 기계 틀(카페·병원 공용): 어두운 테두리 + 밝은 화면 + 위쪽 상호 띠. overlay 는 화면 위에 덮는 창(시간 초과 등).
export function KioskFrame({ brand, sub, testId, overlay, children }: { brand: string; sub: string; testId: string; overlay?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-testid={testId} className="rounded-[2rem] bg-gradient-to-b from-[#2e3566] to-[#141a3a] p-2.5 shadow-lift">
      <div className="relative overflow-hidden rounded-[1.5rem] bg-[#fbf8f4]">
        <div className="flex items-center justify-between gap-2 bg-[#1f2547] px-4 py-2.5 text-white">
          <b className="text-[1.02rem] tracking-tight">{brand}</b><span className="truncate text-[0.78rem] font-semibold text-white/75">{sub}</span>
        </div>
        <div className="min-h-[430px]">{children}</div>
        {overlay}
      </div>
    </div>
  );
}

// 직접 그린 벡터 그림(static/art.js) 넣기 — 앱 안에서 만든 고정 SVG 문자열만 받는다(사용자 입력 아님)
export const Art = ({ svg, className }: { svg: string; className?: string }) =>
  <span aria-hidden="true" className={cn("svgfit block", className)} dangerouslySetInnerHTML={{ __html: svg }} />;

// 줄 선 사람(기존 앱 person()과 같은 그림)
const PERSON_C = [["#F6B38A", "#4C6FFF"], ["#E9A27B", "#2BB673"], ["#F2C29B", "#9B5DE5"], ["#D9956B", "#FF7A59"]];
export const Person = ({ i, h = 44 }: { i: number; h?: number }) => {
  const [sk, cl] = PERSON_C[i % 4];
  return (
    <svg viewBox="0 0 40 52" width={h * 0.77} height={h} aria-hidden="true">
      <circle cx="20" cy="14" r="10" fill={sk} /><path d="M14 9q6-8 13 0q-2-5-7-5t-6 5z" fill="#3A3340" /><rect x="5" y="27" width="30" height="25" rx="13" fill={cl} />
    </svg>
  );
};

// 키오스크 화면 아래 주문 막대(이전 · 합계 · 결제/담기)
export function OrderBar({ left, label, total, right }: { left?: React.ReactNode; label: string; total: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-t border-line bg-white px-3 py-3">
      {left}
      <span className="min-w-0 flex-1 text-[0.85rem] font-semibold leading-tight text-sub">{label}<b className="block text-[1.15rem] font-extrabold text-ink">{total}</b></span>
      {right}
    </div>
  );
}
