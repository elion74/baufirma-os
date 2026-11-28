import { notFound } from "next/navigation";

/** Entwicklerseiten – in Produktion nur mit NEXT_PUBLIC_ENABLE_LAB=true erreichbar (keine Testdaten für Nutzer). */
export default function LabLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_ENABLE_LAB !== "true") notFound();
  return <>{children}</>;
}
