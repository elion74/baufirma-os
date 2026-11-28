import type { Metadata } from "next";
import { Suspense } from "react";
import { OpportunitiesView } from "@/modules/opportunities/client/list/opportunities-view";

export const metadata: Metadata = { title: "Chancen · Foresight" };

export default function OpportunitiesPage() {
  return (
    <Suspense fallback={<div className="label-mono text-steel p-8">Chancen werden geladen …</div>}>
      <OpportunitiesView />
    </Suspense>
  );
}
