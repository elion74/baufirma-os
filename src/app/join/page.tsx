import type { Metadata, Viewport } from "next";
import { JoinFlow } from "./_components/join-flow";

export const metadata: Metadata = {
  title: "Teilnehmen",
  description: "Live-Demo beitreten – in 60 Sekunden zu Ihren passenden Ausschreibungen.",
};

export const viewport: Viewport = { themeColor: "#111315" };

export default function JoinPage() {
  return <JoinFlow />;
}
