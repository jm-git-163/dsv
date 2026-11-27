// AI 비서(/api/helper/*) 연결 — 기존 앱과 같은 대화 번호(hsid)·기기(device)·내 앱(myapps)·가족(family) 기록을 쓴다.
import { store } from "./store";
import { post } from "./progress";
import { myDevice } from "./device";

export const hsid = () => { let v = store.get("hsid", ""); if (!v) { v = "h" + Math.random().toString(36).slice(2, 10); store.set("hsid", v); } return v; };
export const myFacts = () => ({ sid: hsid(), device: myDevice(), apps: store.get<string[]>("myapps", []), family: store.get("family", "") });
export const syncFacts = () => post("/api/helper/facts", myFacts()).catch(() => {});

// 질문은 주소(?q=)에 싣지 않고 본문(POST)으로 보낸다 → 서버 접속 기록에 질문이 남지 않는다(AC-PV). 답은 이어 받기(SSE 형식).
export async function askStream(body: { q: string; mode: "auto" | "companion" }, onEvent: (ev: HelperEvent) => void) {
  const r = await fetch("/api/helper/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sid: hsid(), ...body }) });
  if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
  const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    for (let i; (i = buf.indexOf("\n\n")) >= 0;) {
      const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
      for (const line of chunk.split("\n")) if (line.startsWith("data: ")) onEvent(JSON.parse(line.slice(6)));
    }
  }
}

export type GuideCard = { found: boolean; message?: string; title?: string; claim?: string; steps?: string[]; source?: string; date?: string; url?: string };
export type UiPart = { type: string; label?: string; course?: string; id?: string; stale?: boolean; phones?: [string, string][] };
export type HelperResult =
  | { agent: "guide" | "life"; ok: true; card: GuideCard; ui?: UiPart[] }
  | { agent: "scam"; ok: true; level: "high" | "medium" | "low"; flags: { label: string }[]; advice: string; card: GuideCard }
  | { agent: "companion"; ok: true; text: string; nudge?: string }
  | { agent: "handoff"; ok: true; contacts: { name: string; tel: string }[]; draft: string }
  | { agent: string; ok: false; error: { message: string } };
// 이벤트 계약: sdd/01_planning/05_api/events.schema.json — 모든 이벤트에 run_id·seq·ts
type Meta = { run_id?: string; seq?: number; ts?: number };
export type HelperEvent = Meta & (
  | { type: "step"; agent: string; text: string }
  | { type: "route"; intents: string[] }
  | ({ type: "result" } & HelperResult)
  | { type: "error"; isError: true; errorCategory: string; isRetryable: boolean; message: string }
  | { type: "final"; kind: "answer" | "crisis" | "clarify" | "refuse" | "error"; text: string; crisis?: "suicide" | "abuse" | "medical"; options?: string[]; coverage?: string | null });
