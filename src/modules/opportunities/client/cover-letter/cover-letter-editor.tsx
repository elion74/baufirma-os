"use client";

import { Check, Copy, FilePenLine, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useApiMutation, useApiQuery } from "@/shared/api/hooks";
import type { CoverLetter } from "@/shared/view-models";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { btnPrimary, btnSecondary } from "../ui/controls";

const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });

export const COVER_LETTER_DISCLAIMER =
  "Das Anschreiben ersetzt nicht die formelle Angebotsabgabe über das vorgeschriebene Vergabeportal.";

function GeneratingSkeleton() {
  const widths = ["w-3/5", "w-0", "w-2/5", "w-0", "w-full", "w-11/12", "w-full", "w-4/5", "w-0", "w-full", "w-10/12", "w-3/5"];
  return (
    <div className="border-border bg-card rounded-lg border px-5 py-6 lg:px-8" aria-busy="true" aria-live="polite">
      <p className="text-brand mb-5 flex items-center gap-2 text-[0.8125rem] font-medium">
        <span className="bg-brand inline-block size-1.5 animate-pulse rounded-full" aria-hidden="true" />
        Entwurf wird erstellt …
      </p>
      <div className="space-y-2.5">
        {widths.map((w, i) =>
          w === "w-0" ? (
            <div key={i} className="h-2" />
          ) : (
            <div
              key={i}
              className={cn("bg-muted h-3 animate-pulse rounded", w)}
              style={{ animationDelay: `${i * 70}ms` }}
            />
          ),
        )}
      </div>
    </div>
  );
}

function Editor({ letter }: { letter: CoverLetter }) {
  const [body, setBody] = useState(letter.body);
  const [copied, setCopied] = useState(false);
  const [baseline, setBaseline] = useState(letter.body);
  const ta = useRef<HTMLTextAreaElement>(null);
  const dirty = body !== baseline;

  const save = useApiMutation("coverLetter.save", {
    invalidate: ["coverLetter.get"],
    onSuccess: (cl) => {
      setBaseline(cl.body);
      toast.success("Anschreiben gespeichert");
    },
    onError: () => toast.error("Speichern fehlgeschlagen – bitte erneut versuchen."),
  });

  // Ungespeicherte Änderungen beim Verlassen der Seite schützen.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  // Textfeld wächst mit dem Inhalt.
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [body]);

  const doSave = useCallback(() => {
    if (!dirty || save.isPending) return;
    save.mutate({ id: letter.id, body });
  }, [dirty, save, letter.id, body]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      toast.success("In die Zwischenablage kopiert");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Kopieren nicht möglich – bitte Text manuell markieren.");
    }
  }

  const status = save.isPending
    ? { text: "Speichert …", tone: "text-muted-foreground", dot: "bg-brand animate-pulse" }
    : dirty
      ? { text: "Ungespeicherte Änderungen", tone: "text-foreground", dot: "bg-warning" }
      : {
          text: `Gespeichert ${timeFmt.format(new Date(save.data?.updatedAt ?? letter.updatedAt))}`,
          tone: "text-muted-foreground",
          dot: "bg-success",
        };

  return (
    <div className="border-border bg-card focus-within:border-foreground/25 overflow-hidden rounded-lg border transition-colors">
      <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
          <span>
            Entwurf vom {formatDate(letter.generatedAt)}
            {(letter.isEdited || save.isSuccess) && ", bearbeitet"}
          </span>
          <span className={cn("flex items-center gap-1.5", status.tone)} aria-live="polite">
            <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden="true" />
            {status.text}
          </span>
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={copy} className={cn(btnSecondary, "h-8 px-3 text-[0.8125rem]")}>
            {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            {copied ? "Kopiert" : "Kopieren"}
          </button>
          <button
            type="button"
            onClick={doSave}
            disabled={!dirty || save.isPending}
            className={cn(
              dirty ? btnPrimary : btnSecondary,
              "h-8 px-3 text-[0.8125rem] disabled:cursor-default",
              !dirty && "text-muted-foreground disabled:opacity-100",
            )}
          >
            {save.isPending ? "Speichert …" : dirty ? "Speichern" : "Gespeichert"}
          </button>
        </div>
      </div>
      <label htmlFor={`cl-${letter.id}`} className="sr-only">
        Anschreiben bearbeiten
      </label>
      <textarea
        id={`cl-${letter.id}`}
        ref={ta}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            doSave();
          }
        }}
        maxLength={20000}
        spellCheck
        lang="de"
        className="text-foreground block min-h-[22rem] w-full resize-none bg-transparent px-5 py-5 text-[0.9375rem] leading-[1.7] outline-none lg:px-8 lg:py-7"
      />
      <p className="border-border text-muted-foreground border-t px-4 py-2 text-right text-xs tabular-nums">
        {body.length.toLocaleString("de-DE")} Zeichen · Strg+S speichert
      </p>
    </div>
  );
}

/** Anschreiben-Entwurf: abrufen, erzeugen, bearbeiten, speichern, kopieren. */
export function CoverLetterSection({ matchId }: { matchId: string }) {
  const q = useApiQuery("coverLetter.get", { matchId });
  const gen = useApiMutation("coverLetter.generate", {
    invalidate: ["coverLetter.get"],
    onSuccess: () => toast.success("Anschreiben-Entwurf erstellt"),
    onError: () => toast.error("Entwurf konnte nicht erstellt werden."),
  });

  let content: React.ReactNode;
  if (gen.isPending) content = <GeneratingSkeleton />;
  else if (q.isPending) content = <div className="bg-muted h-48 animate-pulse rounded-lg" />;
  else if (q.isError)
    content = (
      <div className="border-border bg-card rounded-lg border px-5 py-5 text-sm">
        <p>Anschreiben konnte nicht geladen werden.</p>
        <button type="button" onClick={() => q.refetch()} className={cn(btnSecondary, "mt-3")}>
          <RotateCcw className="size-3.5" aria-hidden="true" /> Erneut versuchen
        </button>
      </div>
    );
  else if (q.data) content = <Editor key={q.data.id} letter={q.data} />;
  else
    content = (
      <div className="bg-muted flex flex-col items-start gap-4 rounded-lg px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-foreground text-[0.9375rem] font-medium">Noch kein Anschreiben vorhanden</p>
          <p className="text-muted-foreground mt-0.5 text-[0.8125rem]">
            Foresight entwirft eine Interessenbekundung aus Ihrem Profil und der Bekanntmachung.
          </p>
        </div>
        <button type="button" onClick={() => gen.mutate({ matchId })} className={cn(btnPrimary, "shrink-0")}>
          <FilePenLine className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Anschreiben-Entwurf erstellen
        </button>
      </div>
    );

  return (
    <div>
      {content}
      <p className="text-muted-foreground mt-3 text-[0.8125rem] leading-relaxed">{COVER_LETTER_DISCLAIMER}</p>
    </div>
  );
}
