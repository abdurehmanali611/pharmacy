import type { ReactNode } from "react";
import Image from "next/image";

import { APEX, PRODUCT } from "@/constants/branding";
import { cn } from "@/lib/utils";

/**
 * Shared auth styling tokens: neon-night glass surfaces with a saturated
 * gradient brand rail. Every export is a class string reused across auth screens.
 */
const SPECTRUM_RAIL =
  "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-1.5 before:opacity-90 before:bg-[linear-gradient(90deg,#fb7185,#fb923c,#fbbf24,#34d399,#22d3ee,#10b981,#38bdf8)]";

export const AUTH_CARD_CLASS = `auth-shimmer relative w-full max-w-[28rem] overflow-hidden rounded-[1.75rem] border-[var(--base-edge)] bg-[var(--base-deep-2)] shadow-[0_34px_70px_-30px_rgba(4,6,30,0.85)] ${SPECTRUM_RAIL}`;

export const AUTH_SIGNUP_CARD = `auth-shimmer relative mx-auto w-full max-w-2xl overflow-hidden rounded-[1.75rem] border-[var(--base-edge)] bg-[var(--base-deep-2)] shadow-[0_34px_70px_-30px_rgba(4,6,30,0.85)] ${SPECTRUM_RAIL} motion-safe:transition-shadow motion-safe:duration-500`;

export const AUTH_PANEL_WARM =
  "[&_label]:font-bold [&_label]:text-emerald-300 rounded-2xl border border-[var(--base-border)] border-l-4 border-l-emerald-400 bg-[var(--base-main)] p-4";

export const AUTH_PANEL_COOL =
  "[&_label]:font-bold [&_label]:text-cyan-300 rounded-2xl border border-[var(--base-border)] border-l-4 border-l-cyan-300 bg-[var(--base-main)] p-4";

export const AUTH_BAND =
  "border-[var(--base-border)] bg-[var(--base-main)]";

export const AUTH_EYEBROW =
  "inline-block rounded-full border border-[var(--base-edge)] bg-[var(--base-deep-2)] px-3.5 py-1 text-[11px] font-extrabold tracking-[0.22em] text-amber-300 uppercase";

export const AUTH_TITLE =
  "font-display font-extrabold tracking-tight bg-[linear-gradient(90deg,#5eead4,#67e8f9_35%,#93c5fd_65%,#d8b4fe)] bg-clip-text text-transparent";

export const AUTH_SUBTITLE = "font-medium leading-relaxed text-pretty text-[#e3edff]";

/** Secondary text on the dark card body. */
export const AUTH_MUTED = "text-[var(--base-chart-text)]";

/** Text on the header and footer bands. */
export const AUTH_BAND_TEXT = "font-medium text-[#e3edff]";

export const AUTH_LABEL_WARM = "text-[13px] font-bold tracking-wide text-emerald-300";

export const AUTH_LABEL_COOL = "text-[13px] font-bold tracking-wide text-cyan-200";

export const AUTH_LINK =
  "font-extrabold text-amber-300 underline underline-offset-4 transition-colors hover:text-white";

export const AUTH_BUTTON =
  "bg-[linear-gradient(120deg,#047857,#0369a1_50%,#4338ca)] text-white shadow-[0_14px_26px_-14px_rgba(0,0,0,0.8)] hover:brightness-110";

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "auth-mark-glow inline-flex items-center justify-center rounded-2xl border border-white/45 bg-white shadow-[0_12px_30px_-12px_rgba(0,0,0,0.6)]",
        compact ? "px-3 py-1.5" : "px-4 py-2",
      )}
    >
      <Image
        src={PRODUCT.logo}
        alt={`${PRODUCT.name} — ${PRODUCT.tagline}`}
        width={1000}
        height={322}
        sizes={compact ? "170px" : "230px"}
        className={cn("w-auto object-contain", compact ? "h-10" : "h-[3.4rem]")}
        priority
      />
    </div>
  );
}

/**
 * Split-screen auth layout: a saturated gradient brand rail on the left (lg+),
 * centred content on a neon-night canvas on the right.
 */
