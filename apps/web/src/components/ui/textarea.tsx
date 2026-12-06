import { forwardRef, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "w-full rounded-xl border-2 border-ink/20 bg-white/70 px-3 py-2.5 text-base text-ink placeholder:text-ink/40",
        "focus:border-forest-600",
        className,
      )}
      {...props}
    />
  );
});
