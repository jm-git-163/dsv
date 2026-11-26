import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// 어르신용 버튼: 최소 높이 56px, 굵은 글씨, 누르면 살짝 눌리는 느낌
const button = cva(
  "inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold transition-[transform,box-shadow,background-color] duration-150 active:scale-[0.97] disabled:opacity-50 select-none",
  {
    variants: {
      variant: {
        primary: "bg-coral text-white shadow-[0_6px_0_#9e341c] active:shadow-[0_2px_0_#9e341c] active:translate-y-1",
        secondary: "bg-white text-ink ring-1 ring-line shadow-card hover:bg-[#fffdfa]",
        teal: "bg-teal text-white shadow-[0_6px_0_#0a524c] active:shadow-[0_2px_0_#0a524c] active:translate-y-1",
        ghost: "text-ink-2 hover:bg-black/5",
        danger: "bg-danger text-white shadow-[0_6px_0_#8e1c1c] active:translate-y-1",
      },
      size: { lg: "min-h-16 px-6 text-[1.15rem]", md: "min-h-14 px-5 text-base", sm: "min-h-12 px-4 text-[0.9rem]" },
    },
    defaultVariants: { variant: "primary", size: "lg" },
  },
);
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> { asChild?: boolean }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...p }, ref) => {
  const C = asChild ? Slot : "button";
  return <C ref={ref} className={cn(button({ variant, size }), className)} {...p} />;
});
Button.displayName = "Button";
