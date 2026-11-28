import { SessionGuard } from "@/modules/auth/client/session-guard";
import { AppShell } from "./_shell/app-shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <SessionGuard>{children}</SessionGuard>
    </AppShell>
  );
}
