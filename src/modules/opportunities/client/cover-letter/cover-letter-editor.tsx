"use client";

import { Check, Copy, FilePenLine, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useApiMutation, useApiQuery } from "@/shared/api/hooks";
import type { CoverLetter } from "@/shared/contracts";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";

const timeFmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });

export const COVER_LETTER_DISCLAIMER =
  "Das Anschreiben ersetzt nicht die formelle Angebotsabgabe über das vorgeschriebene Vergabeportal.";

function GeneratingSkeleton() {
  const widths = ["w-3/5", "w-0", "w-2/5", "w-0", "w-full", "w-11/12", "w-full", "w-4/5", "w-0", "w-full", "w-10/12", "w-3/5"];
  return (
    <div className="border-rule bg-[#fdfcf9] border px-5 py-6 lg:px-10 lg:py-8" aria-busy="true" aria-live="polite">
      <p className="label-mono text-mark-ink mb-5 flex items-center gap-2">
        <span className="bg-mark-ink inline-block size-1.5 animate-pulse" aria-hidden="true" />
        Entwurf wird erstellt …
      </p>
      <div className="space-y-2.5">
        {widths.map((w, i) =>
          w === "w-0" ? (
            <div key={i} className="h-2" />
          ) : (
            <div
              key={i}
              className={cn("bg-concrete h-3 animate-pulse rounded-[2px]", w)}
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
    ? { text: "speichert …", tone: "text-steel" }
    : dirty
      ? { text: "ungespeicherte Änderungen", tone: "text-deadline-urgent" }
      : { text: `gespeichert ${timeFmt.format(new Date(save.data?.updatedAt ?? letter.updatedAt))}`, tone: "text-deadline-ok" };

  return (
    <div>
      <div className="border-rule bg-paper flex flex-wrap items-center justify-between gap-2 border border-b-0 px-3 py-2">
        <p className="text-steel flex flex-wrap items-center gap-x-2 font-mono text-[0.6875rem]">
          <span className="label-mono text-ink-2">Entwurf</span>
          <span>KI-generiert {formatDate(letter.generatedAt)}</span>
          {(letter.isEdited || save.isSuccess) && <span>· bearbeitet</span>}
          <span className={cn("flex items-center gap-1", status.tone)} aria-live="polite">
            · {status.text}
          </span>
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={copy}
            className="border-rule bg-card hover:border-steel/60 inline-flex h-8 items-center gap-1.5 rounded-[3px] border px-2.5 text-[0.8125rem]"
          >
            {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            {copied ? "Kopiert" : "Kopieren"}
          </button>
          <button
            type="button"
            onClick={doSave}
            disabled={!dirty || save.isPending}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-[3px] px-3 text-[0.8125rem] font-medium transition-colors",
              dirty ? "bg-ink text-paper hover:bg-ink-2" : "border-rule text-steel border bg-transparent",
              "disabled:cursor-default",
            )}
          >
            {save.isPending ? "Speichert …" : dirty ? "Speichern" : "Gespeichert"}
          </button>
        </div>
      </div>
      <div className="border-rule relative border bg-[#fdfcf9]">
        {/* Heftrand */}
        <span className="bg-mark/25 absolute inset-y-0 left-6 hidden w-px lg:left-12 lg:block" aria-hidden="true" />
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
          className="text-ink block min-h-[22rem] w-full resize-none bg-transparent px-5 py-6 text-[0.9375rem] leading-[1.75] outline-none lg:px-20 lg:py-10"
        />
      </div>
      <p className="text-steel mt-1.5 text-right font-mono text-[0.6875rem]">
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
  else if (q.isPending) content = <div className="bg-concrete/60 border-rule h-48 animate-pulse border" />;
  else if (q.isError)
    content = (
      <div className="border-rule border px-4 py-5 text-sm">
        <p>Anschreiben konnte nicht geladen werden.</p>
        <button
          type="button"
          onClick={() => q.refetch()}
          className="mt-2 inline-flex items-center gap-1.5 underline underline-offset-4"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" /> Erneut versuchen
        </button>
      </div>
    );
  else if (q.data) content = <Editor key={q.data.id} letter={q.data} />;
  else
    content = (
      <div className="border-rule bg-plan-grid flex flex-col items-start gap-3 border border-dashed px-5 py-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">Noch kein Anschreiben vorhanden</p>
          <p className="text-ink-2 mt-0.5 text-[0.8125rem]">
            Foresight entwirft eine Interessenbekundung aus Ihrem Profil und der Bekanntmachung.
          </p>
        </div>
        <button
          type="button"
          onClick={() => gen.mutate({ matchId })}
          className="bg-ink text-paper hover:bg-ink-2 inline-flex h-9 shrink-0 items-center gap-2 rounded-[3px] px-4 text-sm font-medium"
        >
          <FilePenLine className="size-4" aria-hidden="true" />
          Anschreiben-Entwurf erstellen
        </button>
      </div>
    );

  return (
    <div>
      {content}
      <p className="text-ink-2 border-rule mt-3 border-l-2 pl-3 text-[0.8125rem] leading-relaxed">
        {COVER_LETTER_DISCLAIMER}
      </p>
    </div>
  );
}
