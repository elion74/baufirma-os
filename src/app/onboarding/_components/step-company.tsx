"use client";

import { ChoiceChips } from "@/modules/company/client/components/choice-chips";
import { SERVICE_AREAS } from "@/modules/company/client/presets";
import type { CompanyDraft, DraftErrors } from "@/modules/company/client/use-onboarding";
import { Field, PageTitle, inputClass } from "./chrome";

export type Choice = string | "own" | null;

type Props = {
  draft: CompanyDraft;
  errors: DraftErrors;
  patch: (p: Partial<CompanyDraft>) => void;
};

/** Unternehmen wird immer selbst eingegeben – keine Beispielfirmen (Vorgabe nach der Live-Probe). */
export function StepCompany({ draft, errors, patch }: Props) {
  return (
    <div className="space-y-8">
      <PageTitle
        title="Ihr Unternehmen"
        text="Tragen Sie Ihre Firma ein. Daraus erstellen wir ein Leistungsprofil für die Suche."
      />

      <OwnCompany draft={draft} errors={errors} patch={patch} />
    </div>
  );
}

function OwnCompany({
  draft,
  errors,
  patch,
}: {
  draft: CompanyDraft;
  errors: DraftErrors;
  patch: (p: Partial<CompanyDraft>) => void;
}) {
  return (
    <fieldset className="motion-safe:animate-in motion-safe:fade-in space-y-5 duration-200">
      <legend className="sr-only">Eigenes Unternehmen</legend>
      <Field label="Firmenname" htmlFor="name" error={errors.name}>
        <input
          id="name"
          className={inputClass}
          value={draft.name}
          onChange={(e) => patch({ name: e.target.value })}
          autoComplete="organization"
          placeholder="Muster Bau GmbH"
          aria-invalid={!!errors.name || undefined}
          aria-describedby={errors.name ? "name-error" : undefined}
          autoFocus
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Ort" htmlFor="location" error={errors.location}>
          <input
            id="location"
            className={inputClass}
            value={draft.location}
            onChange={(e) => patch({ location: e.target.value })}
            autoComplete="address-level2"
            placeholder="Regensburg"
            aria-invalid={!!errors.location || undefined}
            aria-describedby={errors.location ? "location-error" : undefined}
          />
        </Field>
        <Field label="Website" htmlFor="website" optional error={errors.website}>
          <input
            id="website"
            className={inputClass}
            value={draft.website}
            onChange={(e) => patch({ website: e.target.value })}
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="muster-bau.de"
            aria-invalid={!!errors.website || undefined}
            aria-describedby={errors.website ? "website-error" : undefined}
          />
        </Field>
      </div>
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span id="services-label" className="text-[0.8125rem] font-medium">
            Tätigkeitsbereiche
          </span>
          <span className="text-muted-foreground text-[0.8125rem]">mindestens einer</span>
        </div>
        <ChoiceChips
          id="services-group"
          label="Tätigkeitsbereiche"
          options={SERVICE_AREAS}
          value={draft.services}
          onChange={(services) => patch({ services })}
          invalid={!!errors.services}
          describedBy={errors.services ? "services-error" : undefined}
        />
        {errors.services && (
          <p id="services-error" role="alert" className="text-danger mt-2 text-[0.8125rem]">
            {errors.services}
          </p>
        )}
      </div>
    </fieldset>
  );
}
