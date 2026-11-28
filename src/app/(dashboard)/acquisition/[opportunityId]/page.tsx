import type { Metadata } from "next";
import { OpportunityDetail } from "@/modules/acquisition/client/detail/opportunity-detail";

export const metadata: Metadata = { title: "Chance · Akquise · Foresight" };

export default async function Page({ params }: { params: Promise<{ opportunityId: string }> }) {
  const { opportunityId } = await params;
  return <OpportunityDetail id={decodeURIComponent(opportunityId)} />;
}
