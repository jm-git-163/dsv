import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Heart, ForkKnife, Sparkle, TShirt, MapPin, Lightbulb, Camera, ArrowsClockwise, SpeakerHigh, PersonSimpleWalk, HandPointing, Star } from "@phosphor-icons/react";
import { PETS, petArt } from "@art";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PetImg } from "@/components/PetImg";
import { useToast } from "@/components/Toast";
import { SPECIES, PET_LINES, PETFOOD } from "@/data/pets";
import { petState, savePet, hasPet, streakOf, moodOf, OUTFIT_IDS, type Pet } from "@/lib/pet";
import { store, stars } from "@/lib/store";
import { markDaily } from "@/lib/progress";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { cn } from "@/lib/utils";

// 반려동물 친구(AC-PR·AC-P1·AC-PF) — 기존 앱 pet()과 같은 규칙: 돌보기·간식(별)·재롱(처음만 별 1개)·옷장(별로 사고 갈아입기)·사진 저장
type Tab = "care" | "snack" | "trick" | "closet";
// 옷장(v30): 힉스필드로 종마다 새로 그린 옷 입은 그림 2벌. 물고기는 어항 꾸미기·털모자
const OUTFIT_INFO: Record<string, { name: string; fish: string; cost: number; line: string }> = {
  hanbok: { name: "한복 조끼", fish: "연꽃 어항", cost: 3, line: "고운 한복 어때요? 복주머니도 달았어요!" },
  winter: { name: "털모자·목도리", fish: "털모자", cost: 3, line: "따뜻해요! 어르신도 외출할 땐 모자 꼭 쓰세요." },
};
type Feed = null | "pour" | "eat" | "happy";
const FX = ["✨", "🎉", "💫"];

export default function PetPage() {
  if (!hasPet()) return <Navigate to="/pet/pick?first=1" replace />;
  return <PetRun />;
}

