"use client";

import { useState } from "react";
import { Loader2, Mail, Phone, Plus } from "lucide-react";
import type { Opportunity } from "@/shared/view-models";
import { formatDate } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { Checkbox } from "@/shared/ui/checkbox";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { useAddContact, useAddNote, useGenerateChecklist, useToggleChecklistItem } from "../hooks";
import { DeadlinePill } from "../board/parts";

/* ───────────── Rahmen ───────────── */

function Section({
  code,
  title,
  meta,
  children,
  aside,
}: {
  code: string;
  title: string;
  meta?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = `sec-${code}`;
  return (
    <section aria-labelledby={id} className="border-rule bg-card rounded-[3px] border">
      <header className="border-rule flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2.5">
        <span className="label-mono text-steel">{code}</span>
        <h2 id={id} className="text-[0.9375rem] font-semibold">
          {title}
        </h2>
        {meta && <span className="text-steel font-mono text-xs tabular-nums">{meta}</span>}
        <span className="ml-auto whitespace-nowrap">{aside}</span>
      </header>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

const inputCls = "rounded-[2px] bg-paper h-9 md:h-8";
const primaryBtn =
  "bg-ink text-paper inline-flex h-9 items-center gap-1.5 rounded-[2px] px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)] focus-visible:ring-offset-2 disabled:opacity-50 md:h-8";

const dateTime = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/* ───────────── Notizen ───────────── */

export function NotesSection({ opp }: { opp: Opportunity }) {
  const [body, setBody] = useState("");
  const add = useAddNote();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setBody(""); // optimistisch leeren, bei Fehler wiederherstellen
    add.mutate({ id: opp.id, body: text }, { onError: () => setBody((cur) => cur || text) });
  };
  return (
    <Section code="A" title="Notizen" meta={opp.notes.length || undefined}>
      <form onSubmit={submit} className="flex flex-col gap-2">
        <Label htmlFor="note-body" className="sr-only">
          Neue Notiz
        </Label>
        <Textarea
          id="note-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="z. B. Telefonat mit Vergabestelle, Ortstermin, offene Fragen …"
          rows={3}
          maxLength={4000}
          required
          className="bg-paper min-h-20 rounded-[2px] text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e);
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-steel hidden text-xs md:inline">Strg + Enter speichert</span>
          <button type="submit" className={cn(primaryBtn, "ml-auto")} disabled={!body.trim() || add.isPending}>
            {add.isPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
            Notiz speichern
          </button>
        </div>
      </form>
      {opp.notes.length > 0 ? (
        <ol className="border-rule mt-3 flex flex-col border-t">
          {opp.notes.map((n, i) => (
            <li key={`${n.id}-${i}`} className="border-rule grid grid-cols-[auto_1fr] gap-x-3 border-b border-dashed py-2.5 last:border-b-0">
              <span className="text-steel pt-0.5 font-mono text-[0.6875rem] tabular-nums">
                {String(opp.notes.length - i).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <p className="text-sm whitespace-pre-wrap">{n.body}</p>
                <p className="text-steel mt-1 font-mono text-[0.6875rem] tabular-nums">{dateTime.format(new Date(n.createdAt))}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-steel mt-3 text-sm">Noch keine Notizen.</p>
      )}
    </Section>
  );
}

/* ───────────── Fristen ───────────── */

export function DeadlinesSection({ opp }: { opp: Opportunity }) {
  const tenderDl = opp.match.tender.deadline;
  const list = [...opp.deadlines];
  if (tenderDl && !list.some((d) => d.source === "tender")) {
    list.push({ id: "tender", label: "Angebotsfrist (TED)", dueAt: tenderDl, source: "tender" });
  }
  list.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return (
    <Section code="B" title="Fristen" meta={list.length || undefined} aside={<span className="label-mono text-steel !text-[0.625rem]">Quelle · TED</span>}>
      {list.length === 0 ? (
        <p className="text-steel text-sm">Frist unbekannt – in der Bekanntmachung ist keine Angebotsfrist angegeben.</p>
      ) : (
        <ul className="flex flex-col">
          {list.map((d) => (
            <li key={d.id} className="border-rule flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-dashed py-2 last:border-b-0">
              <span className="min-w-0 flex-1 text-sm">{d.label}</span>
              <span className="font-mono text-xs tabular-nums">{formatDate(d.dueAt)}</span>
              <DeadlinePill iso={d.dueAt} />
            </li>
          ))}
        </ul>
      )}
      <p className="text-steel mt-2 text-xs">Eigene Fristen folgen in einer späteren Version.</p>
    </Section>
  );
}

/* ───────────── Ansprechpartner ───────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactsSection({ opp }: { opp: Opportunity }) {
  const [open, setOpen] = useState(opp.contacts.length === 0);
  const [f, setF] = useState({ name: "", role: "", email: "", phone: "" });
  const [touched, setTouched] = useState(false);
  const add = useAddContact();
  const emailInvalid = f.email.trim() !== "" && !EMAIL_RE.test(f.email.trim());
  const nameMissing = f.name.trim() === "";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (nameMissing || emailInvalid) return;
    const v = (s: string) => (s.trim() ? s.trim() : null);
    add.mutate(
      { opportunityId: opp.id, name: f.name.trim(), role: v(f.role), email: v(f.email), phone: v(f.phone) },
      {
        onSuccess: () => {
          setF({ name: "", role: "", email: "", phone: "" });
          setTouched(false);
          setOpen(false);
        },
      },
    );
  };

  return (
    <Section
      code="D"
      title="Ansprechpartner"
      meta={opp.contacts.length || undefined}
      aside={
        !open && (
          <button type="button" onClick={() => setOpen(true)} className="text-ink-2 hover:text-ink inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline">
            <Plus className="size-3.5" aria-hidden="true" /> Hinzufügen
          </button>
        )
      }
    >
      {opp.contacts.length > 0 && (
        <ul className="flex flex-col">
          {opp.contacts.map((c) => (
            <li key={c.id} className="border-rule border-b border-dashed py-2.5 first:pt-0 last:border-b-0">
              <p className="text-sm font-medium">
                {c.name}
                {c.role && <span className="text-steel font-normal"> · {c.role}</span>}
              </p>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
                {c.email && (
                  <a href={`mailto:${c.email}`} className="text-ink-2 inline-flex items-center gap-1 underline-offset-4 hover:underline">
                    <Mail className="size-3" aria-hidden="true" />
                    {c.email}
                  </a>
                )}
                {c.phone && (
                  <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="text-ink-2 inline-flex items-center gap-1 underline-offset-4 hover:underline">
                    <Phone className="size-3" aria-hidden="true" />
                    {c.phone}
                  </a>
                )}
                {!c.email && !c.phone && <span className="text-steel font-sans">keine Kontaktdaten</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <form onSubmit={submit} noValidate className={cn("grid gap-3 sm:grid-cols-2", opp.contacts.length > 0 && "border-rule mt-3 border-t pt-3")}>
          <FieldRow id="ct-name" label="Name" required error={touched && nameMissing ? "Bitte einen Namen angeben." : undefined}>
            <Input id="ct-name" className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" aria-invalid={touched && nameMissing} />
          </FieldRow>
          <FieldRow id="ct-role" label="Rolle">
            <Input id="ct-role" className={inputCls} value={f.role} placeholder="z. B. Vergabestelle" onChange={(e) => setF({ ...f, role: e.target.value })} autoComplete="off" />
          </FieldRow>
          <FieldRow id="ct-email" label="E-Mail" error={touched && emailInvalid ? "Bitte eine gültige E-Mail-Adresse angeben." : undefined}>
            <Input id="ct-email" type="email" inputMode="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="off" aria-invalid={touched && emailInvalid} />
          </FieldRow>
          <FieldRow id="ct-phone" label="Telefon">
            <Input id="ct-phone" type="tel" inputMode="tel" className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} autoComplete="off" />
          </FieldRow>
          <div className="flex items-center justify-end gap-3 sm:col-span-2">
            {opp.contacts.length > 0 && (
              <button type="button" onClick={() => setOpen(false)} className="text-ink-2 text-sm underline-offset-4 hover:underline">
                Abbrechen
              </button>
            )}
            <button type="submit" className={primaryBtn} disabled={add.isPending}>
              {add.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
              Ansprechpartner speichern
            </button>
          </div>
          <p className="text-steel text-xs sm:col-span-2">Nur eigene Angaben – Kontakte werden nie automatisch erzeugt.</p>
        </form>
      )}
    </Section>
  );
}

function FieldRow({ id, label, required, error, children }: { id: string; label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-ink-2 text-xs font-medium">
        {label}
        {required && <span className="text-steel font-normal"> (Pflicht)</span>}
      </Label>
      {children}
      {error && (
        <p className="text-deadline-urgent text-xs" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* ───────────── KI-Checkliste ───────────── */

export function ChecklistSection({ opp }: { opp: Opportunity }) {
  const gen = useGenerateChecklist();
  const { toggle } = useToggleChecklistItem();
  const items = opp.checklist;
  const done = items?.filter((c) => c.done).length ?? 0;
  const total = items?.length ?? 0;

  return (
    <Section
      code="C"
      title="Checkliste Angebot"
      meta={items ? `${done}/${total}` : undefined}
      aside={<span className="label-mono text-mark-ink !text-[0.625rem]">Analyse · KI-Checkliste</span>}
    >
      {!items ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-ink-2 text-sm">
            Erstellt aus der Bekanntmachung eine Liste der Schritte bis zur Angebotsabgabe. Bitte immer mit den Vergabeunterlagen abgleichen.
          </p>
          <button type="button" className={primaryBtn} onClick={() => gen.mutate({ id: opp.id })} disabled={gen.isPending}>
            {gen.isPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
            {gen.isPending ? "Checkliste wird erstellt …" : "Checkliste erstellen"}
          </button>
          {gen.isPending && (
            <div className="flex w-full flex-col gap-2" aria-hidden="true">
              {[80, 64, 72].map((w) => (
                <span key={w} className="bg-concrete h-3 animate-pulse rounded-[2px]" style={{ width: `${w}%` }} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3" aria-hidden="true">
            <div className="bg-concrete relative h-1.5 flex-1 overflow-hidden rounded-[1px]">
              <span className="bg-ink absolute inset-y-0 left-0 transition-[width] duration-200" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
            </div>
            <span className="font-display text-lg leading-none font-semibold tabular-nums">
              {done}/{total}
            </span>
          </div>
          <p className="sr-only" aria-live="polite">
            {done} von {total} erledigt
          </p>
          <ul className="mt-3 flex flex-col">
            {items.map((c, i) => (
              <li key={c.id} className="border-rule border-b border-dashed last:border-b-0">
                <label className="flex cursor-pointer items-start gap-3 py-2.5">
                  <Checkbox
                    checked={c.done}
                    onCheckedChange={(v) => toggle({ id: opp.id, itemId: c.id, done: v === true })}
                    className="mt-0.5 rounded-[2px]"
                  />
                  <span className="text-steel w-5 shrink-0 font-mono text-[0.6875rem] leading-5 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className={cn("text-sm leading-5", c.done && "text-steel line-through decoration-[var(--steel)]")}>{c.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}
