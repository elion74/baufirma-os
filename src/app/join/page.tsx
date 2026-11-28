import type { Metadata, Viewport } from "next";
import { JoinFlow } from "./_components/join-flow";

export const metadata: Metadata = {
  title: "Einstieg",
  description: "Live-Demo beitreten und passende Ausschreibungen finden.",
};

export const viewport: Viewport = { themeColor: "#fafaf9" };

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ event?: string | string[] }> }) {
  const { event } = await searchParams;
  const token = typeof event === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(event) ? event : null;
  return <JoinFlow eventToken={token} />;
}
