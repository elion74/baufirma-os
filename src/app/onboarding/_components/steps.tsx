"use client";

import { Check } from "lucide-react";
import { RadiusPlan } from "@/modules/company/client/components/radius-plan";
import { RadiusSlider } from "@/modules/company/client/components/radius-slider";
import { TagInput } from "@/modules/company/client/components/tag-input";
import { COMPANY_PRESETS, SERVICE_SUGGESTIONS } from "@/modules/company/client/presets";
import type { CompanyDraft, DraftErrors } from "@/modules/company/client/use-onboarding";
import { cn } from "@/shared/lib/utils";
import { Field, StepIntro, inputClass } from "./chrome";

type StepProps = {
  draft: CompanyDraft;
  errors: DraftErrors;
  patch: (p: Partial<CompanyDraft>) => void;
};

export function StepCompany({ draft, errors, patch, onPreset }: StepProps & { onPreset: (key: string) => void }) {
  return (
    <div className="space-y-9">
      <StepIntro
        code="01"
        title="Ihr Unternehmen"
        text="Wählen Sie ein Beispielunternehmen oder geben Sie Ihr eigenes ein."
      />

      <div>
        <p className="label-mono text-ink mb-2.5">Beispielunternehmen</p>
        <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0">
          <ul className="flex w-max gap-2 lg:w-auto lg:flex-wrap">
            {COMPANY_PRESETS.map((p) => {
              const on = draft.presetKey === p.key;
              return (
                <li key={p.key}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onPreset(p.key)}
                    className={cn(
                      "flex h-auto min-h-14 w-[12.5rem] flex-col items-start justify-center rounded-[3px] border px-3 py-2 text-left transition-colors",
                      on ? "border-ink bg-ink text-paper" : "border-rule hover:border-ink bg-[#fbfaf7]",
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-2 text-sm font-medium">
                      {p.short}
                      {on && <Check className="text-mark size-4" aria-hidden />}
                    </span>
                    <span className={cn("mt-0.5 font-mono text-[0.6875rem]", on ? "text-[#b9b4aa]" : "text-steel")}>
                      {p.location} · {p.searchRadiusKm} km
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="text-steel mt-2 text-sm">Demo-Daten füllen nur das Formular vor – Sie können alles ändern.</p>
      </div>

      <div className="flex items-center gap-3" aria-hidden>
        <span className="bg-rule h-px flex-1" />
        <span className="label-mono text-steel">oder eigene Angaben</span>
        <span className="bg-rule h-px flex-1" />
      </div>

      <Field label="Firmenname" htmlFor="f-name" error={errors.name}>
        <input
          id="f-name"
          className={inputClass}
          value={draft.name}
          onChange={(e) => patch({ name: e.target.value, presetKey: null })}
          placeholder="z. B. Muster Bau GmbH"
          autoComplete="organization"
          aria-invalid={!!errors.name || undefined}
          aria-describedby={errors.name ? "f-name-error" : undefined}
        />
      </Field>

      <Field
        label="Website"
        htmlFor="f-web"
        optional
        error={errors.website}
        hint="Hilft der Analyse, Leistungen und Standorte zu erkennen."
      >
        <input
          id="f-web"
          className={inputClass}
          value={draft.website}
          onChange={(e) => patch({ website: e.target.value })}
          placeholder="muster-bau.de"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={!!errors.website || undefined}
          aria-describedby={errors.website ? "f-web-error" : undefined}
        />
      </Field>
    </div>
  );
}

export function StepLocation({ draft, errors, patch }: StepProps) {
  return (
    <div className="space-y-9">
      <StepIntro
        code="02"
        title="Standort & Radius"
        text="Von wo aus arbeiten Sie – und wie weit fahren Sie für einen Auftrag? Wir zeigen nur Ausschreibungen in diesem Umkreis."
      />
      <Field label="Firmensitz" htmlFor="f-loc" error={errors.location} hint="Stadt oder Postleitzahl genügt.">
        <input
          id="f-loc"
          className={inputClass}
          value={draft.location}
          onChange={(e) => patch({ location: e.target.value })}
          placeholder="z. B. Regensburg"
          autoComplete="address-level2"
          aria-invalid={!!errors.location || undefined}
          aria-describedby={errors.location ? "f-loc-error" : undefined}
        />
      </Field>

      <div>
        <p className="label-mono text-ink mb-3">Suchradius</p>
        <RadiusSlider value={draft.searchRadiusKm} onChange={(v) => patch({ searchRadiusKm: v })} />
        {errors.searchRadiusKm && (
          <p role="alert" className="text-deadline-urgent mt-2 text-sm">
            {errors.searchRadiusKm}
          </p>
        )}
      </div>

      {/* Mobil: Lageplan direkt unter dem Regler */}
      <div className="border-rule bg-plan-grid mx-auto max-w-[22rem] border bg-[#fbfaf7] p-3 lg:hidden">
        <RadiusPlan radiusKm={draft.searchRadiusKm} label={draft.location.trim() || "Firmensitz"} />
      </div>
    </div>
  );
}

export function StepServices({ draft, errors, patch }: StepProps) {
  return (
    <div className="space-y-9">
      <StepIntro
        code="03"
        title="Leistungen"
        text="Was baut Ihr Unternehmen? Wählen Sie aus den Vorschlägen oder tippen Sie eigene Leistungen ein – mindestens eine."
      />
      <Field label={`Ihre Leistungen · ${draft.services.length}`} error={errors.services}>
        <TagInput
          label="Leistungen"
          value={draft.services}
          onChange={(services) => patch({ services })}
          suggestions={SERVICE_SUGGESTIONS}
          invalid={!!errors.services}
        />
      </Field>
    </div>
  );
}
