import type { Metadata } from "next";
import { Landing } from "@/modules/landing/client/story/landing";
import { SiteFooter, SiteHeader } from "@/modules/landing/client/story/marks";

export const metadata: Metadata = {
  title: { absolute: "Foresight – Jede Baustelle beginnt als Linie" },
  description:
    "Foresight liest öffentliche Bauausschreibungen aus TED, bewertet sie für Ihr Unternehmen und führt passende Chancen in Ihre Akquise.",
};

/** Landing – legt KEINE Session an und ruft keine session.*-Prozeduren auf. */
export default function Home() {
  return (
    <div className="dark bg-night text-chalk min-h-svh">
      <SiteHeader />
      <main>
        <Landing />
      </main>
      <SiteFooter />
    </div>
  );
}
