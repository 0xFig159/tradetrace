import type { HTMLAttributes } from "react";

export type BadgeTone = "success" | "critical" | "medium" | "neutral" | "high" | "low";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className = "", ...props }: BadgeProps) {
  return <span className={`tt-badge tt-badge--${tone} ${className}`.trim()} {...props} />;
}