function PetRun() {
  const nav = useNavigate();
  const [toastNode, toast] = useToast();
  const [p, setP] = useState<Pet>(() => petState()), [tab, setTab] = useState<Tab>("care"), [, setStarsN] = useState(stars());
  const P = PETS[p.kind ?? ""] ?? PETS.cream, kind = PETS[p.kind ?? ""] ? p.kind! : "cream", SP = SPECIES[P.sp];
  const look = p.outfit ? `${kind}-${p.outfit}` : kind;   // 옷 입은 그림 이름
  const mood = moodOf(p), streak = streakOf(p);
  const lines: Record<string, string> = { sleepy: "졸려요… 조금만 쉬었다가 놀아요.", hungry: `배고파요! 밥 주세요 ${SP.sound}`, love: "오늘 너무 행복해요! 같이 연습하러 갈까요?", happy: "반가워요! 오늘도 같이 놀아요!" };
  const [line, setLine] = useState(() => p.newDay ? `오늘도 와 주셨네요! ${streak}일째 만나요. 오늘 가족에게 안부 전화 한 통 어때요?` : lines[mood]);
  const [anim, setAnim] = useState<{ cls: string; n: number }>({ cls: "", n: 0 }), [floats, setFloats] = useState<{ id: number; em: string; left: number }[]>([]);
  const [feed, setFeed] = useState<Feed>(null), [teach, setTeach] = useState(false), [word, setWord] = useState("");
  const busy = useRef(false);

  useEffect(() => { say(line); }, []);
  const talk = (t: string) => { setLine(t); say(t); };
  const animate = (cls: string) => setAnim(a => ({ cls, n: a.n + 1 }));
  const float = (em: string, n = 1) => { const base = Date.now(); setFloats(f => [...f, ...Array.from({ length: n }, (_, i) => ({ id: base + i + Math.random(), em, left: 30 + Math.random() * 40 }))]); };
  const update = (fn: (q: Pet) => void) => { const q = petState(); fn(q); savePet(q); markDaily("pet"); setP({ ...q }); setStarsN(stars()); };
  const pay = (cost: number) => { if (cost > stars()) { toast(`별이 ${cost}개 필요해요. 연습을 하나 끝내면 별을 받아요!`); return false; } if (cost) store.set("stars", stars() - cost); return true; };
  const act = (k: "joy" | "hunger" | "energy", v: number, t: string, em: string, cls: string) => {
    update(q => { q[k] = Math.min(100, q[k] + v); if (k !== "energy") q.energy = Math.max(0, q.energy - 5); }); sfx("success"); float(em); animate(cls); talk(t);
  };

  // 가만히 있어도 살아 있는 느낌: 가끔 혼자 움직이고 말을 건다
  useEffect(() => {
    let n = 0;
    const id = window.setInterval(() => { if (busy.current) return; n++; if (n % 3 === 0) talk(PET_LINES[Math.floor(Math.random() * PET_LINES.length)]); else animate(["t-wiggle", "t-tilt", "t-jump"][n % 3]); }, 7000);
    return () => window.clearInterval(id);
  }, []);

  // 밥 주기(AC-PF): 붓기 → 먹기(그림·바삭 소리·배부름 차오름) → 폴짝·하트·한마디, 약 4초
  const feedNow = () => {
    if (busy.current) return; busy.current = true;
    const [fname] = PETFOOD[P.sp] ?? PETFOOD.dog;
    setFeed("pour"); sfx("press"); say(`${fname}를 줄게요.`);
    // (펫 칸이 위에 붙어 있어 늘 보이므로 화면을 펫 쪽으로 옮기지 않는다 — 옮기면 버튼이 화면 밖으로 나갔다)
    window.setTimeout(() => { setFeed("eat"); sfx("press"); }, 1200);
    window.setTimeout(() => { setFeed("happy"); sfx("achievement"); float("💕", 3); float("✨", 2); talk(`냠냠, 배불러요! ${SP.sound} 어르신도 식사 꼭 챙기세요!`); }, 3300);
    window.setTimeout(() => { update(q => { q.hunger = Math.min(100, q.hunger + 30); q.joy = Math.min(100, q.joy + 8); q.energy = Math.max(0, q.energy - 3); }); setFeed(null); busy.current = false; }, 4300);
  };

  const photo = async () => {
    const W = 1080, H = 1080, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!;
    try { await document.fonts.load('800 72px "Pretendard"'); } catch { /* 기본 글꼴 */ }
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#FFF1E6"); g.addColorStop(1, "#D7EFC9"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // v30: 화면과 같은 3D 그림으로 저장(코드 그림 SVG는 그림이 없을 때만)
    const load = (src: string) => new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    const im = (await load(`/static/pets/cut/${look}_happy.webp`)) ?? (await load("data:image/svg+xml;charset=utf-8," + encodeURIComponent(petArt(kind, mood === "sleepy" ? "happy" : "love", 760, {}))));
    if (im) x.drawImage(im, 160, 90, 760, 760);
    x.textAlign = "center"; x.fillStyle = "#1B1D3A"; x.font = '800 72px "Pretendard", sans-serif'; x.fillText(`우리 ${p.name}`, W / 2, 930);
    x.fillStyle = "#6B6F86"; x.font = '500 34px "Pretendard", sans-serif'; x.fillText(`${P.kind} · 함께한 날 ${p.days.length}일 · 꿈결 안심 마을`, W / 2, 990);
    c.toBlob(b => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `${p.name}_사진.png`; document.body.appendChild(a); a.click(); a.remove();
      toast("사진을 저장했어요! 가족에게 카톡으로 보낼 수 있어요."); }, "image/png");
  };

  const pose = feed === "eat" ? "eat" : feed === "happy" ? "happy" : mood === "sleepy" ? "sleep" : mood === "love" ? "happy" : "sit";
  const svgMood = feed === "happy" ? "love" : mood;
  const hungerShown = feed === "eat" || feed === "happy" ? Math.min(100, p.hunger + 30) : p.hunger;
  // 휴대폰에서 버튼을 누르면 펫이 화면 위로 사라졌다(2026-11-29 엄마 폰 시연: '밥 줄 때 누렁이가 안 보임') → 상태 막대는 펫 칸 안에 작게
  const meter = (label: string, v: number, color: string, key: string) => (
    <div className="min-w-0 flex-1 text-left text-[0.85rem] font-extrabold" data-meter={key}>
      <span className="flex justify-between"><span>{label}</span><span data-value>{Math.round(v)}</span></span>
      <span className="mt-0.5 block h-2.5 overflow-hidden rounded-full bg-white/80 ring-1 ring-line/60"><span className="block h-full rounded-full transition-[width] duration-[1400ms] ease-out" style={{ width: `${Math.round(v)}%`, background: color }} /></span>
    </div>);
  // v30: 옛 옷장(코드 그림 SVG로 바뀌던 것)은 뺐고, 옷 입은 3D 그림 한 벌을 통째로 바꿔 끼우는 새 옷장(OUTFIT_INFO)
  const tabs: [Tab, string, typeof Heart][] = [["care", "돌보기", Heart], ["snack", "간식", ForkKnife], ["trick", "재롱", Sparkle], ["closet", P.sp === "fish" ? "꾸미기" : "옷장", TShirt]];
  const shopBtn = "flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-2xl bg-white p-2 text-center shadow-card ring-1 ring-line/70";
  const [fcol] = [(PETFOOD[P.sp] ?? PETFOOD.dog)[1]];

  return (
    <div className="space-y-4">
      {toastNode}
      <Card className="sticky top-[var(--hdr,73px)] z-20 overflow-hidden bg-gradient-to-b from-[#fff4ea] to-[#eaf6e2] px-3 pb-3 pt-3 text-center shadow-lift" data-testid="pet-stage">
        <motion.p key={line} initial={{ opacity: 0, y: 6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} data-testid="pet-line"
          className="relative mx-auto mb-1 max-w-[94%] rounded-2xl bg-white px-3.5 py-2 text-[1rem] font-bold leading-snug shadow-card">{line}</motion.p>
        <div className="relative mx-auto w-fit">
          <button onClick={() => { if (!busy.current) act("joy", 8, ["헤헤, 간지러워요!", "또 쓰다듬어 주세요~", `${SP.sound} 좋아요!`][Math.floor(Math.random() * 3)], "💕", "t-wiggle"); }}
            aria-label={`${p.name} 쓰다듬기`} className="block">
            <span key={`${anim.cls}-${anim.n}`} className={cn("petbox inline-block", feed === "eat" ? "t-eat" : feed === "happy" ? "t-jump" : anim.cls)}>
              <PetImg key={`${pose}-${look}`} kind={look} pose={pose} mood={svgMood} size={150} className="max-h-[22vh] w-auto max-w-[46vw]" />
            </span>
          </button>
          {/* 그릇: 붓는 동안 펫 발밑에. 먹는 3D 그림에는 그릇이 그려져 있다 */}
          <AnimatePresence>
            {feed === "pour" && P.sp !== "fish" && (
              <motion.svg key="bowl" initial={{ y: 24, opacity: 0, scale: 0.6 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0 }} viewBox="0 0 120 60" width="100" height="50" data-testid="pet-bowl"
                className="pointer-events-none absolute bottom-1 left-1/2 -ml-[50px]"><ellipse cx="60" cy="18" rx="54" ry="12" fill="#F7B6C8" /><path d="M6 18 Q12 56 60 56 Q108 56 114 18Z" fill="#FF8FB1" /><ellipse cx="60" cy="18" rx="46" ry="8" fill="#7A4A2E" opacity={0.25} /></motion.svg>)}
          </AnimatePresence>
          {feed === "pour" && Array.from({ length: 16 }, (_, i) => <i key={i} className="kib" style={{ background: fcol, left: `${44 + ((i * 37) % 12)}%`, top: "38%", ["--fall" as string]: "95px", animationDelay: `${i * 35}ms` }} />)}
        </div>
        {floats.map(f => <span key={f.id} className="float-up" style={{ left: `${f.left}%`, top: "35%" }} onAnimationEnd={() => setFloats(x => x.filter(y => y.id !== f.id))}>{f.em}</span>)}
        <div className="mt-1 flex gap-3">
          {meter("배부름", hungerShown, "linear-gradient(90deg,#FFD866,#FF9A62)", "hunger")}
          {meter("기분", p.joy, "linear-gradient(90deg,#FF8FB1,#FF5A3C)", "joy")}
          {meter("기운", p.energy, "linear-gradient(90deg,#8CC4FF,#3B86F0)", "energy")}
        </div>
      </Card>
      <div role="tablist" className="grid grid-cols-4 gap-1.5 rounded-[var(--radius-card)] bg-white p-1.5 shadow-card ring-1 ring-line/70">
        {tabs.map(([k, t, I]) => (
          <button key={k} role="tab" aria-selected={tab === k} data-tab={k} onClick={() => { setTab(k); sfx("press"); }}
            className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[0.82rem] font-extrabold leading-tight", tab === k ? "bg-coral text-white" : "text-ink-2")}><I size={22} weight="fill" />{t}</button>))}
      </div>

      {tab === "care" && <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {([["feed", "밥 주기", ForkKnife, "bg-honey-soft text-[#8a5a00]", feedNow],
             ["petting", "쓰다듬기", Heart, "bg-coral-soft text-coral", () => act("joy", 20, "헤헤, 기분 좋아요! 사랑해요!", "💕", "t-wiggle")],
             ["walk", P.sp === "fish" ? "물 갈아 주기" : P.sp === "bird" ? "새장 밖 놀이" : "산책 가기", MapPin, "bg-teal-soft text-teal",
               () => act("joy", 25, `${SP.walk} 어르신도 오늘 바깥 공기 한 번 쐬고 오세요. 걷기는 몸에 좋아요!`, "🐾", "t-walk")]] as const).map(([id, t, I, c, fn]) => (
            <button key={id} data-act={id} onClick={() => { if (!busy.current) fn(); }} className={shopBtn}>
              <span className={cn("grid size-12 place-items-center rounded-2xl", c)}><I size={26} weight="fill" /></span><b className="text-[0.95rem] leading-tight">{t}</b></button>))}
        </div>
        <Tip text={SP.tip} title="알아두세요" />
      </div>}

      {tab === "snack" && <div className="space-y-3">
        <p className="px-1 text-[0.92rem] font-semibold text-sub">연습을 끝내면 받는 별로 간식을 살 수 있어요. 지금 별 <b className="text-ink">{stars()}개</b></p>
        <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
          {SP.snacks.map(([em, n, cost, h, j], i) => (
            <button key={n} data-snack={i} className={shopBtn} onClick={() => {
              if (busy.current || !pay(cost)) return;
              update(q => { q.hunger = Math.min(100, q.hunger + h); q.joy = Math.min(100, q.joy + j); }); sfx("success"); float(em); animate("t-jump");
              talk(cost >= 2 ? `우와, ${n}! 최고의 날이에요! ${SP.sound}` : `${n} 냠냠! 고마워요 ${SP.sound}`);
            }}><span className="text-[2.2rem] leading-none">{em}</span><b className="text-[0.98rem]">{n}</b><small className="text-[0.82rem] font-bold text-sub">{cost ? `별 ${cost}개` : "무료"}</small></button>))}
        </div>
        <Tip text={SP.tip} />
      </div>}

      {tab === "closet" && <div className="space-y-3">
        <p className="px-1 text-[0.92rem] font-semibold text-sub">처음 한 번만 별로 사면 언제든 갈아입혀요. 지금 별 <b className="text-ink">{stars()}개</b></p>
        <div className="grid grid-cols-2 gap-2">
          {OUTFIT_IDS.map(o => { const info = OUTFIT_INFO[o], own = p.closet.includes(o), on = p.outfit === o, label = P.sp === "fish" ? info.fish : info.name;
            return (
              <button key={o} data-outfit={o} aria-pressed={on} className={cn(shopBtn, "min-h-[150px]", on && "ring-2 ring-coral")} onClick={() => {
                if (busy.current) return;
                if (on) { update(q => { delete q.outfit; }); talk(`편한 옷으로 갈아입었어요 ${SP.sound}`); return; }
                if (!own && !pay(info.cost)) return;
                update(q => { if (!q.closet.includes(o)) q.closet.push(o); q.outfit = o; q.joy = Math.min(100, q.joy + 10); }); sfx("achievement"); float("✨"); talk(info.line);
              }}><img src={`/static/pets/cut/${kind}-${o}_happy.webp`} alt="" className="h-[84px] w-[84px] object-contain" /><b className="text-[0.98rem]">{label}</b>
                <small className="text-[0.82rem] font-bold text-sub">{on ? "입는 중 · 벗기" : own ? "입히기" : `별 ${info.cost}개`}</small></button>); })}
        </div>
      </div>}

      {tab === "trick" && <div className="space-y-3">
        <p className="px-1 text-[0.92rem] font-semibold text-sub">처음 가르칠 땐 별 1개, 한 번 배우면 언제든 무료예요</p>
        <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
          {SP.tricks.map(([n, cls, ln], i) => { const id = P.sp + i, known = p.learned.includes(id);
            return (
              <button key={n} data-trick={i} className={shopBtn} onClick={() => {
                if (busy.current) return;
                if (!known) { if (!pay(1)) return; update(q => { q.learned = [...q.learned, id]; q.joy = Math.min(100, q.joy + 10); }); }
                if (cls === "talk") { setWord(petState().word || ((store.get("alias", "") as string) ? `${store.get("alias", "")}님 사랑해요` : "사랑해요")); setTeach(true); return; }
                sfx("achievement"); animate(cls); float(FX[i % 3]); talk((known ? "" : `"${n}" 배웠어요! `) + ln);
                if (known) update(q => { q.joy = Math.min(100, q.joy + 5); });
              }}><span className="text-[2rem] leading-none">{known ? "✨" : "🎓"}</span><b className="text-[0.98rem]">{n}</b><small className="text-[0.82rem] font-bold text-sub">{known ? "배웠어요" : "별 1개로 가르치기"}</small></button>); })}
        </div>
      </div>}

      <Card className="space-y-2 p-3 text-center">
        <p className="text-[1.2rem] font-extrabold">{p.name} <span className="text-[0.85rem] font-semibold text-sub">· {P.kind} · {streak}일 연속 만남</span></p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={photo} className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-white text-[0.95rem] font-extrabold ring-1 ring-line"><Camera size={20} weight="fill" className="text-coral" />사진 찍기</button>
          <button onClick={() => nav("/pet/pick")} className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-white text-[0.95rem] font-extrabold ring-1 ring-line"><ArrowsClockwise size={20} weight="bold" />친구 바꾸기</button>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="md" onClick={() => nav("/walk")}><PersonSimpleWalk size={22} weight="bold" />같이 산책 게임</Button>
        <Button variant="secondary" size="md" onClick={() => nav("/practice")}><HandPointing size={22} weight="fill" />연습하러 가기</Button>
      </div>
      <p className="flex items-center justify-center gap-1 text-[0.88rem] font-bold text-sub"><Star size={18} weight="fill" className="text-honey" />모은 별 {stars()}개</p>

      {teach && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={() => setTeach(false)}>
          <motion.div role="dialog" aria-label="말 가르치기" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={e => e.stopPropagation()}
            className="w-full max-w-[560px] space-y-3 rounded-t-[2rem] bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
            <span className="mx-auto block h-1.5 w-12 rounded-full bg-line" />
            <p className="text-[1.2rem] font-extrabold">{p.name}에게 말 가르치기</p>
            <p className="text-[0.92rem] font-semibold text-sub">짧은 말을 적으면 {p.name}가 따라 해요</p>
            <input value={word} onChange={e => setWord(e.target.value)} maxLength={20} autoComplete="off" aria-label="가르칠 말"
              className="min-h-14 w-full rounded-2xl bg-paper px-4 text-[1.1rem] font-extrabold ring-1 ring-line outline-none focus:ring-2 focus:ring-coral" />
            <Button className="w-full" onClick={() => { const w = word.trim().slice(0, 20) || "사랑해요"; update(q => { q.word = w; }); setTeach(false); animate("t-tilt");
              window.setTimeout(() => { talk(`"${w}!" "${w}!"`); sfx("achievement"); }, 400); }}><SpeakerHigh size={24} weight="fill" />따라 해 봐!</Button>
          </motion.div>
        </div>)}
    </div>
  );
}

const Tip = ({ text, title }: { text: string; title?: string }) => (
  <p className="flex items-start gap-2 rounded-2xl bg-honey-soft p-4 text-[0.95rem] font-semibold leading-relaxed text-[#6b4600]"><Lightbulb size={22} weight="fill" className="mt-0.5 shrink-0" /><span>{title && <b className="mr-1 font-extrabold">{title}</b>}{text}</span></p>);
