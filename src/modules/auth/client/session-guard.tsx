"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCompany, useSession } from "./use-session";

/**
 * Schützt Dashboard-Routen:
 *  - keine Session → /join
 *  - Session ohne bestätigtes Profil → /onboarding
 */
export function SessionGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const session = useSession();
  const company = useCompany();

  const state = session.data?.status;
  const needsJoin = state === "none" || state === "limit_reached";
  const needsOnboarding =
    state === "active" && company.isSuccess && (!company.data || !company.data.confirmed || (company.data.profileStatus !== "done" && company.data.profileStatus !== "failed"));

  useEffect(() => {
    if (needsJoin) router.replace("/join");
    else if (needsOnboarding) router.replace("/onboarding");
  }, [needsJoin, needsOnboarding, router]);

  if (session.isError || company.isError || company.failureCount > 0) {
    return (
      <div className="grid min-h-[60dvh] place-items-center p-6 text-center">
        <div>
          <p className="label-mono text-steel">Verbindung</p>
          <p className="mt-2 text-lg">Der Server ist gerade nicht erreichbar.</p>
          <button className="mt-4 underline underline-offset-4" onClick={() => (session.isError ? session.refetch() : company.refetch())}>
            Erneut versuchen
          </button>
        </div>
      </div>
    );
  }
  if (!session.data || needsJoin || needsOnboarding || company.isPending) {
    return (
      <div className="grid min-h-[60dvh] place-items-center" aria-busy="true" aria-live="polite">
        <span className="label-mono text-steel animate-pulse">Session wird geprüft …</span>
      </div>
    );
  }
  return <>{children}</>;
}
