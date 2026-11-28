"use client";

import Image from "next/image";
import { Fragment } from "react";
import type { PublicStats } from "@/shared/view-models/presentation";
import { cn } from "@/shared/lib/utils";
import { GermanyMap } from "./germany-map";
import {
  ConnectionStatus,
  CountUp,
  JOIN_URL_LABEL,
  SourceLabel,
} from "./present-parts";
import { ForesightLogo } from "@/shared/ui/logo";
import { PresentMobile } from "./present-mobile";
import {
  companyLabel,
  matchCount,
  recentArrivals,
  relativeTime,
  strongestTender,
  useHighlight,
  useNow,
  usePresentData,
  useViewport,
  type Connection,
  type Highlight,
} from "./use-present-data";
import "./present.css";

const STAGE_W = 1920;
const STAGE_H = 1080;
const MOBILE_MAX = 900;

/**
 * Beamer-Ansicht (1920×1080, lesbar aus 5 m). Liest ausschließlich presentation.stats,
 * legt nie eine Session an und zeigt keine Namen.
 */
export function PresentView({
  demo,
  fromLimit,
}: {
  demo: boolean;
  fromLimit: boolean;
}) {
  const vp = useViewport();
  const { data, connection, source, updatedAt } = usePresentData(demo);
  const highlight = useHighlight(data);
  const now = useNow(10_000);

  if (!vp) return <div className="dark bg-anthracite min-h-dvh" />;

  if (vp.w < MOBILE_MAX) {
    return (
      <PresentMobile
        data={data}
        connection={connection}
        source={source}
        now={now}
        fromLimit={fromLimit}
      />
    );
  }

  const scale = Math.min(vp.w / STAGE_W, vp.h / STAGE_H);
  return (
    <div className="dark fp-root bg-anthracite text-foreground fixed inset-0 overflow-hidden">
      <div
        className="absolute top-1/2 left-1/2 origin-center"
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
      >
        <Stage
          data={data}
          connection={connection}
          source={source}
          highlight={highlight}
          now={now}
          updatedAt={updatedAt}
        />
      </div>
    </div>
  );
}

type StageProps = {
  data: PublicStats | undefined;
  connection: Connection;
  source: "live" | "mock" | "demo";
  highlight: Highlight | null;
  now: number | null;
  updatedAt: number;
};

function Stage({
  data,
  connection,
  source,
  highlight,
  now,
  updatedAt,
}: StageProps) {
  const interrupted =
    (connection === "reconnecting" || connection === "interrupted") && !!data;
  return (
    <div className="relative flex h-full flex-col p-16">
      <header className="flex h-12 items-center justify-between">
        <ForesightLogo size="beamer" tone="onDark" />
        <div className="flex items-center gap-6 text-[26px]">
          <SourceLabel source={source} className="text-[22px]" />
          <ConnectionStatus
            connection={connection}
            className="text-muted-foreground"
          />
        </div>
      </header>

      {interrupted && (
        <div className="fp-enter bg-muted text-muted-foreground absolute right-16 bottom-16 z-10 rounded-lg px-6 py-2.5 text-[26px]">
          Verbindung unterbrochen · letzter Stand {fmtClock(updatedAt)}
        </div>
      )}

      <main className="mt-14 grid min-h-0 flex-1 grid-cols-[600px_1fr_420px] gap-12">
        {/* links: Erzählung + Kennzahlen */}
        <section className="flex min-h-0 flex-col justify-between">
          <Narrative
            data={data}
            connection={connection}
            highlight={highlight}
            now={now}
          />
          {data && <Kpis data={data} />}
        </section>

        {/* Mitte: Karte */}
        <section className="flex min-h-0 items-center justify-center">
          <GermanyMap
            stats={data}
            highlight={highlight}
            className="h-full max-h-full w-full"
          />
        </section>

        {/* rechts: QR */}
        <aside className="flex flex-col justify-center">
          <JoinPanel emphasize={!data || data.companyNodes.length === 0} />
        </aside>
      </main>
    </div>
  );
}

