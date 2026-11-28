import type { Metadata, Viewport } from "next";
import { safeNextPath } from "@/modules/team/auth";
import { TeamLoginForm } from "./_components/login-form";

export const metadata: Metadata = {
  title: "Team-Anmeldung",
  description: "Zugang für das Foresight-Team (Beamer, Control Room, Pitch).",
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = { themeColor: "#1b1c1e" };

const ERRORS: Record<string, string> = {
  invalid: "Das Passwort ist nicht korrekt.",
  rate_limited: "Zu viele Anmeldeversuche. Bitte in einigen Minuten erneut versuchen.",
  disabled: "Der Team-Bereich ist nicht konfiguriert und daher gesperrt.",
  bad_request: "Die Anmeldung konnte nicht verarbeitet werden.",
};

export default async function TeamLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? (ERRORS[params.error] ?? null) : null;
  return <TeamLoginForm next={next} initialError={error} />;
}
