import type { Metadata } from "next";
import { Suspense } from "react";
import { OpportunitiesView } from "@/modules/opportunities/client/list/opportunities-view";

export const metadata: Metadata = { title: "Ausschreibungen · Foresight" };

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<div className="text-muted-foreground p-8 text-sm">Ausschreibungen werden geladen …</div>}>
      <OpportunitiesView />
    </Suspense>
  );
}
