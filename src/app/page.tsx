import type { Metadata } from "next";
import { Home } from "@/modules/landing/client/home/home";

export const metadata: Metadata = {
  title: { absolute: "Foresight – Entdecken Sie Ihre nächste Baustelle" },
  description: "Foresight findet öffentliche Ausschreibungen, die zu Ihrem Unternehmen passen.",
};

/** Landing – legt KEINE Session an und ruft keine session.*-Prozeduren auf. */
export default function Page() {
  return <Home />;
}
