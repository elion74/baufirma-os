import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OnboardingFlow } from "./_components/onboarding-flow";

export const metadata: Metadata = { title: "Unternehmen analysieren" };

/** Profilbearbeitung lebt jetzt unter /settings – alte Links `?edit=1` leiten dorthin um. */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if ((await searchParams).edit === "1") redirect("/settings");
  return (
    <Suspense fallback={<div className="bg-background min-h-dvh" />}>
      <OnboardingFlow />
    </Suspense>
  );
}
