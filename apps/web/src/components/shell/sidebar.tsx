"use client";
import { WorkerIcon } from "@/components/ui/worker-icon";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronsUpDown, CircleHelp, PanelLeftClose, PanelLeftOpen, Plus, Settings2, ShieldCheck, Sparkles } from "lucide-react";
import { createContext, useContext, useEffect, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { get, getSession, isLive, post, supportSession, switchWorkspace } from "@/lib/api";
import { ask } from "@/components/ui/confirm";
import { toast } from "sonner";
import { useSuggestions } from "@/lib/suggestions";
import { LogoMark } from "@/components/brand/logo";
import { useApp, useSetting } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { buildNav, mainNav, settingsNav, type NavItem } from "./nav";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { StatusDot } from "@/components/ui/misc";

import type { InboxConversation, InboxState } from "@/lib/store";
import { Loading, Skeleton } from "@/components/ui/skeleton";

function inboxCount(inbox: InboxConversation[], state: InboxState) {
  return inbox.filter((c) => !state[c.id]?.resolved).length;
}

/** True inside the desktop sidebar while it's collapsed to icons (drives tooltips; styling uses the sb-collapsed variant). */
const RailCollapsed = createContext(false);

/** Text that fades out as the rail collapses and back in (slightly after the width) as it opens. */
const fade = "transition-opacity duration-200 delay-100 sb-collapsed:opacity-0 sb-collapsed:delay-0 sb-collapsed:duration-100";
const label = cn("min-w-0 flex-1 truncate whitespace-nowrap", fade);
const shortcut = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘B" : "Ctrl+B";

function RailTip({ text, children }: { text: string; children: React.ReactElement }) {
  const collapsed = useContext(RailCollapsed);
  return collapsed ? (
    <Tooltip content={text} side="right">
      {children}
    </Tooltip>
  ) : (
    children
  );
}

function NavLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const pending = useApp((s) => s.approvals.filter((a) => a.status === "pending").length);
  const handoffs = useApp((s) => inboxCount(s.inbox, s.inboxState));
  const t = useT();
  const active = pathname === item.href || pathname.startsWith(item.href + "/") || (item.href.startsWith("/settings") && pathname.startsWith("/settings"));
  const badge = item.badge === "approvals" ? pending : item.badge === "inbox" ? handoffs : 0;
  const Icon = item.icon;
  const text = t(item.tkey);
  const tone = item.badge === "approvals" ? "bg-saffron text-white" : "bg-primary text-primary-foreground";
  return (
    <RailTip text={badge > 0 ? `${text} · ${badge}` : text}>
      <Link
        href={item.href}
        onClick={onNavigate}
        data-tour={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group relative flex items-center gap-2.5 rounded-lg px-[11px] py-[7px] text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.045] hover:text-foreground",
          active && "bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft hover:text-primary-soft-foreground",
        )}
      >
        <Icon className={cn("size-[17px] shrink-0", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
        <span className={label}>{text}</span>
        {badge > 0 && <span className={cn("shrink-0 rounded-full px-1.5 text-[11px] font-semibold tabular-nums sb-collapsed:hidden", tone)}>{badge}</span>}
        {/* Collapsed: the count becomes a dot on the icon. */}
        {badge > 0 && <span aria-hidden className={cn("absolute left-[24px] top-[4px] hidden size-2 rounded-full ring-2 ring-sidebar sb-collapsed:block", tone)} />}
      </Link>
    </RailTip>
  );
}

