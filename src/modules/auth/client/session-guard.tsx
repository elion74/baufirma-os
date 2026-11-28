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
    state === "active" &&
    company.isSuccess &&
    (!company.data ||
      !company.data.confirmed ||
      (company.data.profileStatus !== "done" && company.data.profileStatus !== "failed"));

  useEffect(() => {
    if (needsJoin) router.replace("/join");
    else if (needsOnboarding) router.replace("/onboarding");
  }, [needsJoin, needsOnboarding, router]);

  if (session.isError || company.isError || company.failureCount > 0) {
    return (
      <div className="grid min-h-[60dvh] place-items-center p-6" role="alert">
        <div className="max-w-xs text-center">
          <p className="text-[0.9375rem] font-medium">Keine Verbindung zum Server</p>
          <p className="text-muted-foreground mt-1 text-[0.8125rem]">Bitte versuchen Sie es in einem Moment noch einmal.</p>
          <button
            type="button"
            className="bg-card hover:bg-muted mt-4 inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium transition-colors duration-150"
            onClick={() => (session.isError ? session.refetch() : company.refetch())}
          >
            Erneut versuchen
          </button>
        </div>
      </div>
    );
  }
  if (!session.data || needsJoin || needsOnboarding || company.isPending) {
    return (
      <div className="grid min-h-[60dvh] place-items-center" aria-busy="true" aria-live="polite">
        <span className="sr-only">Wird geladen …</span>
        <span
          aria-hidden
          className="border-border border-t-brand size-5 rounded-full border-2 motion-safe:animate-spin"
        />
      </div>
    );
  }
  return <>{children}</>;
}
