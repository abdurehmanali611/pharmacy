"use client";

import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { CalendarDays, ChevronDown, Clock3, LogOut } from "lucide-react";

import { NotificationBell, RefreshButton, type AppNotification } from "@/components/chrome/HeaderActions";
import { BillingAlerts } from "@/components/billing/BillingAlerts";
import { TenantFeedbackCenter } from "@/components/feedback/TenantFeedbackCenter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PRODUCT } from "@/constants/branding";
import { cn } from "@/lib/utils";

const NAV_HUES = ["orange", "violet", "cyan", "emerald", "rose", "sky", "fuchsia", "lime"] as const;

export type HeaderStat = {
  label: string;
  value: string;
  icon: LucideIcon;
  tint: "violet" | "cyan" | "emerald" | "pink" | "amber" | "sky";
};

export type AppNavItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Optional submenu; the parent then only expands and the children navigate. */
  children?: { key: string; label: string }[];
};

type AppShellProps = {
  pharmacy: string;
  logo: string;
  roleLabel: string;
  navItems: AppNavItem[];
  selected: string;
  onSelect: (key: string) => void;
  onLogout: () => void;
  pageTitle: string;
  /** The signed-in person: shown as a profile chip in the header. */
  userName?: string;
  userSubtitle?: string;
  /** Show the signed-in person's card on the right of the header. */
  showProfile?: boolean;
  /** Alerts for the bell in the header. */
  notifications?: AppNotification[];
  /** Live numbers shown in the middle of the header, e.g. today's sales. */
  headerStats?: HeaderStat[];
  /** Reloads the page's data when the refresh button is pressed. */
  onRefresh?: () => Promise<unknown> | void;
  /** Extra top-bar buttons for this role, shown before refresh. */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
};

