"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { CommandPalette } from "./command-palette";
import { ProductTour } from "./product-tour";
import { ConfirmHost } from "@/components/ui/confirm";
import { Banners } from "./banners";
import { useSidebarCollapsed } from "./sidebar-state";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <div
        data-sb-rail
        className="hidden h-dvh w-[260px] shrink-0 overflow-hidden border-r border-border lg:block sb-collapsed:w-16 sb-anim:transition-[width] sb-anim:duration-300 sb-anim:ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
      >
        <Sidebar collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </div>
      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] lg:hidden" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 h-dvh w-[288px] max-w-[86vw] border-r border-border shadow-pop animate-fade-in lg:hidden">
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="flex h-dvh min-w-0 flex-1 flex-col">
        <Banners />
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main id="main" className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</main>
      </div>
      <CommandPalette />
      <ProductTour />
      <ConfirmHost />
    </div>
  );
}

export function PageContainer({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8 ${className}`}>{children}</div>;
}
