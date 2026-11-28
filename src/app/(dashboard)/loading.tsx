/** Ladezustand beim Wechsel zwischen Dashboard-Ansichten. */
export default function DashboardLoading() {
  return (
    <div className="grid min-h-[50dvh] place-items-center" aria-busy="true" aria-live="polite">
      <span className="text-muted-foreground animate-pulse text-sm">Ansicht wird geladen …</span>
    </div>
  );
}