export function AppShell({
  pharmacy,
  logo,
  roleLabel,
  navItems,
  selected,
  onSelect,
  onLogout,
  pageTitle,
  userName,
  showProfile = false,
  notifications = [],
  headerStats = [],
  onRefresh,
  headerActions,
  children,
}: AppShellProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState<Date | null>(null);

  // The clock is client-only so the server and browser never disagree on the first render.
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const pageItem =
    navItems.find((item) => item.key === selected) ??
    navItems.find((item) => item.children?.some((child) => child.key === selected));
  const pageIndex = Math.max(0, navItems.findIndex((item) => item === pageItem));
  const PageIcon = pageItem?.icon;
  const pageTint = NAV_HUES[pageIndex % NAV_HUES.length];

  const displayName = (userName || "").trim();
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";
  const hour = now?.getHours() ?? 12;
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <TooltipProvider delayDuration={0}>
      <SidebarProvider defaultOpen className="app-shell">
        <Sidebar
          collapsible="icon"
          variant="floating"
          className="**:data-[sidebar=sidebar]:border-white/20 **:data-[sidebar=sidebar]:bg-[var(--base-main)] **:data-[sidebar=sidebar]:text-white **:data-[sidebar=sidebar]:shadow-[0_26px_54px_-30px_rgba(15,70,110,0.7)]"
        >
          <SidebarHeader className="p-3">
            <div className="flex items-center gap-3 rounded-[1.1rem] border border-white/25 bg-white/14 p-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-2">
              <Avatar className="h-11 w-11 shrink-0 ring-2 ring-white/70">
                <AvatarImage src={logo || "/assets/pharmacy.jpg"} alt={pharmacy || "Pharmacy"} />
                <AvatarFallback className="bg-white text-teal-700">
                  {pharmacy ? pharmacy[0]?.toUpperCase() : "M"}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="truncate font-display text-sm font-bold tracking-tight text-white">
                  {pharmacy || PRODUCT.name}
                </p>
                <Badge
                  variant="outline"
                  className="mt-1.5 border-white/50 bg-white/25 px-2 py-0 text-[0.58rem] font-bold uppercase tracking-[0.12em] text-white"
                >
                  {roleLabel}
                </Badge>
              </div>
            </div>
          </SidebarHeader>

          <SidebarSeparator className="bg-white/20" />

          <SidebarContent className="px-2">
            <SidebarGroup>
              <SidebarGroupLabel className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-white/75">
                Modules
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item, navIndex) => {
                    const childKeys = item.children?.map((child) => child.key) ?? [];
                    const groupActive = childKeys.includes(selected);
                    const groupOpen = openGroups[item.key] ?? groupActive;
                    const active = item.children ? groupActive : selected === item.key;
                    return (
                      <SidebarMenuItem key={item.key} className={`tint-${NAV_HUES[navIndex % NAV_HUES.length]}`}>
                        <SidebarMenuButton
                          isActive={active}
                          tooltip={item.label}
                          onClick={() => {
                            if (item.children) {
                              setOpenGroups((prev) => ({ ...prev, [item.key]: !groupOpen }));
                              if (!groupActive && !groupOpen) onSelect(item.children[0].key);
                            } else {
                              onSelect(item.key);
                            }
                          }}
                          className={cn(
                            "h-11 rounded-[0.9rem]! border border-transparent transition-all duration-200",
                            active && !item.children
                              ? "!bg-white !text-teal-800 shadow-[0_12px_24px_-14px_rgba(0,0,0,0.5)]"
                              : active
                                ? "border-white/35 !bg-white/18 !text-white"
                                : "text-white/90 hover:bg-white/16 hover:text-white",
                          )}
                        >
                          <item.icon
                            className={cn(
                              "size-4",
                              active && !item.children ? "text-[rgb(var(--tint))]" : "text-white/90",
                            )}
                          />
                          <span className="text-sm font-semibold">{item.label}</span>
                          {item.children ? (
                            <ChevronDown
                              className={cn("ml-auto size-4 transition-transform", groupOpen && "rotate-180")}
                            />
                          ) : null}
                        </SidebarMenuButton>
                        {item.children && groupOpen ? (
                          <SidebarMenuSub className="mt-1.5 gap-1.5 border-white/30 pr-0">
                            {item.children.map((child) => (
                              <SidebarMenuSubItem key={child.key}>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={selected === child.key}
                                  className={cn(
                                    "h-10 w-full cursor-pointer justify-start rounded-xl border border-white/15 !bg-white/10 px-3 !text-white transition-colors hover:!border-white/35 hover:!bg-white/20 hover:!text-white",
                                    selected === child.key &&
                                      "!border-white !bg-white font-bold !text-teal-800 hover:!bg-white hover:!text-teal-800",
                                  )}
                                >
                                  <button type="button" className="w-full text-left" onClick={() => onSelect(child.key)}>
                                    <span className="text-sm">{child.label}</span>
                                  </button>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            ))}
                          </SidebarMenuSub>
                        ) : null}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="space-y-2.5 p-3">
            <Button
              variant="outline"
              className="w-full justify-start gap-2 rounded-xl border-white/30 bg-white/12 font-semibold text-white hover:border-white/60 hover:bg-rose-500 hover:text-white active:bg-red-600/80 transition-colors group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
              onClick={onLogout}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="group-data-[collapsible=icon]:hidden">Sign out</span>
            </Button>
          </SidebarFooter>

          <SidebarRail />
        </Sidebar>

        <SidebarInset className="min-h-svh min-w-0 bg-transparent">
          <header className="app-chrome-header sticky top-0 z-10">
            <div className="flex h-[4.25rem] items-center gap-3 px-4 lg:gap-4 lg:px-6">
              <SidebarTrigger className="size-10 shrink-0 rounded-xl border border-white/15 bg-white/8 text-white/80 hover:bg-white/18 hover:text-white" />

              <div className="flex min-w-0 items-center gap-3.5">
                {PageIcon ? (
                  <span className={cn("tint-icon hidden size-10 shrink-0 items-center justify-center rounded-xl sm:flex", `tint-${pageTint}`)}>
                    <PageIcon className="size-[1.1rem]" />
                  </span>
                ) : null}
                <div className="min-w-0">
                  <h1 className="truncate font-display text-base font-bold tracking-tight text-white sm:text-lg">{pageTitle}</h1>
                  <p className="truncate text-xs font-semibold text-emerald-300">{pharmacy || roleLabel}</p>
                </div>
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-center gap-2.5">
                {showProfile && displayName ? (
                  <div className="flex items-center gap-2.5 rounded-full border border-emerald-300/35 bg-emerald-400/12 py-1 pl-1 pr-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#10b981,#2563eb)] font-display text-xs font-bold text-white">
                      {initials}
                    </span>
                    <div className="hidden min-w-0 items-baseline gap-1.5 sm:flex">
                      <span className="hidden text-xs font-medium text-white/70 lg:inline">{greeting},</span>
                      <span className="whitespace-nowrap font-display text-sm font-bold text-white">{displayName}</span>
                    </div>
                  </div>
                ) : null}
                {headerStats.map((stat) => (
                  <div
                    key={stat.label}
                    className={cn(
                      "hidden items-center gap-2.5 rounded-2xl border border-[rgb(var(--tint)/0.4)] bg-[linear-gradient(135deg,rgb(var(--tint)/0.2),rgb(var(--tint)/0.05))] py-1.5 pl-1.5 pr-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] 2xl:flex",
                      `tint-${stat.tint}`,
                    )}
                  >
                    <span className="tint-icon flex size-8 shrink-0 items-center justify-center rounded-xl">
                      <stat.icon className="size-4" />
                    </span>
                    <div className="leading-tight">
                      <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-white/60">{stat.label}</p>
                      <p className="font-display text-sm font-bold tabular-nums text-white">{stat.value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {now && !showProfile ? (
                <div className="hidden items-center gap-3 rounded-2xl border border-white/12 bg-white/6 px-3.5 py-1.5 xl:flex">
                  <div className="text-right leading-tight">
                    <p className="text-[0.58rem] font-bold uppercase tracking-[0.14em] text-white/55">
                      {now.toLocaleDateString(undefined, { weekday: "long" })}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
                      <CalendarDays className="size-3 text-cyan-300" />
                      {now.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                  </div>
                  <span className="h-8 w-px bg-white/20" />
                  <div className="flex items-center gap-1.5 font-display text-lg font-bold tabular-nums text-white">
                    <Clock3 className="size-4 text-amber-300" />
                    {now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              ) : null}

              <div className="flex items-center gap-2">
                {headerActions}
                <RefreshButton onRefresh={onRefresh} />
                <NotificationBell notifications={notifications} onOpenTarget={onSelect} />
                <BillingAlerts />
                <TenantFeedbackCenter />
              </div>
            </div>
          </header>

          <div className="workspace-stage relative flex-1 p-4 lg:p-6">
            <div className="relative">{children}</div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
