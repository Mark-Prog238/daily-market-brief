import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-[10px] font-mono font-medium uppercase tracking-wider",
  {
    variants: {
      variant: {
        default: "bg-secondary text-foreground border border-border",
        secondary: "bg-secondary/70 text-muted-foreground border border-border",
        bull: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
        bear: "bg-red-500/10 text-red-400 border border-red-500/20",
        warn: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
        outline: "bg-transparent text-muted-foreground border border-border",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
