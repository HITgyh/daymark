import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "icon" | "icon-sm";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-accent-solid text-white shadow-[0_1px_2px_rgba(16,24,40,0.2),inset_0_1px_0_rgba(255,255,255,0.18)] hover:bg-accent-solid-hover active:scale-[0.98]",
  secondary:
    "bg-surface text-fg border border-line shadow-[var(--shadow-xs)] hover:border-line-strong hover:bg-surface-muted active:scale-[0.98]",
  ghost:
    "text-muted hover:bg-surface-muted hover:text-fg active:scale-[0.98]",
  danger:
    "bg-danger text-white shadow-[var(--shadow-xs)] hover:brightness-105 active:scale-[0.98]",
  subtle:
    "bg-accent-soft text-accent hover:brightness-95 dark:hover:brightness-110 active:scale-[0.98]",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[12.5px] rounded-[10px] gap-1.5",
  md: "h-9 px-3.5 text-[13px] rounded-[10px] gap-2",
  icon: "h-9 w-9 rounded-[10px]",
  "icon-sm": "h-8 w-8 rounded-[9px]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "secondary", size = "md", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex select-none items-center justify-center font-medium outline-none transition-[background-color,border-color,color,box-shadow,transform,filter] duration-150",
        "focus-visible:ring-2 focus-visible:ring-accent/45 focus-visible:ring-offset-1 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";
