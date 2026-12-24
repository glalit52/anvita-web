"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Bell, Brain, Building2, CircleUser, CreditCard, KeyRound, MessagesSquare, ScrollText, Shield, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/settings/profile", label: "Profile", icon: CircleUser },
  { href: "/settings/workspace", label: "Workspace", icon: Building2 },
  { href: "/settings/members", label: "Members & roles", icon: Users },
  { href: "/settings/security", label: "Security & SSO", icon: Shield },
  { href: "/settings/policies", label: "Policies & approvals", icon: ShieldCheck },
  { href: "/settings/channels", label: "Channels", icon: MessagesSquare },
  { href: "/settings/models", label: "Models & data", icon: Brain },
  { href: "/settings/audit", label: "Audit log", icon: ScrollText },
  { href: "/settings/billing", label: "Billing & usage", icon: CreditCard },
  { href: "/settings/developers", label: "API & MCP", icon: KeyRound },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // On phones the menu is a horizontal strip: keep the current section in view.
  useEffect(() => {
    nav.current?.querySelector<HTMLElement>("[aria-current=page]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pb-6 md:flex-row md:px-8 md:py-8">
      {/*
        The page scrolls inside <main>; the menu stays put beside it. Desktop: a sticky column with its
        own scroll if the window is short. Phones: the heading scrolls away and the tab strip sticks to the top.
      */}
      <aside className="max-md:contents md:sticky md:top-8 md:flex md:max-h-[calc(100dvh-8rem)] md:w-56 md:shrink-0 md:flex-col md:self-start">
        <h1 className="pt-6 text-[20px] font-semibold tracking-tight md:mb-3 md:pt-0">Settings</h1>
        <nav
          ref={nav}
          aria-label="Settings"
          className="sticky top-0 z-20 -mx-4 -mt-3 flex gap-1 overflow-x-auto border-b border-border bg-background/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80 scrollbar-thin md:static md:mx-0 md:mt-0 md:min-h-0 md:flex-col md:overflow-y-auto md:overscroll-contain md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none"
        >
          {items.map((i) => {
            const active = isActive(i.href);
            return (
              <Link
                key={i.href}
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-muted font-medium text-foreground",
                )}
              >
                <i.icon className="size-4" /> {i.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
