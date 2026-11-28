"use client";

import { PitchNotesView } from "./notes-view";

/** /pitch/notes – eigenständige Presenter-Ansicht; folgt Deck bzw. Shell über BroadcastChannel. */
export function NotesWindow() {
  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <PitchNotesView />
    </div>
  );
}
