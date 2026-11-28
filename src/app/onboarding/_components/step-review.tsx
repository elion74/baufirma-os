"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { RadiusSlider } from "@/modules/company/client/components/radius-slider";
import { TagInput } from "@/modules/company/client/components/tag-input";
import { SERVICE_SUGGESTIONS, clampRadius } from "@/modules/company/client/presets";
import type { CompanyProfile, CompanyUpdate } from "@/shared/view-models";
import { ActionBar, Field, PageTitle, PrimaryButton, SecondaryButton, focusField, inputClass } from "./chrome";

type Props = {
  profile: CompanyProfile;
  mode: "confirm" | "edit";
  onSubmit: (u: CompanyUpdate) => void;
  submitting: boolean;
  error: string | null;
  /** Bestätigen: zurück zur Auswahl; Bearbeiten: abbrechen */
  onSecondary: () => void;
};

type Errors = Partial<Record<"name" | "location" | "services", string>>;

/** Schritt 3 (und `/onboarding?edit=1`): erkanntes Profil prüfen, Radius festlegen. */
export function StepReview({ profile, mode, onSubmit, submitting, error, onSecondary }: Props) {
  const [name, setName] = useState(profile.name);
  const [location, setLocation] = useState(profile.location.label);
  const [services, setServices] = useState(profile.services);
  const [specs, setSpecs] = useState(profile.specializations);
  const [radius, setRadius] = useState(clampRadius(profile.searchRadiusKm));
  const [errors, setErrors] = useState<Errors>({});

  const analysed = profile.profileStatus === "done";
  const otherPlaces = profile.locations.map((l) => l.label).filter((l) => l !== profile.location.label);

  const submit = () => {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = "Bitte geben Sie den Firmennamen an.";
    if (location.trim().length < 2) e.location = "Bitte geben Sie den Ort an.";
    if (services.length < 1) e.services = "Mindestens eine Leistung wird für die Suche benötigt.";
    setErrors(e);
    const first = (["name", "location", "services"] as const).find((k) => e[k]);
    if (first) {
      focusField(first === "services" ? "r-services" : `r-${first}`);
      return;
    }

    // Nur Geändertes schicken: Name/Ort/Leistungen stoßen im Backend eine neue Auswertung an.
    const u: CompanyUpdate = { specializations: specs, searchRadiusKm: radius, confirmed: true };
    if (name.trim() !== profile.name) u.name = name.trim();
    if (location.trim() !== profile.location.label) u.location = location.trim();
    if (JSON.stringify(services) !== JSON.stringify(profile.services)) u.services = services;
    onSubmit(u);
  };

  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onSubmit={(ev) => {
        ev.preventDefault();
        submit();
      }}
    >
      <div className="space-y-8">
        {mode === "edit" ? (
          <PageTitle title="Unternehmensprofil" text="Diese Angaben bestimmen, welche Ausschreibungen wir Ihnen zeigen." />
        ) : (
          <PageTitle
            title="Profil bestätigen"
            text={
              analysed
                ? "So haben wir Ihr Unternehmen erkannt. Passen Sie an, was nicht stimmt."
                : "Prüfen Sie Ihre Angaben und legen Sie fest, wie weit Sie fahren."
            }
          />
        )}

        <div className="grid gap-5">
          <Field label="Firmenname" htmlFor="r-name" error={errors.name}>
            <input
              id="r-name"
              className={inputClass}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((x) => ({ ...x, name: undefined }));
              }}
              autoComplete="organization"
              aria-invalid={!!errors.name || undefined}
              aria-describedby={errors.name ? "r-name-error" : undefined}
            />
          </Field>
          <Field
            label="Ort"
            htmlFor="r-location"
            error={errors.location}
            hint={otherPlaces.length ? `Weitere Standorte: ${otherPlaces.join(", ")}` : undefined}
          >
            <input
              id="r-location"
              className={inputClass}
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setErrors((x) => ({ ...x, location: undefined }));
              }}
              autoComplete="address-level2"
              aria-invalid={!!errors.location || undefined}
              aria-describedby={errors.location ? "r-location-error" : undefined}
            />
          </Field>
        </div>

        <Block title="Leistungen" count={services.length} error={errors.services} errorId="r-services-error">
          <TagInput
            id="r-services"
            label="Leistungen"
            value={services}
            onChange={(v) => {
              setServices(v);
              if (v.length) setErrors((x) => ({ ...x, services: undefined }));
            }}
            suggestions={SERVICE_SUGGESTIONS}
            placeholder="Leistung hinzufügen …"
            invalid={!!errors.services}
            describedBy={errors.services ? "r-services-error" : undefined}
          />
        </Block>

        <Block
          title="Spezialisierungen"
          count={specs.length}
          hint={analysed ? undefined : "Optional – z. B. „Kanalbau in offener Bauweise“."}
        >
          <TagInput label="Spezialisierungen" value={specs} onChange={setSpecs} placeholder="Spezialisierung hinzufügen …" />
        </Block>

        <section aria-labelledby="radius-h">
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <h2 id="radius-h" className="text-[0.8125rem] font-medium">
              Suchradius um {location.trim() || "Ihren Ort"}
            </h2>
            <output className="text-[0.9375rem] font-semibold tabular-nums" aria-live="polite">
              {radius} km
            </output>
          </div>
          <RadiusSlider value={radius} onChange={setRadius} />
        </section>

        {error && (
          <p role="alert" className="text-danger text-[0.8125rem]">
            {error}
          </p>
        )}
      </div>

      <ActionBar
        primary={
          <PrimaryButton type="submit" disabled={submitting}>
            {submitting ? "Wird gespeichert …" : mode === "edit" ? "Speichern" : "Passende Ausschreibungen entdecken"}
            {!submitting && mode === "confirm" && <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />}
          </PrimaryButton>
        }
        secondary={
          <SecondaryButton type="button" onClick={onSecondary} disabled={submitting}>
            {mode === "edit" ? "Abbrechen" : "Anderes Unternehmen wählen"}
          </SecondaryButton>
        }
      />
    </form>
  );
}

function Block({
  title,
  count,
  hint,
  error,
  errorId,
  children,
}: {
  title: string;
  count: number;
  hint?: string;
  error?: string;
  errorId?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-1.5 flex items-baseline gap-2">
        <h2 className="text-[0.8125rem] font-medium">{title}</h2>
        <span className="text-muted-foreground text-[0.8125rem] tabular-nums">{count}</span>
      </div>
      {children}
      {error ? (
        <p id={errorId} role="alert" className="text-danger mt-1.5 text-[0.8125rem]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">{hint}</p>
      ) : null}
    </section>
  );
}
