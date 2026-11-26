// 화면이 꺼지지 않게(스트레칭 따라 하기 동안). 지원 안 하면 조용히 넘어간다. 기다리지 않고 쓰도록 Promise 로 돌려준다.
export async function keepAwake(): Promise<() => void> {
  let lock: any = null;
  const get = async () => { try { lock = await (navigator as any).wakeLock?.request("screen"); } catch { lock = null; } };
  const onVis = () => { if (document.visibilityState === "visible") get(); };
  await get(); document.addEventListener("visibilitychange", onVis);
  return () => { document.removeEventListener("visibilitychange", onVis); try { lock?.release(); } catch { /* */ } };
}
