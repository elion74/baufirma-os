"use client";

/**
 * Transport-Schicht: Ein einziger Einstiegspunkt für alle Backend-Aufrufe.
 *  - Live:  tRPC v11 (untyped client + httpBatchLink) gegen /api/trpc.
 *           Typsicherheit kommt aus dem gemeinsamen Prozedur-Katalog.
 *  - Mock:  In-Browser-Mock-Backend mit identischem Vertrag.
 *
 * Umschalten: NEXT_PUBLIC_USE_MOCKS=true|false (Build-Zeit),
 *             Runtime-Override per ?mock=1 / ?mock=0 (Cookie `fs_mock`).
 * Pro-Prozedur-Fallback: NEXT_PUBLIC_MOCK_PATHS="presentation.stats,acquisition.*"
 */
import { createTRPCUntypedClient, httpBatchLink, TRPCClientError } from "@trpc/client";
import { procedures, type ProcedurePath, type ProcInput, type ProcOutput } from "@/shared/contracts";

const BUILD_USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";
const MOCK_PATHS = (process.env.NEXT_PUBLIC_MOCK_PATHS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/** Liest ?mock=… einmalig und merkt es sich als Cookie (Notfall-Schalter für die Demo). */
export function initMockOverride() {
  if (typeof window === "undefined") return;
  const p = new URLSearchParams(window.location.search).get("mock");
  if (p === "1" || p === "0") {
    document.cookie = `fs_mock=${p}; path=/; max-age=86400; samesite=lax`;
  }
}

export function shouldMock(path: ProcedurePath): boolean {
  const override = readCookie("fs_mock");
  if (override === "1") return true;
  if (override === "0") return MOCK_PATHS.some((p) => matches(p, path));
  if (BUILD_USE_MOCKS) return true;
  return MOCK_PATHS.some((p) => matches(p, path));
}

function matches(pattern: string, path: string) {
  return pattern.endsWith(".*") ? path.startsWith(pattern.slice(0, -1)) : pattern === path;
}

let live: ReturnType<typeof createTRPCUntypedClient> | null = null;
function liveClient() {
  live ??= createTRPCUntypedClient({
    links: [httpBatchLink({ url: "/api/trpc", fetch: (u, o) => fetch(u, { ...o, credentials: "include" }) })],
  });
  return live;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public cause?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function callProcedure<P extends ProcedurePath>(path: P, input: ProcInput<P>): Promise<ProcOutput<P>> {
  const def = procedures[path];
  if (shouldMock(path)) {
    const { mockCall } = await import("./mock/backend");
    return mockCall(path, input);
  }
  try {
    const raw =
      def.type === "query"
        ? await liveClient().query(path, input as never)
        : await liveClient().mutation(path, input as never);
    // Vertrag im Client prüfen: Drift fällt sofort auf.
    const parsed = def.output.safeParse(raw);
    if (!parsed.success) {
      console.error(`[foresight] Vertragsabweichung bei ${path}`, parsed.error.issues);
      throw new ApiError(`Antwort von ${path} entspricht nicht dem Vertrag`, "CONTRACT_MISMATCH", parsed.error);
    }
    return parsed.data as ProcOutput<P>;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof TRPCClientError) {
      const code = (e.data as { code?: string } | undefined)?.code ?? "UNKNOWN";
      throw new ApiError(e.message, code, e);
    }
    throw new ApiError("Netzwerkfehler", "NETWORK", e);
  }
}
