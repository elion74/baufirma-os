"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Opportunity } from "@/shared/view-models";
import { formatDate, formatDeadline, formatMoney, RECOMMENDATION_LABEL, deadlineTier } from "@/shared/lib/format";
import { cn } from "@/shared/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Skeleton } from "@/shared/ui/skeleton";
import { SCORE_LABEL, scoreTone } from "@/modules/opportunities/client/ui";
import { endPosition, useMoveOpportunity, useOpportunities, useOpportunity } from "../hooks";
import { BOARD_STATUSES, boardStatusOf, isBoardStatus, statusLabel } from "../status";
import { ScoreMark, tenderDeadline } from "../board/parts";
import { ChecklistSection, ContactsSection, DeadlinesSection, NotesSection } from "./sections";

const btnPrimary =
  "bg-primary text-primary-foreground hover:bg-primary/85 inline-flex h-9 items-center rounded-md px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2";

export function OpportunityDetail({ id }: { id: string }) {
  const q = useOpportunity(id);

  if (q.isPending) return <DetailSkeleton />;
  if (q.isError || !q.data) {
    const notFound = q.error?.code === "NOT_FOUND";
    return (
      <div className="mx-auto max-w-[1120px] px-4 py-6 md:px-8 lg:py-10">
        <BackLink />
        <div className="border-border bg-card mt-6 max-w-lg rounded-lg border p-6" role="alert">
          <p className="text-foreground font-medium">
            {notFound ? "Diese Ausschreibung ist nicht (mehr) in Ihrer Pipeline." : "Die Ausschreibung konnte nicht geladen werden."}
          </p>
          {!notFound && (
            <button type="button" onClick={() => q.refetch()} className={cn(btnPrimary, "mt-4")}>
              Erneut versuchen
            </button>
          )}
        </div>
      </div>
    );
  }

  const o = q.data;
  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-5 pb-16 md:px-8 lg:pt-8">
      <BackLink />
      <Header opp={o} />
      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          <NotesSection opp={o} />
          <DeadlinesSection opp={o} />
        </div>
        <div className="flex flex-col gap-4 lg:gap-6">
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
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-[0.8125rem] transition-colors outline-none focus-visible:underline"
    >
      <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
      Zurück zur Akquise
    </Link>
  );
}

const DOT = {
  urgent: "bg-danger",
  soon: "bg-warning",
  ok: "bg-muted-foreground/50",
  expired: "bg-muted-foreground/40",
  unknown: "ring-1 ring-inset ring-muted-foreground/50",
} as const;

function Header({ opp }: { opp: Opportunity }) {
  const t = opp.match.tender;
  const dl = tenderDeadline(opp);
  const tier = deadlineTier(dl);
  const tone = scoreTone(opp.match.score);
  return (
    <header className="mt-5">
      <p className="text-muted-foreground text-[0.9375rem]">{t.buyer ?? "Auftraggeber nicht angegeben"}</p>
      <h1 className="text-foreground mt-1.5 max-w-[44ch] text-[1.625rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance lg:text-[2rem]">
        {t.title}
      </h1>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusSelect opp={opp} />
        <Link
          href={`/opportunities/${opp.matchId}`}
          className="border-border bg-card text-foreground hover:bg-muted focus-visible:ring-ring/60 inline-flex h-9 items-center gap-1.5 rounded-md border px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2"
        >
          Ausschreibung ansehen
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>

      <dl className="border-border bg-card mt-6 grid grid-cols-2 rounded-lg border md:grid-cols-4">
        <div className="border-border col-span-2 flex items-center gap-3 border-b px-5 py-4 md:col-span-1 md:border-r md:border-b-0">
          <ScoreMark score={opp.match.score} size={44} />
          <div>
            <dt className="text-muted-foreground text-xs font-medium">Match</dt>
            <dd className={cn("text-[0.9375rem] font-medium", tone === "high" ? "text-brand" : "text-foreground")}>
              {SCORE_LABEL[tone]}
            </dd>
            <dd className="text-muted-foreground text-xs">
              {opp.match.recommendation ? RECOMMENDATION_LABEL[opp.match.recommendation] : "Keine Empfehlung"}
            </dd>
          </div>
        </div>
        <Fact label="Angebotsfrist" className="border-r">
          {dl ? (
            <>
              <span className={cn("block font-semibold tabular-nums", tier === "expired" && "line-through")}>
                {formatDate(dl)}
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[0.8125rem]">
                <span className={cn("size-1.5 rounded-full", DOT[tier])} aria-hidden="true" />
                <span className={tier === "urgent" || tier === "soon" ? "text-foreground" : "text-muted-foreground"}>
                  {formatDeadline(dl)}
                </span>
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Nicht angegeben</span>
          )}
        </Fact>
        <Fact label="Leistungsort" className="max-md:border-t md:border-r">
          {t.locationLabel ?? <span className="text-muted-foreground">Nicht angegeben</span>}
        </Fact>
        <Fact label="Auftragswert" className="max-md:border-t max-md:col-span-2">
          {t.estimatedValue ? formatMoney(t.estimatedValue) : <span className="text-muted-foreground">Nicht angegeben</span>}
          {t.externalId && (
            <span className="text-muted-foreground mt-0.5 block font-mono text-xs">TED {t.externalId}</span>
          )}
        </Fact>
      </dl>
    </header>
  );
}

function Fact({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("border-border min-w-0 px-5 py-4", className)}>
      <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
      <dd className="text-foreground mt-1 text-[0.9375rem]">{children}</dd>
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
      <SelectTrigger aria-label="Status" className="bg-card h-9 min-w-52 rounded-md text-sm font-medium">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        {BOARD_STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {statusLabel(s)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-5 pb-12 md:px-8 lg:pt-8" aria-busy="true" aria-label="Ausschreibung wird geladen">
      <Skeleton className="bg-muted h-4 w-36 rounded" />
      <Skeleton className="bg-muted mt-5 h-8 w-3/4 rounded" />
      <Skeleton className="bg-muted mt-6 h-24 rounded-lg" />
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Skeleton className="bg-muted h-64 rounded-lg" />
        <Skeleton className="bg-muted h-64 rounded-lg" />
      </div>
    </div>
  );
}
