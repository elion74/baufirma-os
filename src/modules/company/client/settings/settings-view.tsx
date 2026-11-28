"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CATEGORY_LABEL, categoriesOfServices, categoryOfService } from "@/shared/categories";
import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { apiKey, useApiMutation, useApiQuery } from "@/shared/api/hooks";
import { shouldMock } from "@/shared/api/transport";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import type { CompanyProfile } from "@/shared/view-models";
import { TagInput } from "../components/tag-input";
import { SERVICE_SUGGESTIONS } from "../presets";
import { normalizeWebsite, useCompanyProfile } from "../use-onboarding";
import { AnalysisSection, type RunState } from "./analysis-section";
import { DetectedTag, Field, LocalNote, Row, Section, Spinner, inputClass } from "./parts";
import { isUserItem, rememberUserItems, useOrigins } from "./provenance";
import { RadiusSection } from "./radius-section";
import { ANALYSIS_FIELDS, MATCHING_FIELDS, useSettingsDraft, validate, type SettingsField } from "./use-settings-draft";

const SECTIONS = [
  { id: "unternehmen", label: "Unternehmen" },
  { id: "suchgebiet", label: "Suchgebiet" },
  { id: "leistungen", label: "Leistungen & Spezialisierungen" },
  { id: "analyse", label: "Analyse & Datenquellen" },
] as const;

const FIELD_FOCUS: Partial<Record<SettingsField, string>> = {
  name: "s-name",
  website: "s-website",
  location: "s-location",
  services: "s-services",
};

/** Live-Modus erst nach dem Mount bestimmen (Cookie-Override), damit Hydration stimmt. */
const noop = () => () => {};
function useIsLive() {
  return useSyncExternalStore(noop, () => !shouldMock("company.update"), () => false);
}

function useActiveSection() {
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-10% 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return active;
}

export function SettingsView() {
  const company = useCompanyProfile(true);
  const profile = company.data ?? null;

  if (company.isError) {
    return (
      <Frame>
        <div role="alert" className="bg-card mt-10 rounded-lg border px-6 py-10">
          <p className="font-medium">Einstellungen konnten nicht geladen werden</p>
          <p className="text-muted-foreground mt-1 text-sm">Bitte versuchen Sie es in einem Moment noch einmal.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => company.refetch()}>
            Erneut versuchen
          </Button>
        </div>
      </Frame>
    );
  }
  if (company.isPending) {
    return (
      <Frame>
        <div className="mt-10 space-y-4" aria-busy="true">
          <span className="sr-only">Wird geladen …</span>
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-muted h-40 animate-pulse rounded-lg" />
          ))}
        </div>
      </Frame>
    );
  }
  if (!profile) {
    return (
      <Frame>
        <div className="bg-card mt-10 rounded-lg border px-6 py-10">
          <p className="font-medium">Noch kein Unternehmen erfasst</p>
          <p className="text-muted-foreground mt-1 text-sm">Erfassen Sie zuerst Ihr Unternehmen, dann können Sie es hier anpassen.</p>
          <Button asChild variant="brand" size="sm" className="mt-4">
            <Link href="/onboarding">Unternehmen erfassen</Link>
          </Button>
        </div>
      </Frame>
    );
  }
  return <SettingsForm profile={profile} />;
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-6 pt-8 pb-16 lg:px-10 lg:pt-10">
      <PageHeader title="Einstellungen" description="Diese Angaben bestimmen, welche Ausschreibungen Foresight findet und wie es sie bewertet." />
      {children}
    </div>
  );
}

