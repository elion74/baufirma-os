"use client";

import { PresentView } from "@/modules/presentation/client/present-view";

/**
 * Beamer-Ansicht „Der Plan wächst“ (1920×1080, night).
 * Liest ausschließlich presentation.stats – legt NIE eine Session an.
 */
export default function PresentPage() {
  return <PresentView />;
}
