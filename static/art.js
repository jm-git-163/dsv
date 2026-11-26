// 직접 그린 벡터 일러스트 (외부 이미지·상표 없음)

let uid = 0;
const id = p => `${p}${++uid}`;

/* ---------- 안내 캐릭터 '안심이' : 둥근 몸 + 새싹 + 작은 방패 배지 ---------- */
export function mascot(mood = "smile", size = 72) {
  const g = id("m"), s = id("ms");
  const mouth = mood === "wow"
    ? `<ellipse cx="60" cy="78" rx="7" ry="8" fill="#7A2E1E"/>`
    : mood === "think"   // '흠' 입(오른쪽이 살짝 올라감) — 시무룩한 아치는 꾸중처럼 읽혀서 바꿈(design/rive/ansimi 와 같은 모양)
      ? `<path d="M57 79 L67 76.5" stroke="#7A2E1E" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : `<path d="M48 74 q12 14 24 0" stroke="#7A2E1E" stroke-width="4.5" fill="#FF8A73" stroke-linecap="round" stroke-linejoin="round"/>`;
  // 눈썹: 놀람은 둘 다 위로, 생각은 오른쪽만 위로 / 생각할 때 눈은 오른쪽 위를 본다
  const bl = mood === "wow" ? 45.5 : mood === "think" ? 49.5 : 49, br = mood === "wow" || mood === "think" ? 45.5 : 49;
  const brow = () => `q5 -3.4 10 0`;
  const look = mood === "think" ? ` transform="translate(2.5 -2.5)"` : "";
  return `<svg class="mascot" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">
  <defs><radialGradient id="${g}" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#FFF7EE"/><stop offset=".55" stop-color="#FFE0C2"/><stop offset="1" stop-color="#FFB98C"/></radialGradient>
  <linearGradient id="${s}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2BC4A8"/><stop offset="1" stop-color="#0E8C7F"/></linearGradient></defs>
  <ellipse cx="60" cy="112" rx="30" ry="5" fill="#000" opacity=".12"/>
  <path d="M60 22 c-6 -12 -18 -14 -22 -8 c8 0 14 4 22 8z" fill="#5CCB7E"/><path d="M60 22 c6 -14 20 -15 24 -8 c-9 0 -16 4 -24 8z" fill="#3FB56A"/>
  <path d="M60 24 C28 24 14 48 14 70 C14 96 34 108 60 108 C86 108 106 96 106 70 C106 48 92 24 60 24Z" fill="url(#${g})"/>
  <ellipse cx="42" cy="44" rx="10" ry="6" fill="#fff" opacity=".7" transform="rotate(-25 42 44)"/>
  <path d="M39 ${bl + 1.2} ${brow()}" stroke="#7A2E1E" stroke-opacity=".65" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M71 ${br + 1.2} ${brow()}" stroke="#7A2E1E" stroke-opacity=".65" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <g${look}><ellipse cx="44" cy="62" rx="7" ry="8.5" fill="#1F2340"/><ellipse cx="76" cy="62" rx="7" ry="8.5" fill="#1F2340"/>
  <circle cx="46.5" cy="59" r="2.6" fill="#fff"/><circle cx="78.5" cy="59" r="2.6" fill="#fff"/></g>
  <ellipse cx="33" cy="76" rx="7" ry="4.5" fill="#FF8C7A" opacity=".55"/><ellipse cx="87" cy="76" rx="7" ry="4.5" fill="#FF8C7A" opacity=".55"/>
  ${mouth}
  <path d="M84 88 l12 -4 l12 4 v8 c0 8 -6 12 -12 14 c-6 -2 -12 -6 -12 -14z" fill="url(#${s})" stroke="#fff" stroke-width="3"/>
  <path d="M91 96 l4 4 l7 -8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}

/* ---------- 키오스크 메뉴 일러스트 ---------- */
function mug(liquid, foam, extra = "") {
  const c = id("c"), l = id("l");
  return `<svg viewBox="0 0 120 120" class="food" aria-hidden="true"><defs>
  <linearGradient id="${c}" x1="0" x2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".7" stop-color="#F1ECE6"/><stop offset="1" stop-color="#DCD3CA"/></linearGradient>
  <radialGradient id="${l}" cx="45%" cy="40%"><stop offset="0" stop-color="${foam}"/><stop offset="1" stop-color="${liquid}"/></radialGradient></defs>
  <ellipse cx="60" cy="100" rx="44" ry="9" fill="#000" opacity=".10"/>
  <ellipse cx="60" cy="96" rx="40" ry="8" fill="#EDE6DE"/><ellipse cx="60" cy="94" rx="34" ry="5.5" fill="#fff"/>
  <path d="M88 52 c18 0 18 26 -2 26" stroke="#E7DFD6" stroke-width="7" fill="none"/>
  <path d="M28 44 h64 l-6 42 c-1 6 -6 9 -12 9 h-28 c-6 0 -11 -3 -12 -9z" fill="url(#${c})"/>
  <ellipse cx="60" cy="44" rx="32" ry="8" fill="#E4DCD3"/><ellipse cx="60" cy="45" rx="28.5" ry="6.2" fill="url(#${l})"/>
  ${extra}
  <path d="M48 32 c-4 -6 4 -10 0 -16 M60 30 c-4 -6 4 -10 0 -16 M72 32 c-4 -6 4 -10 0 -16" stroke="#C9BFB5" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
  <path d="M34 52 l3 28" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/></svg>`;
}
function glass(top, bottom, deco = "", ice = true) {
  const g = id("g");
  return `<svg viewBox="0 0 120 120" class="food" aria-hidden="true"><defs>
  <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
  <ellipse cx="60" cy="106" rx="30" ry="6" fill="#000" opacity=".10"/>
  <path d="M74 8 l-8 40" stroke="#FF6B57" stroke-width="5" stroke-linecap="round"/><path d="M74 8 l-3 14" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
  <path d="M34 26 h52 l-6 74 c-.5 4 -3 6 -7 6 h-26 c-4 0 -6.5 -2 -7 -6z" fill="#fff" opacity=".55" stroke="#E3E8EE" stroke-width="2"/>
  <path d="M37 40 h46 l-4.8 58 c-.4 3 -2.4 4.5 -5.4 4.5 h-25.6 c-3 0 -5 -1.5 -5.4 -4.5z" fill="url(#${g})"/>
  ${ice ? `<rect x="44" y="44" width="14" height="13" rx="3" fill="#fff" opacity=".55" transform="rotate(-12 51 50)"/><rect x="62" y="52" width="13" height="12" rx="3" fill="#fff" opacity=".5" transform="rotate(14 68 58)"/>` : ""}
  ${deco}
  <path d="M41 32 l4 64" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/></svg>`;
}
const cake = () => { const a = id("k"); return `<svg viewBox="0 0 120 120" class="food" aria-hidden="true"><defs><linearGradient id="${a}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF3D1"/><stop offset="1" stop-color="#F7D99A"/></linearGradient></defs>
  <ellipse cx="60" cy="98" rx="48" ry="9" fill="#000" opacity=".1"/><ellipse cx="60" cy="94" rx="46" ry="9" fill="#fff"/>
  <path d="M18 62 L82 40 L102 56 L102 86 L38 92 L18 86Z" fill="url(#${a})"/><path d="M18 62 L82 40 L102 56 L38 76Z" fill="#FFF9E8"/>
  <path d="M38 76 L102 56 L102 64 L38 84Z" fill="#E9A85A" opacity=".35"/><path d="M18 62 L38 76 L38 92 L18 86Z" fill="#F2CF86"/>
  <path d="M18 80 L38 88 L102 80" stroke="#C98A3C" stroke-width="5" fill="none" opacity=".55"/>
  <circle cx="72" cy="44" r="9" fill="#E8344E"/><circle cx="69" cy="41" r="2.5" fill="#fff" opacity=".8"/><path d="M72 35 q4 -8 10 -8" stroke="#3FA45A" stroke-width="3" fill="none"/></svg>`; };
const bread = () => { const a = id("b"); return `<svg viewBox="0 0 120 120" class="food" aria-hidden="true"><defs><radialGradient id="${a}" cx="45%" cy="35%"><stop offset="0" stop-color="#F9D193"/><stop offset=".6" stop-color="#E3A45A"/><stop offset="1" stop-color="#B9732F"/></radialGradient></defs>
  <ellipse cx="60" cy="96" rx="44" ry="8" fill="#000" opacity=".1"/>
  <path d="M14 74 C14 44 40 34 60 34 C80 34 106 44 106 74 C106 90 86 94 60 94 C34 94 14 90 14 74Z" fill="url(#${a})"/>
  <path d="M34 50 q6 20 0 38 M52 40 q6 26 0 52 M70 40 q6 26 0 52 M88 50 q6 20 0 38" stroke="#A9662B" stroke-width="3" fill="none" opacity=".5"/>
  <g fill="#fff">${[[40, 52], [58, 46], [76, 54], [50, 64], [68, 66], [86, 62]].map(([x, y]) => `<rect x="${x}" y="${y}" width="3.5" height="3.5" rx=".8" transform="rotate(30 ${x} ${y})"/>`).join("")}</g></svg>`; };
const waffle = () => { const a = id("w"); let grid = ""; for (let i = 1; i < 5; i++) { grid += `<path d="M${24 + i * 14} 28 v64 M24 ${28 + i * 13} h72" stroke="#B9732F" stroke-width="3" opacity=".45"/>`; }
  return `<svg viewBox="0 0 120 120" class="food" aria-hidden="true"><defs><linearGradient id="${a}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F8C97C"/><stop offset="1" stop-color="#D98F3E"/></linearGradient></defs>
  <ellipse cx="60" cy="100" rx="44" ry="8" fill="#000" opacity=".1"/><rect x="24" y="28" width="72" height="66" rx="14" fill="url(#${a})" transform="rotate(-8 60 61)"/>
  <g transform="rotate(-8 60 61)">${grid}</g><path d="M40 30 q20 10 40 0 q-4 16 -20 18 q-16 -2 -20 -18z" fill="#FFF7EA"/><circle cx="76" cy="40" r="6" fill="#E8344E"/></svg>`; };
const cookie = () => `<svg viewBox="0 0 120 120" class="food" aria-hidden="true"><ellipse cx="60" cy="98" rx="40" ry="7" fill="#000" opacity=".1"/>
  <circle cx="60" cy="60" r="38" fill="#E4A65E"/><circle cx="60" cy="60" r="38" fill="none" stroke="#C98A3C" stroke-width="4"/><circle cx="50" cy="48" r="12" fill="#F2C07F" opacity=".6"/>
  ${[[44, 50], [70, 44], [62, 66], [42, 72], [78, 70], [56, 84]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="4" fill="#5A3320"/>`).join("")}</svg>`;

export const FOOD = {
  americano: () => mug("#3B2418", "#6B4430"),
  decaf: () => mug("#4A2E20", "#7A5440", `<text x="60" y="76" text-anchor="middle" font-size="12" font-weight="800" fill="#8A7F76">DECAF</text>`),
  latte: () => mug("#C8986A", "#F7EAD9", `<path d="M60 40 c-8 0 -10 6 -4 8 c-6 1 -4 6 4 5 c8 1 10 -4 4 -5 c6 -2 4 -8 -4 -8z" fill="#fff" opacity=".9"/>`),
  mocha: () => mug("#5A3424", "#8A5A40", `<ellipse cx="60" cy="42" rx="18" ry="5" fill="#fff"/><path d="M50 40 l20 2" stroke="#5A3424" stroke-width="2"/>`),
  citron: () => mug("#F2B53C", "#FFE08A", `<circle cx="52" cy="44" r="3" fill="#E39A1F"/><circle cx="66" cy="46" r="2.5" fill="#E39A1F"/>`),
  ginger: () => mug("#D9A066", "#F4D2A6"),
  juice: () => glass("#FF8FA0", "#E23B55", `<circle cx="60" cy="30" r="9" fill="#E8344E"/><path d="M60 22 l-4 -5 h8z" fill="#3FA45A"/>`, false),
  ade: () => glass("#FFF6B8", "#FFD84A", `<circle cx="84" cy="34" r="12" fill="#FFE45C" stroke="#F2C41E" stroke-width="3"/><path d="M84 24 v20 M74 34 h20 M77 27 l14 14 M91 27 l-14 14" stroke="#F2C41E" stroke-width="1.6"/>`),
  cake, bread, waffle, cookie,
};

/* ---------- 키오스크: 카드 꽂기 장면 ---------- */
export const cardInsert = () => `<svg viewBox="0 0 240 170" class="insert-art" aria-hidden="true">
  <rect x="30" y="96" width="180" height="54" rx="14" fill="#2A3052"/><rect x="60" y="112" width="120" height="10" rx="5" fill="#0E1230"/>
  <rect x="66" y="114" width="108" height="3" rx="1.5" fill="#4CF0C8" opacity=".9"><animate attributeName="opacity" values=".9;.2;.9" dur="1.2s" repeatCount="indefinite"/></rect>
  <g class="card-anim"><rect x="80" y="8" width="80" height="108" rx="10" fill="#FF6B4A"/><rect x="80" y="8" width="80" height="108" rx="10" fill="url(#cg)"/>
  <rect x="92" y="24" width="22" height="16" rx="4" fill="#FFD66B"/><rect x="92" y="88" width="56" height="6" rx="3" fill="#fff" opacity=".7"/>
  <defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A62"/><stop offset="1" stop-color="#E4402A"/></linearGradient></defs></g>
  <path d="M120 140 v-8" stroke="#fff" stroke-width="0"/></svg>`;

/* ---------- 택시: 지도와 차량 ---------- */
export function cityMap(pin = "home") {
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" class="mapsvg" aria-hidden="true">
  <rect width="400" height="300" fill="#EEF1F4"/>
  <path d="M-10 230 C80 200 140 260 240 230 S380 190 420 210 V310 H-10Z" fill="#CFE8F7"/>
  <rect x="20" y="20" width="110" height="70" rx="10" fill="#DDEFD9"/><rect x="250" y="30" width="120" height="80" rx="10" fill="#E5E8EC"/>
  <rect x="160" y="120" width="80" height="60" rx="10" fill="#E5E8EC"/><rect x="30" y="120" width="90" height="60" rx="10" fill="#E5E8EC"/><rect x="270" y="130" width="110" height="50" rx="10" fill="#DDEFD9"/>
  <path d="M0 105 H400 M145 0 V300 M250 0 V200 M0 195 H400" stroke="#fff" stroke-width="18"/>
  <path d="M0 105 H400 M145 0 V300 M250 0 V200 M0 195 H400" stroke="#FFE3A3" stroke-width="2" stroke-dasharray="10 10"/>
  ${pin === "route" ? `<path d="M80 150 C80 105 145 105 145 105 S250 105 250 70 L300 70" stroke="#1F2340" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="1 0"/>
    <circle cx="80" cy="150" r="11" fill="#22B573" stroke="#fff" stroke-width="4"/><circle cx="300" cy="70" r="11" fill="#E4402A" stroke="#fff" stroke-width="4"/>` : ""}
  </svg>`;
}
export function taxiCar(color = "#FFC233", size = 64) {
  return `<svg width="${size}" height="${size * 0.6}" viewBox="0 0 100 60" aria-hidden="true">
  <ellipse cx="50" cy="54" rx="42" ry="4" fill="#000" opacity=".15"/>
  <path d="M10 40 c0 -8 4 -12 12 -13 l10 -12 c2 -2 4 -3 7 -3 h22 c3 0 5 1 7 3 l10 12 c8 1 12 5 12 13 v6 c0 2 -2 4 -4 4 h-72 c-2 0 -4 -2 -4 -4z" fill="${color}"/>
  <path d="M36 16 h12 v11 h-20z M52 16 h11 l8 11 h-19z" fill="#BFE0F5"/><rect x="42" y="6" width="16" height="6" rx="2" fill="#fff" stroke="#1F2340" stroke-width="1.5"/>
  <circle cx="28" cy="48" r="7" fill="#1F2340"/><circle cx="28" cy="48" r="3" fill="#C9CED8"/><circle cx="72" cy="48" r="7" fill="#1F2340"/><circle cx="72" cy="48" r="3" fill="#C9CED8"/>
  <rect x="84" y="34" width="6" height="4" rx="1" fill="#FFF6C2"/></svg>`;
}
export function caller(kind = "family") {
  const c = kind === "family" ? ["#FFB38A", "#FF7A59"] : ["#9FA8FF", "#5B5FE6"];
  const g = id("cl");
  return `<svg viewBox="0 0 120 120" width="112" height="112" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs>
  <circle cx="60" cy="60" r="56" fill="url(#${g})"/><circle cx="60" cy="48" r="20" fill="#fff" opacity=".92"/><path d="M24 100 c6 -22 22 -30 36 -30 s30 8 36 30" fill="#fff" opacity=".92"/>
  <text x="60" y="56" text-anchor="middle" font-size="24" font-weight="900" fill="${c[1]}">?</text></svg>`;
}

