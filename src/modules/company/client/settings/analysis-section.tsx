"use client";

import { formatDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { StatusDot } from "@/shared/ui/status-dot";
import type { CompanyProfile, ImportRun, MatchingState } from "@/shared/view-models";
import { Row, Spinner } from "./parts";

export type RunState =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; scored: number | null; candidates: number | null }
  | { status: "failed"; error: string };

type Props = {
  profile: CompanyProfile;
  isLive: boolean;
  /** Erneute Analyse (nur dort, wo das Backend sie wirklich ausführt) */
  canReanalyze: boolean;
  onReanalyze: () => void;
  reanalyzing: boolean;
  reanalyzeError: string | null;
  matching: MatchingState | null;
  lastImport: ImportRun | null;
  run: RunState;
  onRunMatching: () => void;
};

function RowHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <h3 className="text-[0.9375rem] font-semibold">{title}</h3>
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

export function AnalysisSection(p: Props) {
  const s = p.profile.profileStatus;
  const busy = s === "pending" || s === "running" || p.reanalyzing;

  return (
    <>
      <Row>
        <RowHead title="Unternehmensprofil">
          {p.canReanalyze && (
            <Button variant="outline" size="sm" onClick={p.onReanalyze} disabled={busy}>
              {p.reanalyzing && <Spinner className="size-3.5" />}
              Erneut analysieren
            </Button>
          )}
        </RowHead>
        <div className="mt-2" aria-live="polite">
          {busy ? (
            <p className="text-foreground flex items-center gap-2 text-[0.8125rem]">
              <Spinner className="text-brand size-3.5" />
              {s === "pending" ? "Analyse wartet auf den Start …" : "Analyse läuft – Spezialisierungen und Regionen werden ermittelt."}
            </p>
          ) : s === "failed" ? (
            <div role="alert">
              <StatusDot tone="danger">Analyse fehlgeschlagen</StatusDot>
              <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">
                {p.profile.profileError ?? "Unbekannter Fehler."} Ihre eigenen Angaben bleiben erhalten.
              </p>
            </div>
          ) : (
            <StatusDot tone="success">Analysiert · Stand {formatDate(p.profile.updatedAt, "short")}</StatusDot>
          )}
          {p.reanalyzeError && (
            <p role="alert" className="text-danger mt-1.5 text-[0.8125rem]">
              Analyse konnte nicht gestartet werden: {p.reanalyzeError}
            </p>
          )}
        </div>
        <p className="text-muted-foreground mt-3 max-w-[62ch] text-[0.8125rem] leading-[1.5]">
          Aus Name, Ort und Leistungen leitet die KI Spezialisierungen und weitere Regionen ab.
          {p.canReanalyze && " Eine neue Analyse ersetzt die erkannten Spezialisierungen."}
        </p>
      </Row>

      <Row>
        <RowHead title="Bewertung der Ausschreibungen">
          <Button variant="outline" size="sm" onClick={p.onRunMatching} disabled={p.run.status === "running" || busy}>
            {p.run.status === "running" && <Spinner className="size-3.5" />}
            Matching neu starten
          </Button>
        </RowHead>
        <div className="mt-2" aria-live="polite">
          <RunLine run={p.run} matching={p.matching} />
          {busy && p.run.status !== "running" && (
            <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">Möglich, sobald die Analyse abgeschlossen ist.</p>
          )}
        </div>
        {p.isLive && (
          <p className="text-muted-foreground mt-3 text-[0.8125rem]">Pro Lauf bewertet die KI bis zu 10 Ausschreibungen.</p>
        )}
      </Row>

      <Row>
        <RowHead title="Datenquellen" />
        <dl className="mt-3 grid gap-3 text-[0.8125rem] sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6">
          <dt className="text-muted-foreground">Ausschreibungen</dt>
          <dd>
            TED – Amtsblatt der EU
            {p.lastImport?.finishedAt && (
              <span className="text-muted-foreground"> · zuletzt abgerufen {formatDate(p.lastImport.finishedAt, "short")}</span>
            )}
          </dd>
          <dt className="text-muted-foreground">Website</dt>
          <dd>
            Wird nicht ausgelesen.{" "}
            <span className="text-muted-foreground">Die Analyse stützt sich nur auf Ihre Angaben oben.</span>
          </dd>
        </dl>
      </Row>
    </>
  );
}

function RunLine({ run, matching }: { run: RunState; matching: MatchingState | null }) {
  if (run.status === "running")
    return (
      <p className="flex items-center gap-2 text-[0.8125rem]">
        <Spinner className="text-brand size-3.5" />
        Matching läuft – Ausschreibungen werden neu bewertet …
      </p>
    );
  if (run.status === "failed")
    return (
      <div role="alert">
        <StatusDot tone="danger">Matching fehlgeschlagen</StatusDot>
        <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">{run.error}</p>
      </div>
    );
  if (run.status === "done")
    return (
      <StatusDot tone="success">
        Abgeschlossen{run.scored !== null && ` · ${run.scored} bewertet`}
        {run.candidates !== null && ` von ${run.candidates} geprüft`}
      </StatusDot>
    );
  if (matching?.status === "done" && matching.updatedAt)
    return (
      <StatusDot tone="neutral">
        Zuletzt bewertet {formatDate(matching.updatedAt, "short")}
        {matching.scored !== null && ` · ${matching.scored} Ausschreibungen`}
      </StatusDot>
    );
  if (matching?.status === "done") return <StatusDot tone="neutral">{matching.scored ?? 0} Ausschreibungen bewertet</StatusDot>;
  return <StatusDot tone="neutral">Noch nicht bewertet</StatusDot>;
}
