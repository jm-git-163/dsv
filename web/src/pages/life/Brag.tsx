import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChatCircleText, DownloadSimple, Copy, ShareNetwork, LockKey, Lightbulb, Warning } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";
import { kakaoReady, kakaoShareImage, KAKAO_WHY, type KakaoResult } from "@/lib/kakao";
import { store, stars } from "@/lib/store";
import { say } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { Ansimi } from "@/components/Ansimi";

// 가족에게 자랑하기(AC-K3·AC-K4) — 기존 앱 brag()와 같은 성적표 그림·같은 보내기 순서.
// 성적표에는 부르실 이름(별명)과 연습 횟수만 넣는다(실명·번호 없음). 자동 전송 없이 받는 사람은 직접 고른다.
const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const alias = () => (store.get("alias", "") as string) || "어르신";
function rr(x: CanvasRenderingContext2D, c: string, X: number, Y: number, W: number, H: number, R: number) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); x.fillStyle = c; x.fill(); }
async function bragCard(): Promise<HTMLCanvasElement> {
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!;
  try { await Promise.all([document.fonts.load('800 74px "Pretendard"'), document.fonts.load('500 38px "Pretendard"')]); } catch { /* 기본 글꼴 */ }
  const F = (w: number, z: number) => `${w} ${z}px "Pretendard", sans-serif`;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#FFE7D6"); g.addColorStop(0.55, "#FFF6EE"); g.addColorStop(1, "#E9E3FF"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = 0.5; ([[150, 160, 210, "#FFC9A8"], [1010, 110, 150, "#D9CCFF"], [980, 1220, 240, "#BFF0E2"]] as const).forEach(([a, b, r, col]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = col; x.fill(); }); x.globalAlpha = 1;
  const m = await new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "/static/icons/mascot_wow.png"; });
  if (m) x.drawImage(m, W / 2 - 130, 70, 260, 260);
  const d = new Date(), date = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
  x.textAlign = "center"; x.fillStyle = "#1B1D3A"; x.font = F(800, 74); x.fillText(`${alias()}님의 연습 성적표`, W / 2, 410);
  x.fillStyle = "#6B6F86"; x.font = F(500, 38); x.fillText(`${date} · 꿈결 안심 마을`, W / 2, 470);
  const n = (k: string) => +store.get("done_" + k, 0), best = +store.get("drill_best", 0), pet = store.get<{ days?: string[]; name?: string } | null>("pet", null), days = (pet && Array.isArray(pet.days) ? pet.days : []).length;
  const tiles: [string, string, string][] = [["⭐", `${stars()}개`, "모은 별"], ["☕", `${n("kiosk")}번`, "키오스크 주문 성공"], ["🚕", `${n("taxi")}번`, "택시 부르기 성공"],
    ["🛡️", `${n("scam")}번`, "사기 전화 막아 냄"], ["📲", best ? `${best}초` : "—", "깜짝 전화 대응 기록"], ["🐾", days ? `${days}일` : "—", `${pet?.name || "반려 친구"}와 함께한 날`]];
  tiles.forEach(([e, v, l], i) => { const X = 70 + (i % 2) * 480, Y = 540 + Math.floor(i / 2) * 200;
    x.save(); x.shadowColor = "rgba(60,40,120,.12)"; x.shadowBlur = 30; x.shadowOffsetY = 10; rr(x, "#FFFFFF", X, Y, 460, 176, 36); x.restore();
    x.textAlign = "left"; x.font = F(400, 64); x.fillText(e, X + 34, Y + 110);
    x.fillStyle = "#1B1D3A"; x.font = F(800, 60); x.fillText(v, X + 140, Y + 92); x.fillStyle = "#6B6F86"; x.font = F(600, 30); x.fillText(l, X + 140, Y + 140); });
  const msg = n("scam") ? "보이스피싱 막는 연습도 했어요. 우리 가족 암호를 정해 둬요!" : "오늘도 디지털 연습 한 걸음! 응원 한마디 보내 주세요.";
  rr(x, "#1B1D3A", 70, 1160, W - 140, 110, 55); x.textAlign = "center"; x.fillStyle = "#FFFFFF"; x.font = F(700, 38); x.fillText(msg, W / 2, 1228);
  x.fillStyle = "#9A9DB2"; x.font = F(500, 26); x.fillText("연습용 앱 기록이에요 · 실제 결제·통화 기록이 아닙니다", W / 2, 1318);
  return c;
}