/* ---------- 축하 효과 ---------- */
export function confetti(n = 120) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas"); cv.className = "confetti"; document.body.appendChild(cv);
  const W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio, ctx = cv.getContext("2d");
  const cols = ["#FF5A3C", "#FFC233", "#2BC4A8", "#7C5CFF", "#FF8FB1", "#4DA3FF"];
  const P = Array.from({ length: n }, () => ({ x: W / 2, y: H * 0.35, vx: (Math.random() - .5) * 26 * devicePixelRatio, vy: (-Math.random() * 22 - 8) * devicePixelRatio,
    s: (6 + Math.random() * 8) * devicePixelRatio, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[n * Math.random() % cols.length | 0] }));
  let t = 0; (function f() { ctx.clearRect(0, 0, W, H); t++;
    for (const p of P) { p.vy += .9 * devicePixelRatio; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (t < 140) requestAnimationFrame(f); else cv.remove(); })();
}

/* ---------- 반려 강아지 '복실이' (직접 그린 캐릭터) ---------- */
export function puppy(mood = "happy", size = 200) {
  const g = id("pb"), e = id("pe");
  const eyes = mood === "sleepy"
    ? `<path d="M74 92 q8 6 16 0 M110 92 q8 6 16 0" stroke="#3B2A20" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="82" cy="92" rx="8" ry="10" fill="#2A1E17"/><ellipse cx="118" cy="92" rx="8" ry="10" fill="#2A1E17"/><circle cx="85" cy="88" r="3" fill="#fff"/><circle cx="121" cy="88" r="3" fill="#fff"/>`;
  const mouth = mood === "hungry"
    ? `<ellipse cx="100" cy="124" rx="8" ry="6" fill="#8C3B2E"/>`
    : `<path d="M88 118 q12 14 24 0" stroke="#3B2A20" stroke-width="4" fill="#FF8FA0" stroke-linecap="round"/>`;
  return `<svg class="puppy ${mood}" width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true">
  <defs><radialGradient id="${g}" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#FFF8EE"/><stop offset=".6" stop-color="#F6DFC2"/><stop offset="1" stop-color="#E3BE92"/></radialGradient>
  <linearGradient id="${e}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C98E63"/><stop offset="1" stop-color="#9C6440"/></linearGradient></defs>
  <ellipse cx="100" cy="188" rx="58" ry="8" fill="#000" opacity=".12"/>
  <g class="tail"><path d="M150 150 q30 -10 26 -40" stroke="#E3BE92" stroke-width="14" fill="none" stroke-linecap="round"/></g>
  <ellipse cx="100" cy="150" rx="52" ry="38" fill="url(#${g})"/>
  <ellipse cx="74" cy="182" rx="14" ry="8" fill="#F6DFC2"/><ellipse cx="126" cy="182" rx="14" ry="8" fill="#F6DFC2"/>
  <path d="M100 160 q-10 0 -14 10" stroke="#E8344E" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="86" cy="172" r="6" fill="#FFC233" stroke="#D99A00" stroke-width="2"/>
  <g class="ears"><path d="M52 64 C30 70 28 120 50 124 C62 110 66 84 60 66Z" fill="url(#${e})"/><path d="M148 64 C170 70 172 120 150 124 C138 110 134 84 140 66Z" fill="url(#${e})"/></g>
  <circle cx="100" cy="96" r="52" fill="url(#${g})"/>
  <ellipse cx="80" cy="66" rx="12" ry="7" fill="#fff" opacity=".6" transform="rotate(-20 80 66)"/>
  ${eyes}<ellipse cx="100" cy="108" rx="10" ry="7" fill="#2A1E17"/><circle cx="97" cy="105" r="2.5" fill="#fff" opacity=".8"/>
  ${mouth}<ellipse cx="66" cy="112" rx="9" ry="6" fill="#FF9C8A" opacity=".5"/><ellipse cx="134" cy="112" rx="9" ry="6" fill="#FF9C8A" opacity=".5"/>
  ${mood === "sleepy" ? `<text x="150" y="50" font-size="26" font-weight="900" fill="#7C5CFF">Z</text><text x="168" y="30" font-size="18" font-weight="900" fill="#A48BFF">z</text>` : ""}
  ${mood === "love" ? `<path d="M160 40 c-6 -10 -20 -4 -14 8 l14 12 l14 -12 c6 -12 -8 -18 -14 -8z" fill="#FF5A7A"/>` : ""}
</svg>`;
}

