// static/art.js(기존 앱의 직접 그린 벡터 그림)의 타입. 함수들은 SVG 문자열을 돌려준다.
declare module "@art" {
  export const FOOD: Record<string, () => string>;
  export function cardInsert(): string;
  export function caller(kind?: "family" | "agency"): string;
  export function cityMap(pin?: string): string;
  export function taxiCar(color?: string, size?: number): string;
  export type PetDef = { name: string; kind: string; sp: "dog" | "cat" | "bunny" | "ham" | "bird" | "fish" | "turtle" };
  export const PETS: Record<string, PetDef>;
  export const SPECIES_NAME: Record<string, string>;
  export const OUTFITS: Record<string, { name: string; slot: "head" | "face" | "body" | "tank"; cost: number; sp: string[] }>;
  export function petArt(key?: string, mood?: string, size?: number, wear?: Record<string, string>): string;
}
// static/walkgame.js(꿈결 산책 게임) — 기존 앱과 같은 게임을 그대로 띄운다
declare module "@walk" {
  export function mountWalk(app: HTMLElement, D: Record<string, unknown>): unknown;
}
