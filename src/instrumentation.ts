/**
 * Läuft einmal beim Start des Next-Servers. Nach einem Neustart laufen keine Hintergrund-Jobs mehr:
 * hängengebliebene Pipeline-Status (running/queued) und Importläufe werden als unterbrochen markiert.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  if (!process.env.DATABASE_URL) return;

  try {
    const [{ recoverInterruptedPipelines }, { recoverInterruptedImports }] = await Promise.all([
      import("@/modules/matching/pipeline"),
      import("@/modules/tenders/integrations/ted/import-service"),
    ]);
    const [pipelines, imports] = await Promise.all([recoverInterruptedPipelines(), recoverInterruptedImports()]);
    if (pipelines + imports > 0) {
      console.info(`[start] ${pipelines} unterbrochene Pipeline-Schritte und ${imports} Importläufe zurückgesetzt`);
    }
  } catch {
    // Datenbank beim Start nicht erreichbar: Start nicht blockieren, Healthcheck meldet den Zustand
    console.warn("[start] Unterbrochene Pipeline-Schritte konnten nicht zurückgesetzt werden");
  }
}