function fmtClock(ms: number) {
  if (!ms) return "–";
  return new Date(ms).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ── Erzählung: Zustand, Highlight oder „Neu dabei“ ─────────── */

function Narrative({
  data,
  connection,
  highlight,
  now,
}: Omit<StageProps, "source" | "updatedAt">) {
  if (!data) {
    if (connection === "unavailable")
      return (
        <Message
          title="Live-Daten sind noch nicht verfügbar"
          body="Mitmachen geht trotzdem: QR-Code scannen und das eigene Unternehmen analysieren."
        />
      );
    if (connection === "connecting") return <div />;
    return (
      <Message
        title="Live-Daten gerade nicht erreichbar"
        body="Ein neuer Versuch startet automatisch."
      />
    );
  }

  if (highlight) {
    const node = data.companyNodes.find((c) => c.anonId === highlight.anonId);
    if (node)
      return <HighlightBlock data={data} highlight={highlight} node={node} />;
  }

  if (data.companyNodes.length === 0)
    return (
      <Message
        title="Noch keine Teilnehmer"
        body="Scannen Sie den QR-Code. Ihr Unternehmen erscheint dann hier auf der Karte."
      />
    );

  const recent = recentArrivals(data, 3);
  return (
    <div className="fp-enter" key="recent">
      <h2 className="text-muted-foreground text-[30px]">Neu dabei</h2>
      <ul className="mt-6 flex flex-col gap-6">
        {recent.map((c) => {
          const analysing = !data.edges.some(
            (e) => e.companyAnonId === c.anonId,
          );
          return (
            <li key={c.anonId}>
              <div className="text-[38px] leading-tight font-semibold tracking-[-0.01em]">
                {companyLabel(c)}
              </div>
              <div className="text-muted-foreground mt-1 text-[28px]">
                {analysing
                  ? "Analyse läuft …"
                  : now
                    ? relativeTime(c.createdAt, now)
                    : " "}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="fp-enter">
      <h2 className="text-[56px] leading-[1.1] font-semibold tracking-[-0.02em]">
        {title}
      </h2>
      <p className="text-muted-foreground mt-6 text-[32px] leading-[1.4]">
        {body}
      </p>
    </div>
  );
}

function HighlightBlock({
  data,
  highlight,
  node,
}: {
  data: PublicStats;
  highlight: Highlight;
  node: PublicStats["companyNodes"][number];
}) {
  if (highlight.phase === "tender") {
    const t = strongestTender(data, highlight.anonId);
    if (t)
      return (
        <div className="fp-enter" key={`t-${highlight.seq}`}>
          <Eyebrow>Stärkster Treffer</Eyebrow>
          <p className="mt-5 line-clamp-4 text-[44px] leading-[1.15] font-semibold tracking-[-0.015em]">
            {t.title}
          </p>
          {t.region && (
            <p className="text-muted-foreground mt-5 text-[30px]">{t.region}</p>
          )}
        </div>
      );
  }
  const n = matchCount(data, highlight.anonId);
  return (
    <div className="fp-enter" key={`a-${highlight.seq}`}>
      <Eyebrow>Neues Unternehmen</Eyebrow>
      <p className="mt-5 text-[60px] leading-[1.08] font-semibold tracking-[-0.02em]">
        <NoBreak text={node.serviceClass ?? "Bauunternehmen"} /> ·{" "}
        <NoBreak text={node.bundesland ?? "Region unbekannt"} />
      </p>
      <p className="mt-7 text-[40px] leading-tight">
        {highlight.phase === "analysing" || n === 0 ? (
          <span className="text-muted-foreground">Analyse läuft …</span>
        ) : (
          <>
            <span className="text-muted-foreground">→ </span>
            <span className="text-[#5b8def] font-semibold">
              {n}
            </span> passende {n === 1 ? "Projekt" : "Projekte"}
          </>
        )}
      </p>
    </div>
  );
}

/** Kurze Begriffe nicht trennen („Baden-Württemberg“), lange dürfen am Bindestrich umbrechen. */
function NoBreak({ text }: { text: string }) {
  return (
    <span className={text.length <= 18 ? "whitespace-nowrap" : undefined}>
      {text}
    </span>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[30px] text-[#5b8def]">
      <span className="size-3 rounded-full bg-[#5b8def]" aria-hidden="true" />
      {children}
    </div>
  );
}

/* ── Kennzahlen ─────────────────────────────────────────── */

function Kpis({ data }: { data: PublicStats }) {
  const items = [
    { label: "Teilnehmer", value: data.activeSessions },
    { label: "Analysierte Unternehmen", value: data.companies },
    { label: "Gefundene Treffer", value: data.scoredMatches },
  ];
  return (
    <div className="grid grid-cols-[220px_1fr] items-baseline gap-x-8 gap-y-4">
      {items.map((k) => (
        <Fragment key={k.label}>
          <div className="text-right text-[120px] leading-[1] font-semibold tracking-[-0.03em]">
            <CountUp value={k.value} />
          </div>
          <div className="text-muted-foreground text-[30px] leading-tight">
            {k.label}
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/* ── Mitmachen ──────────────────────────────────────────── */

function JoinPanel({ emphasize }: { emphasize: boolean }) {
  return (
    <div className="flex flex-col">
      <div
        className={cn(
          "w-fit rounded-xl bg-white p-6 transition-[outline-color]",
          emphasize
            ? "outline-4 outline-offset-8 outline-[#5b8def]"
            : "outline-0",
        )}
      >
        <Image
          src="/qr-join.svg"
          alt={`QR-Code zu ${JOIN_URL_LABEL}`}
          width={324}
          height={324}
          unoptimized
          priority
        />
      </div>
      <p className="mt-12 text-[36px] leading-[1.25] font-semibold tracking-[-0.01em]">
        Scannen und eigenes Unternehmen analysieren
      </p>
      <p className="mt-6 text-[30px] font-medium text-[#5b8def]">
        {JOIN_URL_LABEL}
      </p>
    </div>
  );
}
