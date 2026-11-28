"use client";

import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { RadiusPlan } from "@/modules/company/client/components/radius-plan";
import { RadiusSlider } from "@/modules/company/client/components/radius-slider";
import { SurveyMark } from "@/modules/company/client/components/survey-mark";
import { TagInput } from "@/modules/company/client/components/tag-input";
import { SERVICE_SUGGESTIONS } from "@/modules/company/client/presets";
import { useAnalysisStages, type Stage } from "@/modules/company/client/use-onboarding";
import type { CompanyProfile } from "@/shared/contracts";
import { cn } from "@/shared/lib/utils";
import { ActionBar, PrimaryButton, SecondaryButton } from "./chrome";
import { PlanSheet } from "./plan-sheet";

export type ReviewValues = { services: string[]; specializations: string[]; searchRadiusKm: number };

type Props = {
  profile: CompanyProfile | null;
  isEdit: boolean;
  onConfirm: (v: ReviewValues) => void;
  confirming: boolean;
  confirmError: string | null;
  onRetry: () => void;
  retrying: boolean;
  onContinueAnyway: () => void;
  onEditInputs: () => void;
};

const STATUS_LABEL: Record<string, string> = {
  pending: "In Warteschlange",
  running: "Analyse läuft",
  done: "Profil erstellt",
  failed: "Unterbrochen",
};

export function AnalysisView(props: Props) {
  const { profile, isEdit } = props;
  const status = profile?.profileStatus ?? "pending";
  const stages = useAnalysisStages(profile);
  const done = status === "done";
  const failed = status === "failed";
  const extraPlaces = (profile?.locations ?? []).map((l) => l.label).filter((l) => l !== profile?.location.label);

  const title = done
    ? isEdit && profile?.confirmed
      ? "Ihr Profil"
      : "Ihr Profil steht."
    : failed
      ? "Analyse unterbrochen."
      : "Wir lesen Ihr Unternehmen.";
  const sub = done
    ? "Prüfen Sie, was erkannt wurde. Entfernen oder ergänzen Sie Leistungen und Spezialisierungen – danach suchen wir passende Ausschreibungen."
    : failed
      ? "Die automatische Auswertung hat nicht geklappt. Ihre Eingaben sind gespeichert."
      : "Foresight wertet Ihre Angaben aus und strukturiert daraus ein Leistungsprofil für das Matching.";

  const active = stages.find((s) => s.state === "active");
  const live = done
    ? "Analyse abgeschlossen. Profil bereit zur Prüfung."
    : failed
      ? "Analyse fehlgeschlagen."
      : active
        ? `Aktueller Schritt: ${active.label}`
        : "";

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16 xl:gap-24">
      <div className="min-w-0">
        <p className="label-mono text-mark-ink">Schritt 04 · Analyse · Gemini</p>
        <h1 className="font-display mt-2 text-[2.5rem] leading-[0.95] font-semibold tracking-tight lg:text-[3.25rem]">{title}</h1>
        <p className="text-ink-2 mt-3 max-w-[34rem] text-[0.9375rem] leading-relaxed">{sub}</p>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {live}
        </p>

        {!(done && profile?.confirmed) && <StageTable stages={stages} status={status} running={!done && !failed} />}

        {/* Mobil: kompakter Lageplan */}
        {!done && (
          <div className="border-rule bg-plan-grid mx-auto mt-6 max-w-[16rem] border bg-[#fbfaf7] p-2 lg:hidden">
            <RadiusPlan
              radiusKm={profile?.searchRadiusKm ?? 80}
              label={profile?.location.label}
              phase={failed ? "idle" : "scan"}
            />
          </div>
        )}

        {failed && <FailedPanel {...props} />}
        {done && profile && <Review key={profile.updatedAt} {...props} profile={profile} />}
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-32">
          <PlanSheet
            name={profile?.name ?? ""}
            location={profile?.location.label ?? ""}
            radiusKm={profile?.searchRadiusKm ?? 80}
            services={profile?.services ?? []}
            sheet={4}
            phase={done ? "done" : failed ? "idle" : "scan"}
            extraPlaces={extraPlaces}
            statusLabel={STATUS_LABEL[status]}
          />
        </div>
      </aside>
    </div>
  );
}

