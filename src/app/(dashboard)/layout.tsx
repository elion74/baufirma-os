import { cookies } from "next/headers";
import { SessionGuard } from "@/modules/auth/client/session-guard";
import { AppShell } from "./_shell/app-shell";
import { SIDEBAR_COOKIE, parseSidebarState } from "./_shell/sidebar-state";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Zustand der Seitenleiste kommt aus dem Cookie, damit Server-Render und Hydration übereinstimmen.
  const initialSidebar = parseSidebarState((await cookies()).get(SIDEBAR_COOKIE)?.value);
  return (
    <AppShell initialSidebar={initialSidebar}>
      <SessionGuard>{children}</SessionGuard>
    </AppShell>
  );
}
