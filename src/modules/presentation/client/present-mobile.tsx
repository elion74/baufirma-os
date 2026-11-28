"use client";

import { cn } from "@/shared/lib/utils";
import { FlapNumber } from "./flap-counter";
import { SurveyMark } from "./survey-mark";
import { fmtTime, useLiveStats } from "./use-live-stats";
import { s } from "./present-classes";

/** Kompakte, nur lesende Ansicht (z. B. für Gäste beim Session-Limit). Kein schweres SVG. */
export function PresentMobile() {
  const { data, offline, updatedAt, arrivals } = useLiveStats();
  const tenders = data ? rankTenders(data) : [];

  return (
    <div className="dark bg-night text-chalk bg-plan-grid-dark min-h-dvh px-4 pt-5 pb-10">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <SurveyMark className="text-mark size-6" />
          <span className="font-display text-2xl font-semibold tracking-tight">
            Foresight
          </span>
        </div>
        <span
          className={cn(
            "flex items-center gap-2 font-mono text-[11px] tracking-[0.1em] uppercase",
            offline ? "text-[#e8a317]" : "text-chalk/60",
          )}
        >
          <span
            className={cn(
              "size-2 rounded-full",
              offline ? "bg-[#e8a317]" : cn("bg-mark", s.liveDot),
            )}
          />
          {offline ? "Verbindung …" : "Live"}
        </span>
      </header>

      <h1 className="font-display mt-6 text-[40px] leading-[1.02] font-semibold">
        Der Plan wächst<span className="text-mark">.</span>
      </h1>
      <p className="text-chalk/70 mt-2 text-[15px] leading-snug">
        Gerade sind alle Plätze belegt. Hier siehst du live, was im Saal
        passiert – der große Plan läuft auf dem Beamer.
      </p>

      <section
        className="border-chalk/15 mt-6 border-t pt-5"
        aria-label="Kennzahlen"
      >
        <p className="text-chalk/60 label-mono">Teilnehmer live</p>
        <div className="mt-2 flex items-end gap-2">
          <FlapNumber
            value={data?.activeSessions ?? null}
            digits={3}
            size="sm"
          />
          <span className="font-display text-chalk/40 pb-0.5 text-2xl font-semibold">
            / {data?.maxActiveSessions ?? "–"}
          </span>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5">
          {[
            ["Unternehmen", data?.companies],
            ["Ausschreibungen", data?.tenders],
            ["Treffer", data?.scoredMatches],
            ["Chancen", data?.opportunities],
          ].map(([label, v]) => (
            <div key={label as string}>
              <dt className="text-chalk/60 label-mono">{label}</dt>
              <dd className="mt-1.5">
                <FlapNumber
                  value={(v as number | undefined) ?? null}
                  digits={3}
                  size="sm"
                />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        className="border-chalk/15 mt-7 border-t pt-5"
        aria-label="Zuletzt im Plan"
      >
        <p className="text-chalk/60 label-mono">Zuletzt im Plan</p>
        <ul className="mt-3 space-y-2">
          {arrivals.log.length === 0 && (
            <li className="text-chalk/50 text-[15px]">
              Noch keine Unternehmen.
            </li>
          )}
          {arrivals.log.slice(0, 5).map((a, i) => (
            <li
              key={a.anonId}
              className={cn("flex items-center gap-2.5 text-[16px]", s.riseIn)}
            >
              <span
                className={cn(
                  "size-2 rounded-full",
                  i === 0 && a.at ? "bg-mark" : "bg-chalk/40",
                )}
              />
              <span className="font-medium">
                {a.serviceClass ?? "Bauleistung"}
              </span>
              <span className="text-chalk/40">·</span>
              <span className="text-chalk/80">
                {a.bundesland ?? "Region offen"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        className="border-chalk/15 mt-7 border-t pt-5"
        aria-label="Ausschreibungen mit den meisten Treffern"
      >
        <p className="text-chalk/60 label-mono">
          Ausschreibungen (TED) · meiste Treffer
        </p>
        <ol className="mt-3 divide-y divide-white/10">
          {tenders.slice(0, 10).map((t) => (
            <li key={t.id} className="flex items-start gap-3 py-3">
              <span className="font-display text-mark w-7 shrink-0 text-xl leading-6 font-semibold tabular-nums">
                {t.n}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] leading-snug">
                  {t.title}
                </span>
                {t.region && (
                  <span className="text-chalk/50 label-mono mt-1 block">
                    {t.region}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-chalk/40 mt-6 font-mono text-[11px] tracking-[0.08em] uppercase">
        {updatedAt ? `Stand ${fmtTime(updatedAt)}` : "Wird geladen …"}
        {offline && " · Verbindung wird wiederhergestellt"}
      </p>
    </div>
  );
}

function rankTenders(
  data: NonNullable<ReturnType<typeof useLiveStats>["data"]>,
) {
  const n = new Map<string, number>();
  for (const e of data.edges) n.set(e.tenderId, (n.get(e.tenderId) ?? 0) + 1);
  return data.tenderNodes
    .map((t) => ({ ...t, n: n.get(t.id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.title.localeCompare(b.title));
}
