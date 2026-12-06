import { forwardRef, type ButtonHTMLAttributes, type ComponentProps } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "forest" | "danger";
type Size = "sm" | "md" | "lg" | "circle";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-bloom-400 text-ink border-2 border-ink shadow-sticker hover:bg-bloom-300 press disabled:bg-bloom-200 disabled:text-ink/50 disabled:border-ink/30 disabled:shadow-none",
  secondary:
    "bg-card text-ink border-2 border-ink/80 hover:bg-paper press disabled:opacity-50",
  ghost: "text-ink/70 hover:bg-ink/5 hover:text-ink disabled:opacity-40 border-2 border-transparent",
  forest:
    "bg-forest-700 text-paper border-2 border-ink/80 shadow-sticker hover:bg-forest-600 press disabled:opacity-50",
  danger: "bg-red-700 text-white border-2 border-ink shadow-sticker hover:bg-red-800 press",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px] rounded-full",
  md: "h-11 px-5 text-sm rounded-full",
  lg: "h-12 px-6 text-base rounded-full",
  circle: "h-16 w-16 rounded-full",
};

function classes(variant: Variant, size: Size, className?: string): string {
  return cn(
    "inline-flex items-center justify-center gap-2 font-semibold tracking-wide transition-colors disabled:cursor-not-allowed",
    variants[variant],
    sizes[size],
    className,
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ className, variant = "primary", size = "md", type, ...props }, ref) {
    return (
      <button
        ref={ref}
        type={type ?? "button"}
        className={classes(variant, size, className)}
        {...props}
      />
    );
  },
);

export type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className"> &
  Pick<ButtonProps, "variant" | "size"> & { className?: string };

/**
 * Navigation that *looks* like a button. Use this instead of wrapping a
 * <Button> in a <Link>: nesting an interactive element inside an anchor is
 * invalid HTML and breaks keyboard and screen-reader navigation.
 */
export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonLinkProps): JSX.Element {
  return <Link className={classes(variant, size, className)} {...props} />;
}
