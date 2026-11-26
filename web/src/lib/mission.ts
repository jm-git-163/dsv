// v28: 연습 미션 고르기(할 때마다 바뀜). 바로 전 미션은 다시 안 나온다.
// 자동 점검·발표는 localStorage 'mission' 에 번호를 넣어 고정한다(0번 = 예전부터 있던 미션).
export function pickMission<T>(list: T[], key: string): [T, number] {
  let i = 0;
  try {
    const fixed = localStorage.getItem("mission");
    if (fixed !== null && list[+fixed]) i = +fixed;
    else {
      const last = +(sessionStorage.getItem(key) ?? -1);
      do { i = Math.floor(Math.random() * list.length); } while (list.length > 1 && i === last);
      sessionStorage.setItem(key, String(i));
    }
  } catch { i = 0; }
  return [list[i], i];
}

// 받침 있으면 '을', 없으면 '를'
export const eul = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? "을" : "를"; };
// 받침(ㄹ 제외) 있으면 '으로', 없거나 ㄹ이면 '로'
export const ro = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 && c % 28 !== 8 ? "으로" : "로"; };
// 받침 있으면 '이', 없으면 '가'
export const iga = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? "이" : "가"; };
