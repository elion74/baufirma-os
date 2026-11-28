"use client";

/**
 * Typisierter tRPC-v11-Client gegen den echten Backend-Router (Owner: Elion).
 * Nur ein Typ-Import von AppRouter – kein Servercode landet im Bundle.
 * tRPC v11: Der Transformer (superjson, wie in src/shared/api/trpc.ts) sitzt am Link.
 */
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "@/shared/api/root";

export type BackendClient = ReturnType<typeof createTRPCClient<AppRouter>>;

let client: BackendClient | null = null;

export function backend(): BackendClient {
  client ??= createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
        fetch: (url, opts) => fetch(url, { ...opts, credentials: "include" }),
      }),
    ],
  });
  return client;
}
