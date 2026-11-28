import { redirect } from "next/navigation";

/** /team → Control Room (der Proxy leitet ohne Team-Cookie zur Anmeldung weiter) */
export default function TeamIndexPage() {
  redirect("/present/control");
}
