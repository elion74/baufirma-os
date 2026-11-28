import { Skeleton } from "@/shared/ui/skeleton";

/** Ladezustand im Inhaltsbereich: Seitenkopf + ruhige Zeilen, passend zur Listenansicht. */
export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8 lg:px-10 lg:py-10" aria-busy="true" aria-live="polite">
      <span className="sr-only">Wird geladen …</span>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={i === 2 ? "hidden sm:block" : undefined}>
            <Skeleton className="h-9 w-20" />
            <Skeleton className="mt-2.5 h-3.5 w-28" />
          </div>
        ))}
      </div>
      <div className="mt-10 divide-y divide-border rounded-lg border border-border bg-card">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-4">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="mt-2 h-3.5 w-2/5" />
            </div>
            <Skeleton className="h-6 w-10" />
          </div>
        ))}
      </div>
    </div>
  );
}
