"use client";

import type { PublicStats } from "@/shared/view-models/presentation";
import { cn } from "@/shared/lib/utils";
import { ForesightLogo } from "@/shared/ui/logo";
import { GermanyMap } from "./germany-map";
import {
  ConnectionStatus,
  CountUp,
  FullscreenButton,
  JOIN_URL_LABEL,
  SourceLabel,
  useFullscreen,
  useIdle,
} from "./present-parts";
import { PresentMobile } from "./present-mobile";
import {
  matchCount,
  recentArrivals,
  relativeTime,
  useHighlight,
  useNow,
  usePresentData,
  useViewport,
  type Connection,
  type Highlight,
  type Source,
} from "./use-present-data";
import "./present.css";

const STAGE_W = 1920;
const STAGE_H = 1080;
const MOBILE_MAX = 900;

/**
 * Beamer-Ansicht: feste 1920×1080-Bühne, auf jede Auflösung skaliert (Letterbox), lesbar aus mehreren Metern.
 * Liest ausschließlich presentation.stats, legt nie eine Session an und zeigt keine Namen.
 */
export function PresentView({
  demo,
  fromLimit,
  tilt,
}: {
  demo: boolean;
  fromLimit: boolean;
  tilt: boolean;
}) {
  const vp = useViewport();
  const { data, connection, source, updatedAt } = usePresentData(demo);
  const { current, pending } = useHighlight(data);
  const now = useNow(10_000);
  const idle = useIdle(3000);
  const fs = useFullscreen();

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
    <div
      className={cn(
        "dark fp-root text-foreground fixed inset-0 overflow-hidden bg-[#141517]",
        idle && "fp-idle",
      )}
    >
      <div
        className="bg-anthracite absolute top-1/2 left-1/2 origin-center overflow-hidden"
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
          highlight={current}
          pending={pending}
          now={now}
          updatedAt={updatedAt}
          tilt={tilt}
        />
      </div>
      <FullscreenButton
        full={fs.full}
        onToggle={fs.toggle}
        className="fixed right-4 bottom-4 z-20"
      />
    </div>
  );
}

type StageProps = {
  data: PublicStats | undefined;
  connection: Connection;
  source: Source;
  highlight: Highlight | null;
  pending: string[];
  now: number | null;
  updatedAt: number;
  tilt: boolean;
};