export function Sidebar({ onNavigate, collapsed = false, onToggleCollapsed }: { onNavigate?: () => void; collapsed?: boolean; onToggleCollapsed?: () => void }) {
  const workers = useApp((s) => s.workers);
  const workspace = useApp((s) => s.workspaceInfo);
  const [wsName] = useSetting("workspace.name", workspace.name);
  const [wsRegion] = useSetting("workspace.region", workspace.region);
  const t = useT();
  const pinned = workers.filter((w) => w.pinned);
  return (
    <RailCollapsed.Provider value={collapsed}>
    <aside className="flex h-full w-full flex-col bg-sidebar">
      <div className="shrink-0 space-y-3 px-3 pb-2 pt-3">
      <div className="group/head relative flex h-8 items-center px-[6px]">
        <Link href="/home" onClick={onNavigate} className="flex min-w-0 items-center gap-2" aria-label="Medha home" tabIndex={collapsed ? -1 : undefined}>
          {/* Collapsed: hovering the logo crossfades it into the expand button (same 28px spot). */}
          <LogoMark className={cn(collapsed && "transition-opacity duration-150 group-focus-within/head:opacity-0 group-hover/head:opacity-0")} />
          <span className={cn("whitespace-nowrap text-[17px] font-semibold tracking-tight", fade)}>Medha</span>
        </Link>
        {onToggleCollapsed && (
          <Tooltip content={`Collapse sidebar (${shortcut})`} side="right">
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Collapse sidebar"
              aria-expanded
              aria-hidden={collapsed || undefined}
              tabIndex={collapsed ? -1 : undefined}
              className={cn("absolute right-0 top-0.5 flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground sb-collapsed:pointer-events-none", fade)}
            >
              <PanelLeftClose className="size-[17px]" />
            </button>
          </Tooltip>
        )}
        {onToggleCollapsed && collapsed && (
          <Tooltip content={`Expand sidebar (${shortcut})`} side="right">
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Expand sidebar"
              aria-expanded={false}
              className="absolute left-[6px] top-0.5 flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition-[opacity,background-color] duration-150 hover:bg-foreground/[0.06] hover:text-foreground focus-visible:opacity-100 group-hover/head:opacity-100"
            >
              <PanelLeftOpen className="size-[18px]" />
            </button>
          </Tooltip>
        )}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            title={collapsed ? wsName : undefined}
            aria-label={collapsed ? `Workspace: ${wsName}` : undefined}
            className="flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-border bg-card px-2.5 py-2 text-left shadow-sm transition-[padding,background-color,border-color,box-shadow] duration-300 hover:border-primary/30 hover:bg-subtle cursor-pointer sb-collapsed:border-transparent sb-collapsed:bg-transparent sb-collapsed:px-[3px] sb-collapsed:shadow-none sb-collapsed:hover:bg-foreground/[0.045]"
          >
            {wsName ? (
              <>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#3d9bff] to-[#0b3fb8] text-sm font-bold text-white">{wsName.slice(0, 1).toUpperCase()}</span>
                <span className={cn("min-w-0 flex-1 whitespace-nowrap", fade)}>
                  <span className="block truncate text-[13px] font-semibold">{wsName}</span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {[workspace.plan, wsRegion].filter(Boolean).map((v, i) => (
                      <span key={i} className={i === 0 ? "capitalize" : undefined}>{i > 0 && " · "}{v}</span>
                    ))}
                  </span>
                </span>
              </>
            ) : (
              <Loading className="flex min-w-0 flex-1 items-center gap-2.5" label="Loading workspace…">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="mt-1.5 h-2.5 w-20" />
                </span>
              </Loading>
            )}
            <ChevronsUpDown className={cn("size-4 shrink-0 text-muted-foreground", fade)} />
          </button>
        </DropdownMenuTrigger>
        <WorkspaceMenu current={wsName} />
      </DropdownMenu>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-2">
      <nav className="flex flex-col gap-0.5">
        {mainNav.map((i) => (
          <NavLink key={i.href} item={i} onNavigate={onNavigate} />
        ))}
      </nav>

      <div>
        <SectionLabel>{t("nav.build")}</SectionLabel>
        <nav className="flex flex-col gap-0.5">
          {buildNav.map((i) => (
            <NavLink key={i.href} item={i} onNavigate={onNavigate} />
          ))}
        </nav>
      </div>

      <div>
        <div className="relative flex items-center justify-between">
          <SectionLabel className="flex-1">{t("nav.pinned")}</SectionLabel>
          <Link href="/workers/new" onClick={onNavigate} tabIndex={collapsed ? -1 : undefined} className={cn("absolute right-1 top-0 rounded p-0.5 text-muted-foreground hover:bg-card hover:text-foreground sb-collapsed:pointer-events-none", fade)} aria-label="New worker">
            <Plus className="size-3.5" />
          </Link>
        </div>
        <div className="flex flex-col gap-0.5">
          {pinned.map((w) => (
            <RailTip key={w.id} text={w.name}>
              <Link href={`/workers/${w.id}`} onClick={onNavigate} className="flex items-center gap-2.5 rounded-lg px-[11px] py-1.5 text-[13px] text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground">
                <WorkerIcon emoji={w.emoji} color={w.color} size={18} />
                <span className={label}>{w.name}</span>
                <span className={cn("shrink-0", fade)}>
                  <StatusDot tone={w.status === "live" ? "success" : w.status === "canary" ? "warning" : "muted"} />
                </span>
              </Link>
            </RailTip>
          ))}
        </div>
      </div>

      <div className="sb-collapsed:hidden">
        <SuggestionsCard onNavigate={onNavigate} />
      </div>
      </div>

      <div className="shrink-0 border-t border-border px-3 py-2.5">
        <nav className="flex flex-col gap-0.5">
          <NavLink item={settingsNav} onNavigate={onNavigate} />
          <StaffLink onNavigate={onNavigate} />
          <NavLink item={{ href: "/help", tkey: "nav.help", label: "Help", icon: CircleHelp }} onNavigate={onNavigate} />
          {onToggleCollapsed && collapsed && (
            <RailTip text={`Expand sidebar (${shortcut})`}>
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label="Expand sidebar"
                aria-expanded={false}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-[11px] py-[7px] text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground"
              >
                <PanelLeftOpen className="size-[17px] shrink-0" />
              </button>
            </RailTip>
          )}
        </nav>
      </div>
    </aside>
    </RailCollapsed.Provider>
  );
}

