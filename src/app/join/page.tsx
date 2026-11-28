import type { Metadata, Viewport } from "next";
import { JoinFlow } from "./_components/join-flow";

export const metadata: Metadata = {
  title: "Teilnehmen",
  description: "Live-Demo beitreten und passende Ausschreibungen finden.",
};

export const viewport: Viewport = { themeColor: "#fafaf9" };

export default function JoinPage() {
  return <JoinFlow />;
}
