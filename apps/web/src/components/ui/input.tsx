import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          "h-11 w-full rounded-xl border-2 border-ink/20 bg-white/70 px-3 text-base text-ink placeholder:text-ink/40",
          "focus:border-forest-600 disabled:bg-ink/5",
          className,
        )}
        {...props}
      />
    );
  },
);
