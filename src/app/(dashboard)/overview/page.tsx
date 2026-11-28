import type { Metadata } from "next";
import { OverviewView } from "@/modules/overview/client/overview-view";

export const metadata: Metadata = { title: "Übersicht · Foresight" };

export default function OverviewPage() {
  return <OverviewView />;
}