/* ───────────────────────── Schriftfeld mit Analyse-Stufen ───────────────────────── */

function StageTable({ stages, status, running }: { stages: Stage[]; status: string; running: boolean }) {
  const elapsed = useElapsed(running);
  return (
    <section className="border-ink/80 mt-8 border bg-[#fbfaf7]" aria-label="Analyse-Fortschritt">
      <header className="border-ink/80 flex items-center justify-between gap-3 border-b px-3.5 py-2.5">
        <span className="label-mono text-ink">
          <span className="max-sm:hidden">Schriftfeld · </span>Profilanalyse
        </span>
        <span className={cn("label-mono tabular", status === "failed" ? "text-deadline-urgent" : status === "done" ? "text-ink" : "text-mark-ink")}>
          {STATUS_LABEL[status]}
          {running && ` · ${fmt(elapsed)}`}
        </span>
      </header>
      <ol>
        {stages.map((s, i) => (
          <li
            key={s.code}
            className={cn(
              "border-rule relative grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2.5 px-3.5 sm:grid-cols-[2.25rem_minmax(0,1fr)_auto] sm:gap-3",
              status === "done" ? "py-2.5" : "py-3.5",
              i > 0 && "border-t",
            )}
          >
            {s.state === "active" && <span className="bg-mark absolute inset-y-0 left-0 w-[3px]" aria-hidden />}
            <span className={cn("font-mono text-xs", s.state === "waiting" ? "text-steel" : "text-ink")}>{s.code}</span>
            <span className="min-w-0">
              <span className={cn("block text-[0.9375rem] font-medium", s.state === "waiting" && "text-steel font-normal")}>
                {s.label}
              </span>
              <span className={cn("text-steel mt-0.5 block truncate font-mono text-[0.6875rem]", status === "done" && "max-sm:hidden")}>
                {s.detail}
              </span>
            </span>
            <StageBadge s={s} pending={status === "pending"} />
            {/* Linie wird gezogen, sobald die Stufe erledigt ist */}
            <span
              aria-hidden
              className={cn(
                "bg-ink absolute right-0 bottom-0 left-0 h-px origin-left transition-transform duration-500 ease-out",
                s.state === "done" ? "scale-x-100" : "scale-x-0",
              )}
              style={{ transitionDelay: `${i * 140}ms` }}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

function StageBadge({ s, pending }: { s: Stage; pending: boolean }) {
  if (s.state === "done")
    return (
      <span className="label-mono text-ink inline-flex items-center gap-1.5">
        <Check className="size-3.5" aria-hidden /> Erledigt
      </span>
    );
  if (s.state === "active")
    return (
      <span className="label-mono text-mark-ink inline-flex items-center gap-2">
        <span className="relative flex size-2" aria-hidden>
          <span className="bg-mark absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping" />
          <span className="bg-mark relative size-2 rounded-full" />
        </span>
        {pending && s.code === "02" ? "Wartet" : "Läuft"}
      </span>
    );
  if (s.state === "failed") return <span className="label-mono text-deadline-urgent">Fehler</span>;
  return <span className="label-mono text-steel">Offen</span>;
}

function useElapsed(running: boolean) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  return Math.max(0, Math.floor((now - start) / 1000));
}
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/* ───────────────────────── Fehler ───────────────────────── */

function FailedPanel({ profile, onRetry, retrying, onContinueAnyway, confirming }: Props) {
  return (
    <div className="border-deadline-urgent/50 mt-6 border-l-2 pl-4" role="alert">
      <p className="label-mono text-deadline-urgent">Fehlermeldung</p>
      <p className="text-ink-2 mt-1.5 font-mono text-[0.8125rem]">
        {profile?.profileError ?? "Die Analyse konnte nicht abgeschlossen werden."}
      </p>
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <PrimaryButton type="button" onClick={onRetry} disabled={retrying}>
          <RotateCcw className="size-4" aria-hidden /> {retrying ? "Wird neu gestartet …" : "Erneut versuchen"}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={onContinueAnyway} disabled={confirming}>
          Mit meinen Eingaben fortfahren
        </SecondaryButton>
      </div>
    </div>
  );
}

/* ───────────────────────── Prüfen & bestätigen ───────────────────────── */

function Review({
  profile,
  onConfirm,
  confirming,
  confirmError,
  onEditInputs,
}: Props & { profile: CompanyProfile }) {
  const [services, setServices] = useState(profile.services);
  const [specs, setSpecs] = useState(profile.specializations);
  const [radius, setRadius] = useState(profile.searchRadiusKm);
  const [error, setError] = useState<string | null>(null);
  const places = [profile.location, ...profile.locations.filter((l) => l.label !== profile.location.label)];

  const submit = () => {
    if (services.length < 1) {
      setError("Mindestens eine Leistung wird für das Matching benötigt.");
      return;
    }
    setError(null);
    onConfirm({ services, specializations: specs, searchRadiusKm: Math.min(300, Math.max(10, radius)) });
  };

  return (
    <div className="mt-10 space-y-9">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold">Erkanntes Profil</h2>
        <span className="label-mono text-steel">
          Quelle: Ihre Angaben{profile.website ? " · Website" : ""}
        </span>
      </div>

      <ReviewBlock code="A" label={`Leistungen · ${services.length}`} error={error}>
        <TagInput
          label="Leistungen"
          value={services}
          onChange={(v) => {
            setServices(v);
            if (v.length) setError(null);
          }}
          suggestions={SERVICE_SUGGESTIONS.slice(0, 12)}
          invalid={!!error}
          animateIn
          size="sm"
        />
      </ReviewBlock>

      <ReviewBlock code="B" label={`Spezialisierungen · ${specs.length}`}>
        <TagInput
          label="Spezialisierungen"
          value={specs}
          onChange={setSpecs}
          placeholder="Spezialisierung ergänzen …"
          animateIn
          size="sm"
        />
      </ReviewBlock>

      <ReviewBlock code="C" label="Standorte">
        <ul className="flex flex-wrap gap-2">
          {places.map((p, i) => (
            <li
              key={p.label}
              className="border-rule motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 inline-flex h-9 items-center gap-2 rounded-[2px] border bg-[#fbfaf7] px-3 text-sm"
              style={{ animationDelay: `${300 + i * 90}ms`, animationFillMode: "both" }}
            >
              <SurveyMark className={cn("size-3.5", i === 0 ? "text-mark-ink" : "text-ink")} />
              {p.label}
              {p.point && (
                <span className="text-steel font-mono text-[0.6875rem] tabular">
                  {p.point.lat.toFixed(2)}° N · {p.point.lng.toFixed(2)}° E
                </span>
              )}
            </li>
          ))}
        </ul>
      </ReviewBlock>

      <ReviewBlock code="D" label="Suchradius">
        <RadiusSlider value={radius} onChange={setRadius} />
      </ReviewBlock>

      {confirmError && (
        <p role="alert" className="text-deadline-urgent text-sm">
          {confirmError}
        </p>
      )}

      <ActionBar>
        <SecondaryButton type="button" onClick={onEditInputs} className="max-sm:px-3">
          <span className="sm:hidden">Ändern</span>
          <span className="max-sm:hidden">Eingaben ändern</span>
        </SecondaryButton>
        <PrimaryButton type="button" onClick={submit} disabled={confirming}>
          {confirming ? "Wird gespeichert …" : profile.confirmed ? "Änderungen speichern" : "Profil bestätigen"}
          {!confirming && <ArrowRight className="size-4" aria-hidden />}
        </PrimaryButton>
      </ActionBar>
    </div>
  );
}

function ReviewBlock({
  code,
  label,
  error,
  children,
}: {
  code: string;
  label: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline gap-2.5">
        <span className="text-mark-ink font-mono text-[0.6875rem]">{code}</span>
        <h3 className="label-mono text-ink">{label}</h3>
      </div>
      {children}
      {error && (
        <p role="alert" className="text-deadline-urgent mt-2 text-sm">
          {error}
        </p>
      )}
    </section>
  );
}
