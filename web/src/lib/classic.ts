// 아직 React로 옮기지 않은 연습 화면은 기존 앱의 바로가기 주소(/?go=…)로 연다. 옮길 때마다 data/menu.ts 의 to 를 바꾼다.
export const classic = (go: string) => `/?go=${encodeURIComponent(go)}`;
