import { AppShell } from "@/components/shell/app-shell";
import { SIDEBAR_PREPAINT } from "@/components/shell/sidebar-state";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Applies the remembered sidebar width before the first paint, so it never jumps. */}
      <script dangerouslySetInnerHTML={{ __html: SIDEBAR_PREPAINT }} />
      <AppShell>{children}</AppShell>
    </>
  );
}
