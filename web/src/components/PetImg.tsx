import { useState } from "react";
import { petArt } from "@art";
import { Art } from "@/components/Kiosk";
import { cn } from "@/lib/utils";

// 반려동물 그림: 배경을 지운 3D 컷(webp) → 없으면 3D 그림(jpg) → 그래도 없으면 직접 그린 SVG(기존 앱 petImg 와 같은 순서).
// 옷을 입혔으면(wear) 옷이 보이는 SVG 그림을 쓴다.
export function PetImg({ kind, pose, mood = "happy", wear, size = 220, className }: { kind: string; pose: "sit" | "eat" | "happy" | "sleep"; mood?: string; wear?: Record<string, string>; size?: number; className?: string }) {
  const [step, setStep] = useState(0);
  const dressedNow = wear && Object.values(wear).some(Boolean);
  if (dressedNow || step >= 2) return <Art svg={petArt(kind, mood, size, wear ?? {})} className={className} />;
  const src = step === 0 ? `/static/pets/cut/${kind}_${pose}.webp` : `/static/pets/${kind}_${pose}.jpg`;
  return <img key={src} src={src} alt="" decoding="async" data-pose={pose} onError={() => setStep(s => s + 1)}
    className={cn("block object-contain", step === 0 ? "pet-cut" : "rounded-3xl", className)} style={{ width: size, height: size }} />;
}