function Stage({
  data,
  connection,
  source,
  highlight,
  pending,
  now,
  updatedAt,
  tilt,
}: StageProps) {
  const interrupted =
    (connection === "reconnecting" || connection === "interrupted") && !!data;
  const noData = !data;
  return (
    <div className="relative h-full w-full">
      {/* Kopf */}
      <header className="absolute top-14 right-16 left-16 flex h-12 items-center justify-between">
        <ForesightLogo size="beamer" tone="onDark" />
        <div className="flex items-center gap-8 text-[24px]">
          <SourceLabel source={source} className="text-[24px]" />
          <ConnectionStatus
            connection={connection}
            className="text-muted-foreground"
          />
        </div>
      </header>

      {/* Karte (Held) */}
      <section
        className={cn(
          "absolute top-[72px] right-[500px] bottom-[40px] left-[560px] flex items-center justify-center",
          tilt && "fp-tilt",
        )}
      >
        <GermanyMap
          stats={data}
          highlight={highlight}
          pending={pending}
          dimmed={interrupted}
          className={cn(
            "h-full max-h-full w-full transition-opacity duration-700",
            noData && "opacity-60",
          )}
        />
        {interrupted && (
          <div className="fp-enter absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#2c2d30] px-7 py-3 text-[26px] whitespace-nowrap text-[#d4d4cf]">
            <span className="bg-warning size-3 rounded-full" aria-hidden="true" />
            Verbindung unterbrochen · Stand {fmtClock(updatedAt)}
          </div>
        )}
      </section>

      {/* links: Bildunterschrift oben, Kennzahlen unten */}
      <section className="absolute top-[188px] left-16 w-[500px]">
        <Narrative
          data={data}
          connection={connection}
          highlight={highlight}
          pending={pending}
          now={now}
        />
      </section>
      {data && (
        <section className="absolute bottom-16 left-16 w-[500px]">
          <Kpis data={data} />
        </section>
      )}

      {/* rechts: QR – statisch, kontraststark */}
      <aside className="absolute top-0 right-16 bottom-0 flex w-[400px] flex-col justify-center">
        <JoinPanel />
      </aside>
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

/* ── Bildunterschrift: Zustand, Highlight oder zuletzt dabei ─────────── */

function Narrative({
  data,
  connection,
  highlight,
  pending,
  now,
}: Pick<StageProps, "data" | "connection" | "highlight" | "pending" | "now">) {
  if (!data) {
    if (connection === "unavailable")
      return (
        <Message
          title="Live-Daten sind noch nicht verfügbar"
          body="Mitmachen geht trotzdem: einfach den QR‑Code scannen und das eigene Unternehmen analysieren."
        />
      );
    if (connection === "connecting") return null;
    return (
      <Message
        title="Live-Daten gerade nicht erreichbar"
        body="Ein neuer Versuch startet automatisch."
      />
    );
  }

  if (highlight) {
    const waiting = pending.length;
    if (highlight.kind === "summary")
      return (
        <SummaryBlock data={data} ids={highlight.ids} seq={highlight.seq} />
      );
    const node = data.companyNodes.find((c) => c.anonId === highlight.anonId);
    if (node)
      return (
        <div key={`h-${highlight.seq}`}>
          <div className="fp-enter">
            <Eyebrow>Neues Unternehmen</Eyebrow>
            <p className="mt-5 text-[58px] leading-[1.05] font-semibold tracking-[-0.02em]">
              {node.serviceClass ?? "Bauunternehmen"}
            </p>
            <p
              className={cn(
                "text-muted-foreground mt-1 leading-[1.05] font-semibold tracking-[-0.02em]",
                (node.bundesland ?? "").length > 16
                  ? "text-[46px]"
                  : "text-[58px]",
              )}
            >
              <NoBreak text={node.bundesland ?? "Region unbekannt"} />
            </p>
          </div>
          {highlight.phase === "analysing" ? (
            <p className="fp-enter text-muted-foreground mt-8 text-[40px]">
              Analyse läuft …
            </p>
          ) : (
            <Matches n={matchCount(data, highlight.anonId)} />
          )}
          {waiting > 0 && (
            <p className="fp-enter text-muted-foreground mt-8 text-[26px]">
              Als Nächstes: {waiting}{" "}
              {waiting === 1 ? "weiteres Unternehmen" : "weitere Unternehmen"}
            </p>
          )}
        </div>
      );
  }

  if (data.companyNodes.length === 0)
    return (
      <Message
        title="Noch keine Teilnehmer"
        body="QR‑Code scannen – Ihr Unternehmen erscheint dann hier auf der Karte."
      />
    );

  const last = recentArrivals(data, 1)[0]!;
  return (
    <div className="fp-enter" key="calm">
      <p className="text-muted-foreground text-[28px]">Zuletzt dabei</p>
      <p className="mt-4 text-[44px] leading-[1.1] font-semibold tracking-[-0.015em]">
        {last.serviceClass ?? "Bauunternehmen"}
        <br />
        <span className="text-muted-foreground">
          {last.bundesland ?? "Region unbekannt"}
        </span>
      </p>
      <p className="text-muted-foreground mt-3 text-[28px]">
        {now ? relativeTime(last.createdAt, now) : " "}
      </p>
    </div>
  );
}

function Matches({ n }: { n: number }) {
  return (
    <p className="fp-enter fp-enter-late mt-7 text-[44px] leading-tight">
      <span className="text-muted-foreground">→ </span>
      <span className="font-semibold text-[#9dbcf6] tabular-nums">{n}</span>{" "}
      passende {n === 1 ? "Projekt" : "Projekte"}
    </p>
  );
}

function SummaryBlock({
  data,
  ids,
  seq,
}: {
  data: PublicStats;
  ids: string[];
  seq: number;
}) {
  const nodes = data.companyNodes.filter((c) => ids.includes(c.anonId));
  const regions = [
    ...new Set(nodes.map((c) => c.bundesland).filter((b) => b !== null)),
  ];
  const shown = regions.slice(0, 3).join(", ");
  const more = regions.length > 3 ? ` +${regions.length - 3}` : "";
  const n = ids.reduce((sum, id) => sum + matchCount(data, id), 0);
  return (
    <div key={`s-${seq}`}>
      <div className="fp-enter">
        <Eyebrow>Gerade dazugekommen</Eyebrow>
        <p className="mt-5 text-[58px] leading-[1.05] font-semibold tracking-[-0.02em]">
          +{ids.length} weitere {ids.length === 1 ? "Unternehmen" : "Unternehmen"}
        </p>
        {shown && (
          <p className="text-muted-foreground mt-5 text-[32px] leading-snug">
            {shown}
            {more}
          </p>
        )}
      </div>
      {n > 0 && <Matches n={n} />}
    </div>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="fp-enter">
      <h2 className="text-[52px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance">
        {title}
      </h2>
      <p className="text-muted-foreground mt-6 text-[32px] leading-[1.4] [hyphens:manual]">
        {body}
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
    <div className="flex items-center gap-3 text-[28px] font-medium text-[#9dbcf6]">
      <span className="size-3 rounded-full bg-[#5b8def]" aria-hidden="true" />
      {children}
    </div>
  );
}

/* ── Kennzahlen: höchstens drei, groß ────────────────────── */

function Kpis({ data }: { data: PublicStats }) {
  const items = [
    { label: "Unternehmen", value: data.companies },
    { label: "Treffer", value: data.scoredMatches },
    { label: "Ausschreibungen", value: data.tenders },
  ];
  return (
    <dl className="flex flex-col gap-5">
      {items.map((k) => (
        <div key={k.label} className="flex items-baseline gap-6">
          <dd className="w-[210px] shrink-0 text-right text-[120px] leading-[0.92] font-semibold tracking-[-0.04em] text-[#f7f7f5]">
            <CountUp value={k.value} flash />
          </dd>
          <dt className="text-muted-foreground text-[30px] leading-none">
            {k.label}
          </dt>
        </div>
      ))}
    </dl>
  );
}

/* ── Mitmachen ──────────────────────────────────────────── */

function JoinPanel() {
  return (
    <div className="flex flex-col">
      <div className="w-fit rounded-xl bg-white p-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- statisches SVG, gestochen scharf in jeder Skalierung */}
        <img
          src="/qr-join.svg"
          alt={`QR-Code zu ${JOIN_URL_LABEL}`}
          width={360}
          height={360}
          className="block size-[360px]"
          style={{ imageRendering: "pixelated" }}
        />
      </div>
      <p className="mt-10 text-[40px] leading-[1.1] font-semibold tracking-[-0.02em] whitespace-nowrap">
        Scannen & mitmachen
      </p>
      <p className="mt-4 text-[26px] font-medium text-[#9dbcf6]">
        {JOIN_URL_LABEL}
      </p>
    </div>
  );
}
