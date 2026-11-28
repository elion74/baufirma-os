import type { Metadata } from "next";
import { Suspense } from "react";
import { OnboardingFlow } from "./_components/onboarding-flow";

export const metadata: Metadata = { title: "Unternehmen analysieren" };

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="bg-background min-h-dvh" />}>
      <OnboardingFlow />
    </Suspense>
  );
}
