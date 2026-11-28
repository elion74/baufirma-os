import type { Metadata } from "next";
import { NotesWindow } from "@/modules/pitch/client/notes-window";

export const metadata: Metadata = { title: "Pitch – Notizen" };

/** Sprechernotizen in eigenem Fenster; folgt /pitch über BroadcastChannel. */
export default function PitchNotesPage() {
  return <NotesWindow />;
}
