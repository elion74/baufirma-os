"use client";

import Link from "next/link";
import type { PublicStats } from "@/shared/view-models/presentation";
import {
  ConnectionStatus,
  CountUp,
  SourceLabel,
} from "./present-parts";
import { ForesightLogo } from "@/shared/ui/logo";
import {
  companyLabel,
  recentArrivals,
  relativeTime,
  type Connection,
  type Source,
} from "./use-present-data";

/** Mobile (< 900 px): nur lesen – Status, Kennzahlen, „Neu dabei“, Weg zum Mitmachen. Kein QR. */
export function PresentMobile({
  data,
  connection,
  source,
  now,
  fromLimit,
}: {
  data: PublicStats | undefined;
  connection: Connection;
  source: Source;
  now: number | null;
  fromLimit: boolean;
}) {
  const interrupted =
    (connection === "reconnecting" || connection === "interrupted") && !!data;

  return (
    <div className="dark bg-anthracite text-foreground min-h-dvh px-6 pt-5 pb-10">
      <header className="flex items-center justify-between">
        <ForesightLogo size="sidebar" tone="onDark" wordmarkClassName="text-xl" />
        <ConnectionStatus
          connection={connection}
          className="text-muted-foreground text-[15px]"
        />
      </header>

      {source !== "live" && (
        <SourceLabel source={source} className="mt-5 w-fit text-[13px]" />
      )}

      <h1 className="mt-8 text-[28px] leading-tight font-semibold tracking-[-0.02em]">
        Live-Präsentation
      </h1>

      {fromLimit && (
        <p className="bg-muted mt-5 rounded-lg px-4 py-3 text-[15px] leading-[1.55]">
          Alle Plätze sind belegt – Plätze werden frei, sobald Sessions
          ablaufen.
        </p>
      )}

      {interrupted && (
        <p className="text-muted-foreground mt-5 text-[15px]">
          Verbindung unterbrochen · letzte Daten werden angezeigt
        </p>
      )}

      {!data ? (
        <p className="text-muted-foreground mt-6 text-[15px] leading-[1.55]">
          {connection === "unavailable"
            ? "Live-Daten sind noch nicht verfügbar. Mitmachen geht trotzdem."
            : connection === "connecting"
              ? "Verbindung wird aufgebaut …"
              : "Live-Daten gerade nicht erreichbar. Ein neuer Versuch startet automatisch."}
        </p>
      ) : (
        <>
          <dl className="mt-8 grid grid-cols-3 gap-4">
            {[
              { label: "Teilnehmer", value: data.activeSessions },
              { label: "Analysierte Unternehmen", value: data.companies },
              { label: "Gefundene Treffer", value: data.scoredMatches },
            ].map((k) => (
              <div key={k.label}>
                <dd className="text-[36px] leading-none font-semibold tracking-[-0.02em]">
                  <CountUp value={k.value} />
                </dd>
                <dt className="text-muted-foreground mt-2 text-[13px] leading-snug">
                  {k.label}
                </dt>
              </div>
            ))}
          </dl>

          <section className="mt-10">
            <h2 className="text-muted-foreground text-[13px]">Neu dabei</h2>
            {data.companyNodes.length === 0 ? (
              <p className="mt-3 text-[15px]">Noch keine Teilnehmer.</p>
            ) : (
              <ul className="divide-border mt-2 divide-y">
                {recentArrivals(data, 3).map((c) => {
                  const analysing = !data.edges.some(
                    (e) => e.companyAnonId === c.anonId,
                  );
                  return (
                    <li
                      key={c.anonId}
                      className="flex items-baseline justify-between gap-4 py-3"
                    >
                      <span className="text-[16px] font-medium">
                        {companyLabel(c)}
                      </span>
                      <span className="text-muted-foreground shrink-0 text-[13px]">
                        {analysing
                          ? "Analyse läuft …"
                          : now
                            ? relativeTime(c.createdAt, now)
                            : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <Link
        href="/join"
        className="bg-primary text-primary-foreground mt-10 flex h-12 items-center justify-center rounded-md text-[15px] font-medium transition-colors hover:opacity-90"
      >
        Selbst mitmachen
      </Link>
    </div>
  );
}
