"use client";

import { ChoiceChips } from "@/modules/company/client/components/choice-chips";
import { COMPANY_PRESETS, SERVICE_AREAS } from "@/modules/company/client/presets";
import type { CompanyDraft, DraftErrors } from "@/modules/company/client/use-onboarding";
import { cn } from "@/shared/lib/utils";
import { Field, PageTitle, inputClass } from "./chrome";

export type Choice = string | "own" | null;

type Props = {
  choice: Choice;
  onChoice: (c: Choice) => void;
  draft: CompanyDraft;
  errors: DraftErrors;
  patch: (p: Partial<CompanyDraft>) => void;
  choiceError: boolean;
};

export function StepCompany({ choice, onChoice, draft, errors, patch, choiceError }: Props) {
  const own = choice === "own";
  return (
    <div className="space-y-8">
      <PageTitle
        title="Ihr Unternehmen"
        text="Wählen Sie ein Beispiel oder tragen Sie Ihre Firma ein. Daraus erstellen wir ein Leistungsprofil für die Suche."
      />

      <div>
        <div
          id="company-choice"
          role="radiogroup"
          aria-label="Unternehmen"
          aria-describedby={choiceError ? "choice-error" : undefined}
          className={cn("bg-card divide-y overflow-hidden rounded-lg border", choiceError && "border-danger")}
        >
          {COMPANY_PRESETS.map((p) => (
            <Option
              key={p.key}
              checked={choice === p.key}
              onSelect={() => onChoice(p.key)}
              title={p.short}
              meta={`${p.location} · ${p.services.slice(0, 3).join(", ")}`}
            />
          ))}
          <Option
            checked={own}
            onSelect={() => onChoice("own")}
            title="Eigenes Unternehmen"
            meta="Name, Ort und Tätigkeitsbereiche eingeben"
          />
        </div>
        {choiceError ? (
          <p id="choice-error" role="alert" className="text-danger mt-1.5 text-[0.8125rem]">
            Bitte wählen Sie ein Beispiel oder tragen Sie Ihr Unternehmen ein.
          </p>
        ) : (
          <p className="text-muted-foreground mt-1.5 text-[0.8125rem]">Die Beispiele sind fiktive Firmen aus Ostbayern.</p>
        )}
      </div>

      {own && <OwnCompany draft={draft} errors={errors} patch={patch} />}
    </div>
  );
}

function Option({
  checked,
  onSelect,
  title,
  meta,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  meta: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        "flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left transition-colors duration-150",
        checked ? "bg-brand-50" : "hover:bg-muted",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-[1.125rem] shrink-0 place-items-center rounded-full border transition-colors duration-150",
          checked ? "border-brand bg-brand" : "border-muted-foreground/40 bg-card",
        )}
      >
        {checked && <span className="size-1.5 rounded-full bg-white" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] font-medium">{title}</span>
        <span className="text-muted-foreground mt-0.5 block truncate text-[0.8125rem]">{meta}</span>
      </span>
    </button>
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
