"use client";

import { cn } from "@/lib/utils";

export function ProjectBackdrop({
  className,
  children,
  variant = "default",
}: {
  className?: string;
  children?: React.ReactNode;
  variant?: "default" | "cinematic";
}) {
  return (
    <div className={cn("project-backdrop relative isolate min-h-svh overflow-hidden bg-[var(--base-void)] text-white", className)}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px spectrum-bar" />

      {children}
    </div>
  );
}
