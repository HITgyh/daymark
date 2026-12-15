import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

export const fieldClass =
  "w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-fg shadow-[var(--shadow-xs)] outline-none transition-[border-color,box-shadow,background-color] duration-150 " +
  "placeholder:text-subtle hover:border-line-strong focus:border-accent/70 focus:ring-[3px] focus:ring-accent/15 " +
  "disabled:cursor-not-allowed disabled:opacity-55";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(fieldClass, "h-9", className)} {...props} />
  ),
);
Input.displayName = "Input";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(fieldClass, "min-h-[76px] resize-none py-2 leading-relaxed", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select ref={ref} className={cn(fieldClass, "h-9 pr-8", className)} {...props}>
    {children}
  </select>
));
Select.displayName = "Select";

export function FieldLabel({
  children,
  htmlFor,
  className,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "mb-1.5 block text-[11.5px] font-medium tracking-[0.01em] text-muted",
        className,
      )}
    >
      {children}
    </label>
  );
}
