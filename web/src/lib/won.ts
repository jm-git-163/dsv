// 금액을 한글로(50000 → "오만 원"). 기존 앱(static/app.js wonKo)과 같은 규칙.
export function wonKo(n: number): string {
  if (!n) return "0원";
  const unit = ["", "만", "억"], digit = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"], sub = ["", "십", "백", "천"];
  const four = (x: number) => String(x).padStart(4, "0").split("").map((c, i) => { const v = +c; return v ? (v === 1 && i < 3 ? "" : digit[v]) + sub[3 - i] : ""; }).join("");
  let out = "", k = 0;
  while (n > 0) { const p = n % 10000; if (p) out = four(p) + unit[k] + " " + out; n = Math.floor(n / 10000); k++; }
  return out.trim() + " 원";
}
export const won = (n: number) => n.toLocaleString("ko-KR") + "원";
