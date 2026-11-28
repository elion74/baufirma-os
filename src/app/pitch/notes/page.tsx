import type { Metadata } from "next";
import { NotesView } from "@/modules/presentation/client/notes/notes-view";

export const metadata: Metadata = { title: "Sprechernotizen" };

/** Sprechernotizen in eigenem Fenster; folgt /present (Server-Zustand + BroadcastChannel) und /pitch. */
export default function PitchNotesPage() {
  return <NotesView />;
}
