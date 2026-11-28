"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Opportunity } from "@/shared/view-models";
import { formatDate, formatMoney, RECOMMENDATION_LABEL } from "@/shared/lib/format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Skeleton } from "@/shared/ui/skeleton";
import { endPosition, useMoveOpportunity, useOpportunities, useOpportunity } from "../hooks";
import { BOARD_STATUS_CODE, BOARD_STATUSES, boardStatusOf, isBoardStatus, statusLabel } from "../status";
import { DeadlinePill, ScoreMark, tenderDeadline } from "../board/parts";
import { ChecklistSection, ContactsSection, DeadlinesSection, NotesSection } from "./sections";

export function OpportunityDetail({ id }: { id: string }) {
  const q = useOpportunity(id);

  if (q.isPending) return <DetailSkeleton />;
  if (q.isError || !q.data) {
    const notFound = q.error?.code === "NOT_FOUND";
    return (
      <div className="px-4 py-8 md:px-6">
        <BackLink />
        <div className="border-rule bg-card mt-4 max-w-lg rounded-[3px] border p-6" role="alert">
          <p className="label-mono text-deadline-urgent">{notFound ? "Nicht gefunden" : "Fehler"}</p>
          <p className="mt-2">{notFound ? "Diese Chance existiert nicht (mehr) in Ihrer Pipeline." : "Die Chance konnte nicht geladen werden."}</p>
          {!notFound && (
            <button
              type="button"
              onClick={() => q.refetch()}
              className="bg-ink text-paper mt-4 h-8 rounded-[2px] px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)] focus-visible:ring-offset-2"
            >
              Erneut versuchen
            </button>
          )}
        </div>
      </div>
    );
  }

  const o = q.data;
  return (
    <div className="px-4 pt-4 pb-12 md:px-6 md:pt-6">
      <BackLink />
      <TitleBlock opp={o} />
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <NotesSection opp={o} />
          <DeadlinesSection opp={o} />
        </div>
        <div className="flex flex-col gap-6">
          <ChecklistSection opp={o} />
          <ContactsSection opp={o} />
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/acquisition"
      className="text-ink-2 hover:text-ink inline-flex items-center gap-1.5 text-sm outline-none focus-visible:underline"
    >
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      Akquise-Pipeline
    </Link>
  );
}

/** Schriftfeld wie auf einem Bauplan: Projekt, Auftraggeber, Kennungen, Status. */
function TitleBlock({ opp }: { opp: Opportunity }) {
  const t = opp.match.tender;
  const dl = tenderDeadline(opp);
  const status = boardStatusOf(opp);
  return (
    <header className="border-ink bg-card mt-3 rounded-[3px] border">
      <div className="grid md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 px-4 py-4 md:px-5">
          <p className="label-mono text-steel">
            Projekt · Phase {BOARD_STATUS_CODE[status]} {statusLabel(status)}
          </p>
          <h1 className="font-display mt-1.5 text-[1.75rem] leading-[1.05] font-semibold text-balance md:text-[2.25rem]">
            {t.title}
          </h1>
          <p className="text-ink-2 mt-2 text-sm">{t.buyer ?? "Auftraggeber unbekannt"}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <StatusSelect opp={opp} />
            <Link
              href={`/opportunities/${opp.matchId}`}
              className="border-rule text-ink hover:bg-concrete inline-flex h-8 items-center gap-1.5 rounded-[2px] border px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--mark-ink)]"
            >
              Ausschreibung ansehen
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="border-ink flex items-center gap-3 border-t px-4 py-3 md:flex-col md:justify-center md:border-t-0 md:border-l md:px-6">
          <ScoreMark score={opp.match.score} size={56} />
          <div className="md:text-center">
            <p className="label-mono text-steel !text-[0.625rem]">Passung</p>
            <p className="text-ink-2 text-xs">
              {opp.match.recommendation ? RECOMMENDATION_LABEL[opp.match.recommendation] : "nicht bewertet"}
            </p>
          </div>
        </div>
      </div>
      <dl className="border-ink grid grid-cols-2 border-t md:grid-cols-4">
        <Field label="TED-Nr." mono>
          {t.externalId ?? "unbekannt"}
        </Field>
        <Field label="Angebotsfrist">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs tabular-nums">{formatDate(dl)}</span>
            <DeadlinePill iso={dl} />
          </span>
        </Field>
        <Field label="Ort" >{t.locationLabel ?? "unbekannt"}</Field>
        <Field label="Geschätzter Wert" mono>
          {formatMoney(t.estimatedValue)}
        </Field>
      </dl>
    </header>
  );
}

function Field({ label, children, mono }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div className="border-rule min-w-0 border-r px-4 py-2.5 last:border-r-0 max-md:[&:nth-child(2)]:border-r-0 max-md:[&:nth-child(n+3)]:border-t md:px-5">
      <dt className="label-mono text-steel !text-[0.625rem]">{label}</dt>
      <dd className={"mt-1 truncate text-sm " + (mono ? "font-mono text-xs tabular-nums" : "")}>{children}</dd>
    </div>
  );
}

function StatusSelect({ opp }: { opp: Opportunity }) {
  const list = useOpportunities();
  const { move } = useMoveOpportunity();
  const current = boardStatusOf(opp);
  return (
    <Select
      value={current}
      onValueChange={(v) => {
        if (!isBoardStatus(v) || v === current) return;
        move({ id: opp.id, status: v, position: endPosition(list.data, v, opp.id) });
      }}
    >
      <SelectTrigger aria-label="Status" className="bg-ink text-paper h-8 min-w-52 rounded-[2px] border-0 [&_svg]:!text-paper/70">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-[3px] shadow-none ring-1 ring-[var(--rule)]" position="popper">
        {BOARD_STATUSES.map((s) => (
          <SelectItem key={s} value={s} className="rounded-[2px]">
            <span className="font-display text-steel w-5 text-base leading-none font-semibold">{BOARD_STATUS_CODE[s]}</span>
            {statusLabel(s)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DetailSkeleton() {
  return (
    <div className="px-4 pt-4 pb-12 md:px-6 md:pt-6" aria-busy="true" aria-label="Chance wird geladen">
      <Skeleton className="bg-concrete h-4 w-36 rounded-[2px]" />
      <Skeleton className="bg-concrete mt-3 h-56 rounded-[3px]" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Skeleton className="bg-concrete h-64 rounded-[3px]" />
        <Skeleton className="bg-concrete h-64 rounded-[3px]" />
      </div>
    </div>
  );
}
