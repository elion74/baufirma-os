import type { Metadata } from "next";
import { ControlRoom } from "@/modules/presentation/client/control/control-room";

export const metadata: Metadata = { title: "Control Room" };

/** Privater Control Room (Laptop): steuert /present, zeigt Teilnehmer, Notizen, Timer und Systemstatus. */
export default function ControlPage() {
  return <ControlRoom />;
}