export function AuthShell({
  children,
  className,
  compact = false,
  scrollMode = "auto",
}: {
  children?: ReactNode;
  className?: string;
  compact?: boolean;
  scrollMode?: "auto" | "disabled" | "hidden";
}) {
  return (
    <div
      data-auth-scroll-mode={scrollMode}
      className={cn(
        "dark auth-shell flex flex-col text-foreground lg:grid lg:h-dvh lg:grid-cols-[minmax(300px,40%)_1fr] lg:items-center lg:overflow-hidden",
        scrollMode === "auto" ? "min-h-dvh" : "h-dvh overflow-hidden",
      )}
    >
      <aside className="relative hidden overflow-hidden border-r border-[var(--base-border)] bg-[var(--base-main)] text-white lg:flex lg:h-dvh lg:flex-col lg:justify-between lg:px-12 lg:py-14">
        <div
          aria-hidden
          className="auth-orb-a pointer-events-none absolute -left-16 -top-10 h-96 w-96 rounded-full bg-orange-400/22 blur-3xl"
        />
        <div
          aria-hidden
          className="auth-orb-b pointer-events-none absolute -bottom-16 right-[-20%] h-96 w-96 rounded-full bg-sky-400/22 blur-3xl"
        />
        <div
          aria-hidden
          className="auth-grid-shift pointer-events-none absolute inset-0 opacity-[0.22]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse 80% 70% at 20% 40%, black, transparent)",
            WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 20% 40%, black, transparent)",
          }}
        />

        <div className="auth-fade-right relative flex justify-center">
          <BrandMark />
        </div>

        <div className="relative mt-2 flex max-w-sm flex-col gap-7">
          <p className="auth-rise auth-delay-1 flex w-fit items-center gap-2 rounded-full border border-[var(--base-edge)] bg-[var(--base-deep-2)] px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300 shadow-[0_8px_20px_-12px_rgba(39,54,103,0.6)] backdrop-blur">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-300 opacity-80" />
              <span className="relative inline-flex size-2 rounded-full bg-amber-300" />
            </span>
            Staff portal
          </p>
          <p className="auth-rise auth-delay-1 text-balance font-display text-[2.15rem] font-extrabold leading-[1.1] tracking-tight text-white">
            Quiet, sharp control{" "}
            <span className="bg-[linear-gradient(90deg,#5eead4,#67e8f9_35%,#93c5fd_65%,#d8b4fe)] bg-clip-text text-transparent">
              for every pharmacy role
            </span>
            .
          </p>
          <p className="auth-rise auth-delay-2 text-base font-medium leading-relaxed text-[#e3edff]">
            <span className="font-bold text-emerald-300">Inventory</span>,{" "}
            <span className="font-bold text-amber-300">suppliers</span>,{" "}
            <span className="font-bold text-pink-300">invoices</span>,{" "}
            <span className="font-bold text-cyan-300">cashouts</span> and{" "}
            <span className="font-bold text-violet-300">selling</span> — one focused workspace for the counter.
          </p>
          <div className="auth-rise auth-delay-3 flex flex-wrap gap-2">
            {["Inventory", "Sales", "Suppliers", "Finance"].map((label, i) => (
              <span
                key={label}
                className={cn(
                  "rounded-full border border-[var(--base-edge)] bg-[var(--base-deep-2)] px-3.5 py-1.5 text-xs font-extrabold tracking-wide shadow-[0_10px_18px_-12px_rgba(15,23,80,0.8)]",
                  ["text-emerald-300", "text-pink-300", "text-amber-300", "text-cyan-300"][i],
                )}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <a
          href={APEX.website}
          target="_blank"
          rel="noopener noreferrer"
          className="auth-rise auth-delay-3 relative w-fit text-sm font-extrabold tracking-[0.18em] text-amber-300 uppercase underline-offset-4 hover:underline"
        >
          {APEX.name}
        </a>
      </aside>

      <div
        className={cn(
          "relative flex min-h-0 flex-col items-center justify-center overflow-hidden auth-canvas px-4",
          scrollMode === "auto"
            ? compact
              ? "h-dvh"
              : "min-h-dvh lg:h-dvh"
            : "flex-1 lg:h-dvh",
        )}
      >
        <div
          aria-hidden
          className="auth-orb-c pointer-events-none absolute left-1/2 top-[-10%] h-96 w-96 -translate-x-1/2 rounded-full bg-fuchsia-500/13 blur-3xl"
        />
        <div
          aria-hidden
          className="auth-orb-a pointer-events-none absolute bottom-[-18%] right-[-8%] h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl"
        />
        <div
          aria-hidden
          className="auth-orb-b pointer-events-none absolute bottom-[-10%] left-[-10%] h-80 w-80 rounded-full bg-violet-500/13 blur-3xl"
        />

        <div
          className={cn(
            "relative z-10 flex min-h-0 w-full flex-1 flex-col items-center overscroll-contain",
            "overflow-y-auto",
            scrollMode !== "auto" && "no-scrollbar",
            compact || scrollMode === "disabled" ? "px-1 py-4" : "px-1 py-8 lg:py-10",
            className,
          )}
        >
          <div className="my-auto flex w-full flex-col items-center">
            <div className={cn("relative lg:hidden", compact ? "mb-3" : "mb-8")}>
              <BrandMark compact />
            </div>

            <div className="auth-rise relative z-10 flex w-full flex-col items-center">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