/* ---------------------------------------------------------------- 반려동물 친구 (직접 그린 오리지널 캐릭터)
   공통 '치비' 비례: 큰 머리·작은 몸·아래쪽에 모인 눈·볼터치·하이라이트. 실존 캐릭터를 따라 그리지 않음. */
export const PETS = {
  cream:    { name: "복실이", kind: "크림 강아지", sp: "dog",  ears: "flop",  base: ["#FFF8EE", "#F6DFC2", "#E3BE92"], ear: ["#C98E63", "#9C6440"], tail: "wag",   acc: "#E8344E" },
  maltese:  { name: "몽실이", kind: "하얀 말티즈", sp: "dog",  ears: "fluff", base: ["#FFFFFF", "#F7F3F0", "#E2D9D2"], ear: ["#FFFFFF", "#E8DED6"], tail: "fluff", acc: "#FF7EB0" },
  jindo:    { name: "누렁이", kind: "누렁 진돗개", sp: "dog",  ears: "point", base: ["#FFD9A8", "#F2A55A", "#D9823A"], ear: ["#F2A55A", "#C96F2A"], tail: "curl",  acc: "#3B86F0", muzzle: "#FFF6EA" },
  poodle:   { name: "초코",   kind: "갈색 푸들",   sp: "dog",  ears: "pom",   base: ["#E6B48C", "#B97A50", "#8E5634"], ear: ["#B97A50", "#8E5634"], tail: "pom",   acc: "#16A86B" },
  beagle:   { name: "바둑이", kind: "점박이 강아지", sp: "dog", ears: "flop",  base: ["#FFFFFF", "#F6EFE8", "#E1D3C5"], ear: ["#8E5634", "#5E3A22"], tail: "wag",   acc: "#FFC233", patch: "#B97A50" },
  cheese:   { name: "나비",   kind: "치즈 고양이", sp: "cat",  ears: "point", base: ["#FFE2B8", "#FFB866", "#E8913A"], ear: ["#FFB866", "#E8913A"], tail: "cat",   acc: "#7C5CFF", stripes: "#E07A22", muzzle: "#FFF6EA" },
  tuxedo:   { name: "까망이", kind: "턱시도 고양이", sp: "cat", ears: "point", base: ["#5A5F73", "#2E3142", "#1B1D2A"], ear: ["#2E3142", "#1B1D2A"], tail: "cat",   acc: "#FF5A3C", muzzle: "#FFFFFF", bigEyes: true, dark: true },
  bunny:    { name: "토순이", kind: "하얀 토끼",   sp: "bunny", ears: "long", base: ["#FFFFFF", "#FBF3F4", "#EBDADD"], ear: ["#FFFFFF", "#EBDADD"], tail: "puff",  acc: "#FFC233" },
  hamster:  { name: "햄찌",   kind: "골든 햄스터", sp: "ham",  ears: "round", base: ["#FFE7C2", "#F7C27A", "#E0A050"], ear: ["#F7C27A", "#E0A050"], tail: "none",  acc: "#3BB2E8", muzzle: "#FFFBF4", cheeks: true },
  budgie:   { name: "초롱이", kind: "사랑앵무",    sp: "bird", base: ["#C9F28B", "#7BD35A", "#4FA83A"], wing: ["#5DBB45", "#2F7A2A"], belly: "#B6EB7E", head: "#FFE55C", beak: "#F2C14E", cheek: "#5B8DEF" },
  cockatiel:{ name: "뽀뽀",   kind: "왕관앵무",    sp: "bird", base: ["#F4F1EA", "#DCD6CB", "#B9B1A3"], wing: ["#C7C0B3", "#8F8778"], belly: "#EEE9DF", head: "#FFE07A", beak: "#B8AFA6", cheek: "#FF9A52", crest: "#FFD34E" },
  goldfish: { name: "금동이", kind: "금붕어",      sp: "fish", fin: "veil", base: ["#FFD08A", "#FF8A3C", "#E8562A"], finC: "#FFB070" },
  clown:    { name: "주황이", kind: "흰띠 열대어",  sp: "fish", fin: "short", base: ["#FFC27A", "#FF8A2A", "#E86A12"], finC: "#FF9F45", bands: true },
  betta:    { name: "보라",   kind: "베타",        sp: "fish", fin: "long", base: ["#C7B8FF", "#7C5CFF", "#4B2FC9"], finC: "#B39BFF" },
  turtle:   { name: "느림보", kind: "아기 거북이",  sp: "turtle", base: ["#D8F5B8", "#9BD27A", "#6FAF55"], shell: ["#A7D46F", "#5E9B3C", "#3E7426"] },
};
export const SPECIES_NAME = { dog: "강아지", cat: "고양이", bunny: "토끼", ham: "햄스터", bird: "앵무새", fish: "물고기", turtle: "거북이" };

