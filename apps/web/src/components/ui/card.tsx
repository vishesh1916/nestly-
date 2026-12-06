import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** The cream index card the whole app is built from. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>): JSX.Element {
  return <div className={cn("paper-card p-5 sm:p-6", className)} {...props} />;
}
