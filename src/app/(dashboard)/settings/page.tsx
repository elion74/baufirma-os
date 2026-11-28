import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Einstellungen" };

/** Vorläufig: leitet auf die Profilbearbeitung um, bis die eigentliche Einstellungsseite steht. */
export default function SettingsPage() {
  redirect("/onboarding?edit=1");
}