/* 옷·소품: slot head/face/body/tank, 어떤 종이 입을 수 있는지 */
const FUR = ["dog", "cat", "bunny", "ham"];
export const OUTFITS = {
  ribbon:   { name: "분홍 리본",  slot: "head", cost: 1, sp: [...FUR, "bird", "turtle"] },
  flower:   { name: "꽃핀",       slot: "head", cost: 1, sp: [...FUR, "bird", "turtle"] },
  beanie:   { name: "털모자",     slot: "head", cost: 2, sp: [...FUR, "bird", "turtle"] },
  crown:    { name: "왕관",       slot: "head", cost: 3, sp: [...FUR, "bird", "turtle"] },
  glasses:  { name: "선글라스",   slot: "face", cost: 2, sp: [...FUR, "bird", "turtle"] },
  scarf:    { name: "줄무늬 목도리", slot: "body", cost: 2, sp: [...FUR, "turtle"] },
  sweater:  { name: "파란 니트",  slot: "body", cost: 2, sp: FUR },
  raincoat: { name: "노란 우비",  slot: "body", cost: 2, sp: FUR },
  hanbok:   { name: "색동 한복",  slot: "body", cost: 3, sp: FUR },
  castle:   { name: "어항 성",    slot: "tank", cost: 2, sp: ["fish"] },
  shell:    { name: "조개",       slot: "tank", cost: 1, sp: ["fish"] },
  star:     { name: "불가사리",   slot: "tank", cost: 1, sp: ["fish"] },
};
const ANCHOR = { dog: [44, 1, 94], cat: [44, 1, 94], bunny: [44, 1, 94], ham: [44, 1, 94], bird: [54, 1, 94], turtle: [58, .78, 94] };
function headWear(k) {
  return {
    ribbon: `<g transform="translate(30 8) rotate(18)"><path d="M0 0 l-17 -11 v22 z M0 0 l17 -11 v22 z" fill="#FF7EB0" stroke="#E0558F" stroke-width="2" stroke-linejoin="round"/><circle r="5.5" fill="#E0558F"/></g>`,
    flower: `<g transform="translate(-30 12)">${[0, 72, 144, 216, 288].map(a => `<circle cx="${Math.cos(a * Math.PI / 180) * 9}" cy="${Math.sin(a * Math.PI / 180) * 9}" r="8" fill="#FFB3C7"/>`).join("")}<circle r="6" fill="#FFD84D"/></g>`,
    beanie: `<path d="M-49 32 C-50 -20 50 -20 49 32 Z" fill="#E8344E"/><path d="M-36 6 v20 M-18 -4 v28 M0 -8 v32 M18 -4 v28 M36 6 v20" stroke="#C21F38" stroke-width="3" opacity=".5"/><rect x="-52" y="20" width="104" height="16" rx="8" fill="#FFF3F0"/><circle cy="-14" r="12" fill="#FFF3F0"/>`,
    crown: `<path d="M-28 8 L-28 -20 L-14 -6 L0 -28 L14 -6 L28 -20 L28 8 Z" fill="#FFD23F" stroke="#D9A400" stroke-width="2.5" stroke-linejoin="round"/><circle cx="0" cy="-2" r="4.5" fill="#FF5A7A"/><circle cx="-16" cy="2" r="3.5" fill="#3BB2E8"/><circle cx="16" cy="2" r="3.5" fill="#3BB2E8"/>`,
  }[k] || "";
}
function faceWear(k, y) {
  return k === "glasses" ? `<g><circle cx="82" cy="${y}" r="14" fill="#1B1D2A" opacity=".9"/><circle cx="118" cy="${y}" r="14" fill="#1B1D2A" opacity=".9"/><path d="M96 ${y - 2} q4 -4 8 0" stroke="#1B1D2A" stroke-width="3.5" fill="none"/><path d="M75 ${y - 6} l6 -4 M111 ${y - 6} l6 -4" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>` : "";
}
function bodyWear(k, uid) {
  const shape = "M50 150 Q50 128 100 126 Q150 128 150 150 L148 172 Q100 188 52 172 Z";
  return {
    sweater: `<path d="${shape}" fill="#4C6FFF"/><path d="M56 156 l8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6" stroke="#fff" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="M54 170 Q100 184 146 170" stroke="#3352D6" stroke-width="6" fill="none"/>`,
    raincoat: `<path d="${shape}" fill="#FFD23F"/><path d="M100 128 V182" stroke="#E0A800" stroke-width="3"/><circle cx="92" cy="146" r="4" fill="#E0A800"/><circle cx="92" cy="164" r="4" fill="#E0A800"/><path d="M52 172 Q100 188 148 172" stroke="#E0A800" stroke-width="5" fill="none"/>`,
    hanbok: `<defs><clipPath id="${uid}"><path d="${shape}"/></clipPath></defs><g clip-path="url(#${uid})">${["#E8344E", "#FFD23F", "#2BB673", "#3B86F0", "#FF7EB0", "#FFFFFF"].map((c, i) => `<rect x="40" y="${124 + i * 11}" width="120" height="11" fill="${c}"/>`).join("")}</g><path d="M100 134 q-16 6 -20 20 M100 134 q8 14 2 30" stroke="#C21F38" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    scarf: `<path d="M56 136 Q100 156 144 136 L146 150 Q100 170 54 150 Z" fill="#E8344E"/><path d="M70 146 l4 -8 M88 152 l3 -9 M108 152 l-1 -9 M126 147 l-3 -8" stroke="#fff" stroke-width="4" stroke-linecap="round"/><rect x="114" y="148" width="16" height="30" rx="5" fill="#E8344E" transform="rotate(-12 122 160)"/>`,
  }[k] || "";
}
function tankDecor(k) {
  return {
    castle: `<g transform="translate(132 132)"><rect x="-14" y="0" width="28" height="36" fill="#C9B8A4"/><rect x="-20" y="-10" width="12" height="46" fill="#B8A690"/><rect x="8" y="-10" width="12" height="46" fill="#B8A690"/><path d="M-22 -10 l4 -8 4 8 M6 -10 l4 -8 4 8" fill="#E8344E"/><path d="M-6 36 v-14 a6 6 0 0 1 12 0 v14z" fill="#6B5A48"/></g>`,
    shell: `<g transform="translate(62 166)"><path d="M-16 6 Q0 -22 16 6 Z" fill="#FFC7D6" stroke="#F08FAA" stroke-width="2"/><path d="M0 6 V-12 M-8 6 l3 -14 M8 6 l-3 -14" stroke="#F08FAA" stroke-width="2"/></g>`,
    star: `<path transform="translate(100 172) scale(.9)" d="M0 -14 L4 -4 L15 -4 L6 3 L9 14 L0 7 L-9 14 L-6 3 L-15 -4 L-4 -4 Z" fill="#FF8A5B" stroke="#E2603A" stroke-width="2" stroke-linejoin="round"/>`,
  }[k] || "";
}
function faceParts(P, mood, opt = {}) {
  const dark = P.dark, ink = dark ? "#1B1D2A" : "#3B2A20";
  const ey = opt.ey || 94, ex = opt.ex || 18;
  const eyes = mood === "sleepy"
    ? `<path d="M${100 - ex - 8} ${ey} q8 6 16 0 M${100 + ex - 8} ${ey} q8 6 16 0" stroke="${dark ? "#fff" : "#3B2A20"}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : P.bigEyes
      ? `<ellipse cx="80" cy="${ey - 2}" rx="12" ry="13" fill="#F5D547"/><ellipse cx="120" cy="${ey - 2}" rx="12" ry="13" fill="#F5D547"/><ellipse cx="80" cy="${ey - 1}" rx="6" ry="10" fill="#14121C"/><ellipse cx="120" cy="${ey - 1}" rx="6" ry="10" fill="#14121C"/><circle cx="84" cy="${ey - 7}" r="3.5" fill="#fff"/><circle cx="124" cy="${ey - 7}" r="3.5" fill="#fff"/>`
      : `<ellipse cx="${100 - ex}" cy="${ey}" rx="8.5" ry="10.5" fill="#2A1E17"/><ellipse cx="${100 + ex}" cy="${ey}" rx="8.5" ry="10.5" fill="#2A1E17"/><circle cx="${100 - ex + 3.5}" cy="${ey - 4.5}" r="3.4" fill="#fff"/><circle cx="${100 + ex + 3.5}" cy="${ey - 4.5}" r="3.4" fill="#fff"/><circle cx="${100 - ex - 3}" cy="${ey + 4}" r="1.6" fill="#fff" opacity=".8"/><circle cx="${100 + ex - 3}" cy="${ey + 4}" r="1.6" fill="#fff" opacity=".8"/>`;
  const blush = `<ellipse cx="${100 - ex - 16}" cy="${ey + 18}" rx="9" ry="6" fill="#FF8FA0" opacity="${dark ? .55 : .45}"/><ellipse cx="${100 + ex + 16}" cy="${ey + 18}" rx="9" ry="6" fill="#FF8FA0" opacity="${dark ? .55 : .45}"/>`;
  return { eyes, blush, ink };
}
function moodFx(mood) {
  return (mood === "sleepy" ? `<text x="150" y="50" font-size="26" font-weight="900" fill="#7C5CFF">Z</text><text x="168" y="30" font-size="18" font-weight="900" fill="#A48BFF">z</text>` : "")
    + (mood === "love" ? `<path d="M160 40 c-6 -10 -20 -4 -14 8 l14 12 l14 -12 c6 -12 -8 -18 -14 -8z" fill="#FF5A7A"/>` : "");
}

export function petArt(key = "cream", mood = "happy", size = 200, wear = {}) {
  const P = PETS[key] || PETS.cream, g = id("pg"), e = id("pe"), u = id("pc");
  const [c1, c2, c3] = P.base;
  const grad = `<radialGradient id="${g}" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="${c1}"/><stop offset=".6" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></radialGradient>`;
  const ok = k => k && OUTFITS[k] && OUTFITS[k].sp.includes(P.sp);
  const W = { head: ok(wear.head) ? wear.head : "", face: ok(wear.face) ? wear.face : "", body: ok(wear.body) ? wear.body : "", tank: ok(wear.tank) ? wear.tank : "" };
  const [ht, hs, ey] = ANCHOR[P.sp] || [44, 1, 94];
  const hat = W.head ? `<g class="wear" transform="translate(100 ${ht}) scale(${hs})">${headWear(W.head)}</g>` : "";
  const shadow = `<ellipse cx="100" cy="188" rx="58" ry="8" fill="#000" opacity=".12"/>`;
  const wrap = (inner, defs = "") => `<svg class="puppy sp-${P.sp} ${mood}" width="${size}" height="${size}" viewBox="0 0 200 200" aria-hidden="true"><defs>${grad}${defs}</defs>${inner}${moodFx(mood)}</svg>`;
  const pink = "#FFB3C1";

  if (P.sp === "fish") {
    const { ink } = faceParts(P, mood);
    const eye = mood === "sleepy" ? `<path d="M70 92 q8 6 16 0" stroke="#2A1E17" stroke-width="4.5" fill="none" stroke-linecap="round"/>`
      : `<circle cx="78" cy="92" r="12" fill="#fff"/><circle cx="76" cy="93" r="7.5" fill="#1B1D2A"/><circle cx="79" cy="89" r="2.8" fill="#fff"/>`;
    const mouth = mood === "hungry" ? `<ellipse cx="57" cy="106" rx="5" ry="6" fill="#8C3B2E"/>` : `<path d="M54 104 q5 6 10 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const tail = { veil: `<path d="M134 100 C160 64 186 70 180 92 C176 100 170 100 166 100 C170 100 176 100 180 108 C186 130 160 136 134 100Z" fill="${P.finC}" opacity=".9"/>`,
                   short: `<path d="M134 100 L164 78 Q156 100 164 122 Z" fill="${P.finC}"/>`,
                   long: `<path d="M132 100 C170 50 196 80 186 104 C196 128 170 150 132 100Z" fill="${P.finC}" opacity=".85"/><path d="M90 74 C96 30 140 40 130 82Z M92 126 C100 170 140 160 128 118Z" fill="${P.finC}" opacity=".75"/>` }[P.fin];
    const bands = P.bands ? `<defs><clipPath id="${u}"><ellipse cx="96" cy="100" rx="42" ry="30"/></clipPath></defs><g clip-path="url(#${u})"><rect x="94" y="60" width="13" height="80" fill="#fff" stroke="#2A1E17" stroke-width="3"/><rect x="120" y="60" width="11" height="80" fill="#fff" stroke="#2A1E17" stroke-width="3"/></g>` : "";
    const water = `<radialGradient id="${e}" cx="50%" cy="30%" r="75%"><stop offset="0" stop-color="#E8F8FF"/><stop offset="1" stop-color="#9FD8F2"/></radialGradient>`;
    return wrap(`${shadow}<circle cx="100" cy="102" r="84" fill="url(#${e})" stroke="#CFEAF6" stroke-width="5"/>
      <path d="M40 54 a80 80 0 0 1 40 -30" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>
      <ellipse cx="100" cy="176" rx="62" ry="10" fill="#F3D9A4"/><path d="M48 176 q-6 -30 6 -52 q-2 24 6 52z M58 176 q4 -26 -4 -40" fill="#58C27D"/>
      ${W.tank ? tankDecor(W.tank) : ""}
      <g class="fish">${tail}<path d="M92 72 Q108 54 126 74 Z" fill="${P.finC}"/><ellipse cx="96" cy="100" rx="42" ry="30" fill="url(#${g})"/>${bands}
      <path d="M100 112 q10 14 22 6" fill="${P.finC}"/>${eye}${mouth}<ellipse cx="70" cy="110" rx="7" ry="4.5" fill="#FF8FA0" opacity=".5"/></g>
      <g class="bubbles" fill="none" stroke="#fff" stroke-width="2.5"><circle cx="46" cy="80" r="5"/><circle cx="40" cy="60" r="3.5"/><circle cx="48" cy="44" r="2.5"/></g>`, water);
  }

  if (P.sp === "bird") {
    const { eyes, blush } = faceParts(P, mood, { ey: 92, ex: 17 });
    const beak = mood === "hungry" ? `<path d="M92 104 Q100 96 108 104 L100 122Z" fill="${P.beak}"/><path d="M95 108 L105 108 L100 116Z" fill="#8C3B2E"/>`
      : `<path d="M91 104 Q100 95 109 104 Q104 118 100 120 Q96 118 91 104Z" fill="${P.beak}" stroke="#00000022" stroke-width="1.5"/>`;
    const crest = P.crest ? `<path d="M96 50 C88 26 92 10 104 6 C98 20 104 34 108 50Z M104 52 C108 30 120 20 128 22 C118 30 116 42 114 54Z" fill="${P.crest}"/>` : "";
    const cheek = P.sp === "bird" && P.crest ? `<circle cx="70" cy="110" r="11" fill="${P.cheek}" opacity=".9"/><circle cx="130" cy="110" r="11" fill="${P.cheek}" opacity=".9"/>`
      : `<circle cx="88" cy="128" r="4" fill="${P.cheek}"/><circle cx="112" cy="128" r="4" fill="${P.cheek}"/>`;
    return wrap(`${shadow}<path d="M30 178 H172" stroke="#8E5634" stroke-width="9" stroke-linecap="round"/><path d="M150 178 q10 -10 20 -6" stroke="#58C27D" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path class="tail" d="M104 160 L128 198 L112 198 Z" fill="${P.wing[1]}"/>${crest}
      <circle cx="100" cy="112" r="58" fill="url(#${g})"/><ellipse cx="100" cy="78" rx="42" ry="28" fill="${P.head}" opacity=".95"/>
      <ellipse cx="100" cy="140" rx="34" ry="26" fill="${P.belly}"/>
      <g class="wings"><ellipse cx="150" cy="128" rx="17" ry="32" fill="${P.wing[0]}" transform="rotate(-14 150 128)"/><path d="M144 116 q8 8 6 22 M138 126 q8 8 6 20" stroke="${P.wing[1]}" stroke-width="3" fill="none"/>
      <ellipse cx="50" cy="128" rx="17" ry="32" fill="${P.wing[0]}" transform="rotate(14 50 128)"/><path d="M56 116 q-8 8 -6 22 M62 126 q-8 8 -6 20" stroke="${P.wing[1]}" stroke-width="3" fill="none"/></g>
      <ellipse cx="80" cy="66" rx="12" ry="7" fill="#fff" opacity=".55" transform="rotate(-20 80 66)"/>
      ${cheek}${eyes}${beak}${blush}
      <path d="M88 168 l-4 10 M88 168 l4 10 M112 168 l-4 10 M112 168 l4 10" stroke="#F2A06A" stroke-width="4" stroke-linecap="round"/>
      ${W.face ? faceWear(W.face, 92) : ""}${hat}`);
  }

  if (P.sp === "turtle") {
    const { eyes, blush, ink } = faceParts(P, mood, { ey: 92, ex: 15 });
    const mouth = mood === "hungry" ? `<ellipse cx="100" cy="114" rx="7" ry="5" fill="#8C3B2E"/>` : `<path d="M90 110 q10 10 20 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    const [s1, s2, s3] = P.shell;
    return wrap(`${shadow}
      <ellipse cx="54" cy="176" rx="16" ry="10" fill="${c2}"/><ellipse cx="146" cy="176" rx="16" ry="10" fill="${c2}"/>
      <path d="M36 166 Q38 104 100 102 Q162 104 164 166 Z" fill="${s2}" stroke="${s3}" stroke-width="4"/>
      <path d="M100 112 l16 10 v18 l-16 10 l-16 -10 v-18z M60 140 l14 -8 l12 8 v14 h-26z M140 140 l-14 -8 l-12 8 v14 h26z" fill="${s1}" stroke="${s3}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M36 166 H164" stroke="${s3}" stroke-width="6" stroke-linecap="round"/>
      ${W.body ? `<g transform="translate(0 -12)">${bodyWear(W.body, u)}</g>` : ""}
      <circle cx="100" cy="94" r="38" fill="url(#${g})"/><ellipse cx="86" cy="72" rx="10" ry="6" fill="#fff" opacity=".55" transform="rotate(-20 86 72)"/>
      ${eyes}${mouth}${blush}${W.face ? faceWear(W.face, 92) : ""}${hat}`);
  }

  // 털 있는 친구: 강아지·고양이·토끼·햄스터
  const cat = P.sp === "cat", dog = P.sp === "dog";
  const { eyes, blush, ink } = faceParts(P, mood);
  const earsBack = {
    flop: `<path d="M52 64 C30 70 28 120 50 124 C62 110 66 84 60 66Z" fill="url(#${e})"/><path d="M148 64 C170 70 172 120 150 124 C138 110 134 84 140 66Z" fill="url(#${e})"/>`,
    fluff: [[50, 78], [44, 98], [50, 116], [150, 78], [156, 98], [150, 116]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="url(#${e})" stroke="${c3}" stroke-width="1.5"/>`).join(""),
    point: `<path d="M56 74 L50 26 L92 50 Z" fill="url(#${e})"/><path d="M144 74 L150 26 L108 50 Z" fill="url(#${e})"/><path d="M60 64 L57 38 L80 52 Z" fill="${pink}"/><path d="M140 64 L143 38 L120 52 Z" fill="${pink}"/>`,
    pom: [[50, 90], [44, 110], [52, 128], [150, 90], [156, 110], [148, 128]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="15" fill="url(#${e})"/>`).join(""),
    long: `<g transform="rotate(-12 78 40)"><ellipse cx="78" cy="30" rx="14" ry="38" fill="url(#${e})" stroke="${c3}" stroke-width="1.5"/><ellipse cx="78" cy="32" rx="6.5" ry="27" fill="${pink}"/></g><g transform="rotate(14 122 40)"><ellipse cx="122" cy="30" rx="14" ry="38" fill="url(#${e})" stroke="${c3}" stroke-width="1.5"/><ellipse cx="122" cy="32" rx="6.5" ry="27" fill="${pink}"/></g>`,
    round: `<circle cx="62" cy="54" r="15" fill="url(#${e})"/><circle cx="138" cy="54" r="15" fill="url(#${e})"/><circle cx="62" cy="55" r="8" fill="${pink}"/><circle cx="138" cy="55" r="8" fill="${pink}"/>`,
  }[P.ears];
  const tail = {
    wag: `<g class="tail"><path d="M150 150 q30 -10 26 -40" stroke="${c3}" stroke-width="14" fill="none" stroke-linecap="round"/></g>`,
    fluff: `<g class="tail"><circle cx="160" cy="132" r="16" fill="${c1}" stroke="${c3}" stroke-width="1.5"/><circle cx="170" cy="118" r="12" fill="${c1}" stroke="${c3}" stroke-width="1.5"/></g>`,
    curl: `<g class="tail"><path d="M148 152 c30 2 36 -34 14 -38 c-14 -2 -16 14 -4 16" stroke="${c2}" stroke-width="13" fill="none" stroke-linecap="round"/></g>`,
    pom: `<g class="tail"><path d="M150 152 q14 -10 16 -26" stroke="${c2}" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="167" cy="122" r="13" fill="${c2}"/></g>`,
    cat: `<g class="tail"><path d="M150 160 c34 6 40 -30 26 -54" stroke="${c2}" stroke-width="12" fill="none" stroke-linecap="round"/>${P.stripes ? `<path d="M170 140 l10 -2 M176 124 l9 -4" stroke="${P.stripes}" stroke-width="5" stroke-linecap="round"/>` : ""}</g>`,
    puff: `<g class="tail"><circle cx="152" cy="160" r="13" fill="#fff" stroke="${c3}" stroke-width="1.5"/></g>`,
    none: "",
  }[P.tail];
  const nose = dog ? `<ellipse cx="100" cy="110" rx="10" ry="7" fill="#2A1E17"/><circle cx="97" cy="107" r="2.5" fill="#fff" opacity=".8"/>`
    : `<path d="M94 106 h12 l-6 7 z" fill="#FF8FA0" stroke="#E2667E" stroke-width="1.2" stroke-linejoin="round"/>`;
  const mouth = mood === "hungry" ? `<ellipse cx="100" cy="124" rx="8" ry="6" fill="#8C3B2E"/>`
    : dog ? `<path d="M88 118 q12 14 24 0" stroke="${ink}" stroke-width="4" fill="#FF8FA0" stroke-linecap="round"/>`
          : `<path d="M90 116 q5 7 10 0 q5 7 10 0" stroke="${ink}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const whisk = !dog ? `<g stroke="${P.dark ? "#fff" : "#B08A6E"}" stroke-width="2" stroke-linecap="round" opacity=".7"><path d="M66 108 l-20 -4 M66 114 l-20 3 M134 108 l20 -4 M134 114 l20 3"/></g>` : "";
  const muzzle = P.muzzle ? `<ellipse cx="100" cy="116" rx="${P.cheeks ? 40 : 30}" ry="${P.cheeks ? 26 : 20}" fill="${P.muzzle}"/>` : "";
  const cheeks = P.cheeks ? `<circle cx="62" cy="112" r="17" fill="${P.muzzle}"/><circle cx="138" cy="112" r="17" fill="${P.muzzle}"/>` : "";
  const patch = P.patch ? `<ellipse cx="120" cy="90" rx="20" ry="18" fill="${P.patch}" opacity=".9"/>` : "";
  const stripes = P.stripes ? `<path d="M90 50 l2 12 M100 47 v14 M110 50 l-2 12" stroke="${P.stripes}" stroke-width="5" stroke-linecap="round"/>` : "";
  const topPom = P.ears === "pom" ? `<circle cx="88" cy="48" r="14" fill="${c2}"/><circle cx="112" cy="48" r="14" fill="${c2}"/><circle cx="100" cy="40" r="15" fill="${c2}"/>` : "";
  const belly = P.muzzle && !P.cheeks ? `<ellipse cx="100" cy="158" rx="28" ry="24" fill="${P.muzzle}"/>` : "";
  const collar = W.body ? "" : `<path d="M70 140 q30 18 60 0 l-6 12 q-24 10 -48 0z" fill="${P.acc}"/><circle cx="100" cy="152" r="5" fill="#FFD866" stroke="#D99A00" stroke-width="1.5"/>`;
  return wrap(`${shadow}${tail}
    <ellipse cx="100" cy="150" rx="52" ry="38" fill="url(#${g})"/>${belly}
    <ellipse cx="74" cy="182" rx="14" ry="8" fill="${c2}"/><ellipse cx="126" cy="182" rx="14" ry="8" fill="${c2}"/>
    ${collar}${W.body ? bodyWear(W.body, u) : ""}
    <g class="ears">${earsBack}</g>
    <circle cx="100" cy="96" r="52" fill="url(#${g})"/>${topPom}${stripes}
    <ellipse cx="80" cy="64" rx="12" ry="7" fill="#fff" opacity="${P.dark ? .18 : .55}" transform="rotate(-20 80 64)"/>
    ${cheeks}${muzzle}${patch}${eyes}${nose}${mouth}${whisk}${blush}
    ${W.face ? faceWear(W.face, 94) : ""}${hat}`,
    `<linearGradient id="${e}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.ear[0]}"/><stop offset="1" stop-color="${P.ear[1]}"/></linearGradient>`);
}