/** A small uppercase heading; on the collapsed rail it becomes a short divider. */
function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("relative px-[11px] pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70", className)}>
      <span className={cn("block truncate whitespace-nowrap", fade)}>{children}</span>
      <span aria-hidden className="absolute inset-x-2 top-[7px] h-px bg-border opacity-0 transition-opacity duration-200 sb-collapsed:opacity-100" />
    </p>
  );
}

/** Shown only to Medha platform staff (the API answers 404 for everyone else). */
function StaffLink({ onNavigate }: { onNavigate?: () => void }) {
  const [staff, setStaff] = useState(false);
  useEffect(() => {
    if (supportSession()) return;
    // Ask once per browser session: everyone except platform staff gets a 404 here.
    const cached = sessionStorage.getItem("medha-staff");
    if (cached) return setStaff(cached === "1");
    get("/admin/me").then(
      () => (sessionStorage.setItem("medha-staff", "1"), setStaff(true)),
      () => sessionStorage.setItem("medha-staff", "0"),
    );
  }, []);
  if (!staff) return null;
  return <NavLink item={{ href: "/admin", tkey: "nav.admin", label: "Platform console", icon: ShieldCheck }} onNavigate={onNavigate} />;
}

function SuggestionsCard({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const items = useSuggestions((s) => s.items);
  const load = useSuggestions((s) => s.load);
  const live = isLive();
  useEffect(() => {
    void load();
  }, [load]);
  if ((!items?.length)) return null;
  return (
    <div className="rounded-xl border border-primary/15 bg-gradient-to-br from-primary-soft to-card p-3" data-testid="suggestions-card">
      <div className="flex items-center gap-2 text-[13px] font-medium">
        <Sparkles className="size-4 text-primary" /> {(`${items!.length} automation${items!.length === 1 ? "" : "s"} suggested`)}
      </div>
      <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{("Medha noticed requests your team keeps repeating.")}</p>
      <Link href="/home#suggestions" onClick={onNavigate} className="mt-2 inline-block text-[12px] font-medium text-primary hover:underline">
        {t("suggestions.review")}
      </Link>
    </div>
  );
}

interface MyWorkspace { id: string; name: string; plan: string; role: string }

const initial = (name: string) => (name || "W").slice(0, 1).toUpperCase();

/** The workspace menu: every workspace I belong to, switching, creating a new one, and its settings. */
function WorkspaceMenu({ current }: { current: string }) {
  const [list, setList] = useState<MyWorkspace[] | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const fetchList = () => {
    if (supportSession()) return;
    get<{ workspaces: MyWorkspace[]; currentWorkspaceId: string | null }>("/me").then(
      (m) => {
        setList(m.workspaces);
        setCurrentId(getSession()?.workspaceId ?? m.currentWorkspaceId);
      },
      () => setList([]),
    );
  };
  const go = (id: string) => {
    if (id === currentId) return;
    switchWorkspace(id);
    // A full load so every cached slice (chats, Workers, approvals…) comes from the new workspace.
    window.location.assign("/home");
  };
  const create = async () => {
    const name = await ask({ title: "Create a workspace", description: "A separate space with its own members, Workers, apps and billing. You'll be its owner.", confirmLabel: "Create workspace", input: { label: "Workspace name", placeholder: "e.g. Kesar Exports", minLength: 1 } });
    if (!name?.trim()) return;
    try {
      const r = await post<{ id: string }>("/workspaces", { name: name.trim() });
      toast.success(`Created ${name.trim()}`);
      go(r.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't create the workspace");
    }
  };
  return (
    <DropdownMenuContent align="start" className="w-64">
      <WorkspaceMenuLoader onOpen={fetchList} />
      <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
      {(list ?? []).length === 0 && (
        <DropdownMenuItem disabled>
          <span className="flex size-5 items-center justify-center rounded bg-gradient-to-br from-[#3d9bff] to-[#0b3fb8] text-[10px] font-bold text-white">{initial(current)}</span>
          <span className="truncate">{current}</span>
        </DropdownMenuItem>
      )}
      {(list ?? []).map((w) => (
        <DropdownMenuItem key={w.id} onSelect={() => go(w.id)}>
          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-gradient-to-br from-[#3d9bff] to-[#0b3fb8] text-[10px] font-bold text-white">{initial(w.name)}</span>
          <span className="min-w-0 flex-1 truncate">{w.name}</span>
          {w.id === currentId ? <Check className="size-3.5 text-primary" /> : <span className="text-[11px] capitalize text-muted-foreground">{w.role}</span>}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link href="/settings/workspace">
          <Settings2 /> Workspace settings
        </Link>
      </DropdownMenuItem>
      {!supportSession() && (
        <DropdownMenuItem onSelect={() => void create()}>
          <Plus /> Create workspace
        </DropdownMenuItem>
      )}
    </DropdownMenuContent>
  );
}

/** Loads the list once the menu content mounts (i.e. when it opens). */
function WorkspaceMenuLoader({ onOpen }: { onOpen: () => void }) {
  useEffect(() => {
    onOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