function SettingsForm({ profile }: { profile: CompanyProfile }) {
  const qc = useQueryClient();
  const isLive = useIsLive();
  const active = useActiveSection();
  const { draft, changed, dirty, errors, setErrors, patch, reset, toUpdate } = useSettingsDraft(profile);

  const matches = useApiQuery("opportunities.listMatches", { sort: "score" });

  const update = useApiMutation("company.update", {
    onSuccess: (p) => qc.setQueryData<CompanyProfile | null>(apiKey("company.get"), p),
    invalidate: ["session.get", "opportunities.listMatches"],
  });
  const create = useApiMutation("company.create");
  const runMatching = useApiMutation("opportunities.runMatching", { invalidate: ["opportunities.listMatches"] });

  const origins = useOrigins(profile.companyId);

  /** Nach dem Speichern relevanter Änderungen: Matching anbieten */
  const [suggestMatching, setSuggestMatching] = useState(false);
  const [run, setRun] = useState<RunState>({ status: "idle" });
  const [reanalyzing, setReanalyzing] = useState(false);
  const [reanalyzeError, setReanalyzeError] = useState<string | null>(null);

  // Warnung beim Verlassen mit ungespeicherten Änderungen
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const startMatching = useCallback(() => {
    setRun({ status: "running" });
    runMatching.mutate(undefined, {
      onSuccess: (r) => {
        setRun({ status: "done", scored: r.scored, candidates: r.candidates });
        setSuggestMatching(false);
      },
      onError: (e) => setRun({ status: "failed", error: e.message || "Unbekannter Fehler." }),
    });
  }, [runMatching]);

  const save = () => {
    if (!draft) return;
    const e = validate(draft);
    setErrors(e);
    const first = (["name", "website", "location", "services"] as const).find((k) => e[k]);
    if (first) {
      document.getElementById(FIELD_FOCUS[first]!)?.focus();
      return;
    }
    const u = toUpdate();
    if (!u) return;
    const touchedMatching = changed.some((f) => MATCHING_FIELDS.includes(f));
    const addedServices = draft.services.filter((s) => !profile.services.includes(s));
    const addedSpecs = draft.specializations.filter((s) => !profile.specializations.includes(s));
    update.mutate(u, {
      onSuccess: () => {
        rememberUserItems(profile.companyId, "services", addedServices);
        rememberUserItems(profile.companyId, "specializations", addedSpecs);
        reset();
        if (touchedMatching) {
          setSuggestMatching(true);
          setRun({ status: "idle" });
        }
        toast.success("Änderungen gespeichert", {
          description: touchedMatching ? "Starten Sie das Matching neu, damit die Bewertungen dazu passen." : undefined,
        });
      },
    });
  };

  /** Live: erneutes Anlegen stößt die Profil-Erzeugung im Backend an; Radius/Bestätigung bleiben. */
  const reanalyze = async () => {
    setReanalyzing(true);
    setReanalyzeError(null);
    try {
      await create.mutateAsync({
        name: profile.name,
        website: profile.website,
        location: profile.location.label,
        services: profile.services,
        searchRadiusKm: profile.searchRadiusKm,
        point: profile.location.point,
      });
      const p = await update.mutateAsync({ searchRadiusKm: profile.searchRadiusKm, confirmed: true });
      qc.setQueryData(apiKey("company.get"), p);
      await qc.invalidateQueries({ queryKey: ["company.get"] });
      setSuggestMatching(true);
    } catch (e) {
      setReanalyzeError(e instanceof Error ? e.message : "Unbekannter Fehler.");
    } finally {
      setReanalyzing(false);
    }
  };

  if (!draft) return null;
  const analysisChanged = changed.some((f) => ANALYSIS_FIELDS.includes(f));
  const analysed = profile.profileStatus === "done";
  const otherPlaces = profile.locations.filter((l) => l.label !== profile.location.label);
  const specMeta = (v: string) =>
    analysed && profile.specializations.includes(v) && !isUserItem(origins, "specializations", v) ? <DetectedTag /> : null;

  return (
    <div className="mx-auto w-full max-w-[1320px] px-6 pt-8 lg:px-10 lg:pt-10">
      <PageHeader title="Einstellungen" description="Diese Angaben bestimmen, welche Ausschreibungen Foresight findet und wie es sie bewertet." />

      {suggestMatching && run.status !== "running" && (
        <div className="bg-brand-50 mt-6 flex flex-col gap-3 rounded-lg px-4 py-3 sm:flex-row sm:items-center sm:justify-between" role="status">
          <p className="text-[0.875rem]">
            Ihre Suchkriterien haben sich geändert. Die bisherigen Bewertungen beruhen noch auf dem alten Stand.
          </p>
          <Button
            variant="brand"
            size="sm"
            onClick={startMatching}
            disabled={profile.profileStatus === "pending" || profile.profileStatus === "running"}
          >
            Matching neu starten
          </Button>
        </div>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:gap-14">
        <nav aria-label="Abschnitte" className="hidden lg:block">
          <ul className="sticky top-10 space-y-0.5">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={active === s.id ? "true" : undefined}
                  className={cn(
                    "block rounded-md px-3 py-2 text-sm transition-colors duration-150",
                    active === s.id ? "bg-muted text-foreground font-medium" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <form
          noValidate
          className="min-w-0 max-w-[52rem] space-y-12 pb-16"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Section id="unternehmen" title="Unternehmen" description="Stammdaten Ihres Betriebs. Sie fließen in Analyse und Bewertung ein.">
            <Row className="grid gap-5 sm:grid-cols-2">
              <Field label="Firmenname" htmlFor="s-name" error={errors.name}>
                <input
                  id="s-name"
                  className={inputClass}
                  value={draft.name}
                  onChange={(e) => patch({ name: e.target.value })}
                  autoComplete="organization"
                  aria-invalid={!!errors.name || undefined}
                  aria-describedby={errors.name ? "s-name-error" : undefined}
                />
              </Field>
              <Field label="Website" htmlFor="s-website" error={errors.website} hint="Optional. Die Seite selbst wird nicht ausgelesen.">
                <input
                  id="s-website"
                  className={inputClass}
                  value={draft.website}
                  onChange={(e) => patch({ website: e.target.value })}
                  onBlur={() => {
                    const n = normalizeWebsite(draft.website);
                    if (n && draft.website !== n.replace(/^https?:\/\//i, "")) patch({ website: n.replace(/^https?:\/\//i, "") });
                  }}
                  inputMode="url"
                  autoComplete="url"
                  placeholder="muster-bau.de"
                  aria-invalid={!!errors.website || undefined}
                  aria-describedby={errors.website ? "s-website-error" : undefined}
                />
              </Field>
            </Row>
            <Row>
              <Field
                label="Standort"
                htmlFor="s-location"
                error={errors.location}
                hint={
                  changed.includes("location")
                    ? isLive
                      ? "Koordinaten werden nicht automatisch ermittelt – ohne Standortpunkt sind Entfernungen unbekannt."
                      : "Der neue Ort wird beim Speichern verortet, sofern er bekannt ist."
                    : profile.location.point
                      ? "Auf der Karte verortet."
                      : "Nicht verortet – Entfernungen lassen sich nicht berechnen."
                }
              >
                <input
                  id="s-location"
                  className={cn(inputClass, "sm:max-w-sm")}
                  value={draft.location}
                  onChange={(e) => patch({ location: e.target.value })}
                  autoComplete="address-level2"
                  aria-invalid={!!errors.location || undefined}
                  aria-describedby={errors.location ? "s-location-error" : undefined}
                />
              </Field>
              {otherPlaces.length > 0 && (
                <div className="mt-4">
                  <p className="text-[0.8125rem] font-medium">Weitere Standorte</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {otherPlaces.map((l) => (
                      <li key={l.label} className="bg-muted inline-flex h-8 items-center rounded-md px-2.5 text-sm">
                        {l.label}
                        <DetectedTag />
                      </li>
                    ))}
                  </ul>
                  <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">Aus der Analyse; derzeit nicht bearbeitbar.</p>
                </div>
              )}
            </Row>
          </Section>

          <Section
            id="suchgebiet"
            title="Suchgebiet"
            description="Wie weit Sie für einen Auftrag fahren. Der Radius fließt in die Bewertung jeder Ausschreibung ein."
          >
            <RadiusSection
              profile={profile}
              radius={draft.radius}
              onRadius={(km) => patch({ radius: km })}
              matches={matches.data?.items ?? (matches.isError ? null : [])}
              matchesLoading={matches.isPending}
              locationChanged={changed.includes("location")}
              localOnly={isLive}
            />
          </Section>

          <Section
            id="leistungen"
            title="Leistungen & Spezialisierungen"
            description={
              <>
                Danach suchen wir passende Ausschreibungen. Einträge mit <span className="text-foreground">„erkannt“</span> stammen
                aus der automatischen Analyse, alle anderen haben Sie angegeben.
              </>
            }
          >
            <Row>
              <Field label={`Leistungen · ${draft.services.length}`} htmlFor="s-services" error={errors.services}>
                <TagInput
                  id="s-services"
                  label="Leistungen"
                  value={draft.services}
                  onChange={(v) => patch({ services: v })}
                  suggestions={SERVICE_SUGGESTIONS}
                  placeholder="Leistung hinzufügen …"
                  invalid={!!errors.services}
                  describedBy={errors.services ? "s-services-error" : undefined}
                />
              </Field>
              <CategoryPreview services={draft.services} />
            </Row>
            <Row>
              <Field
                label={`Spezialisierungen · ${draft.specializations.length}`}
                htmlFor="s-specs"
                hint={
                  <>
                    {analysed ? "Entfernen Sie, was nicht zutrifft, und ergänzen Sie, was fehlt." : "Optional – z. B. „Kanalbau in offener Bauweise“."}
                    {isLive && (
                      <>
                        {" "}
                        <LocalNote />
                      </>
                    )}
                  </>
                }
              >
                <TagInput
                  id="s-specs"
                  label="Spezialisierungen"
                  value={draft.specializations}
                  onChange={(v) => patch({ specializations: v })}
                  placeholder="Spezialisierung hinzufügen …"
                  meta={specMeta}
                />
              </Field>
            </Row>
          </Section>

          <Section
            id="analyse"
            title="Analyse & Datenquellen"
            description="Woher die Daten kommen und wann sie zuletzt ausgewertet wurden."
          >
            <AnalysisSection
              profile={profile}
              isLive={isLive}
              canReanalyze={isLive || profile.profileStatus === "failed"}
              onReanalyze={reanalyze}
              reanalyzing={reanalyzing}
              reanalyzeError={reanalyzeError}
              matching={matches.data?.matching ?? null}
              lastImport={matches.data?.lastImport ?? null}
              run={run}
              onRunMatching={startMatching}
            />
          </Section>

          {dirty && (
            <div
              className={cn(
                "sticky bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] z-20 lg:bottom-6",
                "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200",
              )}
            >
              <div
                className="bg-card flex flex-col gap-3 rounded-lg border px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                role="region"
                aria-label="Ungespeicherte Änderungen"
              >
                <div className="min-w-0 text-[0.8125rem]">
                  {update.isError ? (
                    <p role="alert" className="text-danger">
                      Speichern fehlgeschlagen: {update.error.message}. Bitte erneut versuchen.
                    </p>
                  ) : (
                    <>
                      <p className="font-medium">
                        {changed.length === 1 ? "1 ungespeicherte Änderung" : `${changed.length} ungespeicherte Änderungen`}
                      </p>
                      {analysisChanged && isLive && (
                        <p className="text-muted-foreground mt-0.5">Danach wird Ihr Profil neu analysiert.</p>
                      )}
                    </>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => {
                      reset();
                      update.reset();
                    }}
                    disabled={update.isPending}
                  >
                    Verwerfen
                  </Button>
                  <Button type="submit" variant="brand" size="sm" disabled={update.isPending}>
                    {update.isPending && <Spinner className="size-3.5" />}
                    {update.isPending ? "Wird gespeichert …" : "Änderungen speichern"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

/** Welche Bereiche der 3D-Übersicht aus den Leistungen folgen (zentrale Zuordnung, nichts geraten). */
function CategoryPreview({ services }: { services: string[] }) {
  const cats = categoriesOfServices(services);
  const unmapped = services.filter((x) => categoryOfService(x) === null);
  return (
    <div className="mt-3 text-[0.8125rem]" aria-live="polite">
      <p className="text-muted-foreground">Bereiche in Ihrer 3D-Übersicht</p>
      {cats.length ? (
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {cats.map((c) => (
            <li key={c} className="bg-brand-50 text-brand rounded-md px-2 py-0.5 font-medium">
              {CATEGORY_LABEL[c]}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-foreground mt-1">Noch keiner – ergänzen Sie z. B. „Straßenbau“, „Hochbau“ oder „Kanalbau“.</p>
      )}
      {unmapped.length > 0 && (
        <p className="text-muted-foreground mt-1.5">Ohne eigenen Bereich: {unmapped.join(", ")}</p>
      )}
    </div>
  );
}