type Help = { title: string; steps: React.ReactNode[] } | { fail: KakaoResult & { ok: false } };
export default function Brag() {
  const [toastNode, toast] = useToast();
  const [url, setUrl] = useState(""), [file, setFile] = useState<File | null>(null), [kk, setKk] = useState(false), [help, setHelp] = useState<Help | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const c = await bragCard(); if (!live) return; setUrl(c.toDataURL("image/png"));
      const blob = await new Promise<Blob | null>(r => c.toBlob(r, "image/png")); if (blob && live) setFile(new File([blob], "꿈결안심마을_성적표.png", { type: "image/png" }));
      setKk(await kakaoReady()); say("성적표가 만들어졌어요. 카톡이나 문자로 가족에게 보내 보세요.");
    })();
    return () => { live = false; };
  }, []);
  const canShare = !!(file && (navigator as any).canShare && window.isSecureContext && navigator.canShare({ files: [file] }));
  const canCopy = !!(navigator.clipboard && (window as any).ClipboardItem && window.isSecureContext);
  const save = () => { if (!file) return; const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); sfx("success");
    setHelp({ title: "사진으로 저장했어요. 이렇게 보내세요", steps: mobile
      ? ["카카오톡에서 보낼 가족 대화방을 열어요", <>왼쪽 아래 <b>＋</b> → <b>앨범</b>을 눌러요</>, <>방금 저장한 <b>성적표 사진</b>을 골라 <b>전송</b>을 눌러요</>]
      : ["PC 카카오톡에서 가족 대화방을 열어요", <><b>다운로드</b> 폴더의 <b>꿈결안심마을_성적표.png</b>를 대화창으로 끌어다 놓아요</>, <><b>전송</b>을 눌러요</>] }); };
  const copy = async () => { if (!file) return; try { await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]); sfx("success");
      setHelp({ title: "복사했어요. 이렇게 붙여 넣으세요", steps: ["PC 카카오톡(또는 문자·메일)에서 가족 대화방을 열어요", <>글 쓰는 칸을 한 번 누르고 <b>Ctrl + V</b>를 눌러요</>, <>사진이 보이면 <b>전송</b>을 눌러요</>] });
    } catch { save(); } };
  const share = async () => { if (!file) return; try { await navigator.share({ files: [file], title: "연습 성적표", text: `${alias()}이(가) 꿈결 안심 마을에서 연습했어요! 응원해 주세요 😊` }); sfx("success"); toast("보냈어요! 가족의 답장을 기다려 봐요.");
    } catch (e) { if ((e as Error)?.name === "AbortError") return; save(); } };
  const kakao = async () => { if (!file) return; const r = await kakaoShareImage(file, `${alias()}님의 연습 성적표`, "꿈결 안심 마을에서 연습했어요! 응원 한마디 부탁해요 😊");
    if (r.ok) { sfx("success"); setHelp({ title: "카카오톡 창이 열렸어요", steps: ["보낼 가족(또는 가족 단톡방)을 골라요", <><b>보내기</b>를 눌러요</>, "PC에서는 카카오 계정 로그인 창이 먼저 뜰 수 있어요", <>창이 뜨지 않으면 브라우저의 <b>팝업 차단</b>을 풀어 주세요</>] }); }
    else { sfx("error"); setHelp({ fail: r }); toast("카카오톡 바로 보내기가 안 돼요. 아래 다른 방법으로 보내 주세요"); } };

  // 보내기 버튼 순서: 카카오(키가 있으면) → 휴대폰은 공유창·저장, PC는 복사·저장·공유
  const btns: [string, React.ReactNode, () => void, typeof Copy][] = [];
  if (mobile) { if (canShare) btns.push(["share", "카톡·문자로 보내기", share, ShareNetwork]); btns.push(["save", canShare ? "사진으로 저장하기" : "사진으로 저장해서 카톡으로 보내기", save, DownloadSimple]); }
  else { if (canCopy) btns.push(["copy", "복사해서 카톡에 붙여넣기", copy, Copy]); btns.push(["save", "사진 파일로 저장하기", save, DownloadSimple]); if (canShare) btns.push(["share", "다른 앱으로 공유하기", share, ShareNetwork]); }
  return (
    <div className="space-y-4">
      {toastNode}
      <Card className="flex items-center gap-4 p-5"><Ansimi listen className="size-16 shrink-0" />
        <div><p className="text-[1.25rem] font-extrabold">가족에게 자랑해요</p><p className="text-[0.9rem] font-semibold text-sub">성적표를 보내면 가족이 응원해 줄 거예요</p></div></Card>
      <Card className="overflow-hidden p-2">{url ? <img src={url} alt={`${alias()}님의 연습 성적표`} data-testid="brag-img" className="w-full rounded-2xl" />
        : <div className="grid aspect-[4/5] place-items-center"><span className="text-center"><img src="/static/icons/mascot_think.png" alt="" className="mx-auto size-16 animate-bounce" /><b className="mt-2 block text-sub">성적표 만드는 중…</b></span></div>}</Card>
      <div className="grid gap-2" data-testid="brag-acts">
        {kk && <button data-act="kakao" onClick={kakao} disabled={!file} className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-[#FEE500] text-[1.1rem] font-extrabold text-[#191600] shadow-[0_5px_0_#c9b500] disabled:opacity-50"><ChatCircleText size={26} weight="fill" />카카오톡으로 보내기</button>}
        {btns.map(([id, label, fn, I], i) => <Button key={id} data-act={id} disabled={!file} variant={i === 0 && !kk ? "primary" : "secondary"} className="w-full" onClick={fn}><I size={24} weight="fill" />{label}</Button>)}
      </div>
      {help && <motion.div key={"fail" in help ? "fail" : help.title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} data-testid="brag-help"
        ref={el => { el && requestAnimationFrame(() => el.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); }}
        className="scroll-mb-28 rounded-2xl bg-honey-soft p-4 text-[#6b4600]">{/* 보내는 법이 아래 메뉴에 가리지 않게 화면을 맞춘다 */}
        {"fail" in help ? <>
          <b className="flex items-center gap-2 text-[1.02rem]"><Warning size={22} weight="fill" />카카오톡 바로 보내기가 안 된 이유</b>
          <p className="my-1.5 text-[0.98rem] font-semibold">{KAKAO_WHY[help.fail.reason] ?? "알 수 없는 오류예요."}{help.fail.reason === "domain" && <> (<b>{location.origin}</b>)</>}{help.fail.code && ` (코드 ${help.fail.code})`}</p>
          <ol className="list-decimal space-y-1 pl-5 text-[0.92rem] font-semibold">
            <li>developers.kakao.com → 내 애플리케이션 → <b>앱 → 플랫폼 키 → JavaScript 키</b> 선택</li>
            <li><b>JavaScript SDK 도메인</b>에 <b>{location.origin}</b> 추가 (배포하면 그 주소도)</li>
            <li><b>제품 링크 관리 → 웹 도메인</b>에도 같은 주소 추가</li>
            <li>JavaScript 키를 서버 환경 변수 <b>KAKAO_JS_KEY</b>에 넣고 서버 다시 켜기</li></ol>
          <p className="mt-1 text-[0.82rem] font-semibold">그동안은 위의 '복사해서 붙여넣기'나 '사진 저장'으로 보내면 돼요.</p></>
        : <><b className="flex items-center gap-2 text-[1.02rem]"><Lightbulb size={22} weight="fill" />{help.title}</b>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[0.95rem] font-semibold">{help.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></>}
      </motion.div>}
      <p className="flex items-start gap-2 rounded-2xl bg-white p-4 text-[0.92rem] font-semibold leading-relaxed shadow-card ring-1 ring-line/70"><LockKey size={22} weight="fill" className="mt-0.5 shrink-0 text-teal" />
        <span>성적표에는 <b>부르실 이름(별명)과 연습 횟수</b>만 들어가요. 전화번호·실명은 들어가지 않고, 누구에게 보낼지는 직접 고르세요.</span></p>
    </div>
  );
}
