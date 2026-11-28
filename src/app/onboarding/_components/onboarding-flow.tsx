"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/auth/client/use-session";
import { COMPANY_PRESETS } from "@/modules/company/client/presets";
import {
  STEP_FIELDS,
  toCompanyInput,
  useCompanyDraft,
  useCompanyMutations,
  useCompanyProfile,
  validateDraft,
} from "@/modules/company/client/use-onboarding";
import { ActionBar, PrimaryButton, SecondaryButton, TopBar } from "./chrome";
import { AnalysisView, type ReviewValues } from "./analysis-view";
import { PlanSheet } from "./plan-sheet";
import { StepCompany, StepLocation, StepServices } from "./steps";

type FormStep = 1 | 2 | 3;

export function OnboardingFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const isEdit = params.get("edit") === "1";

  const session = useSession();
  const active = session.data?.status === "active";
  const company = useCompanyProfile(active);
  const { create, update } = useCompanyMutations();
  const { draft, errors, patch, applyPreset, check, setDraft } = useCompanyDraft();

  const [step, setStep] = useState<FormStep>(1);
  /** null = automatisch (Profil vorhanden → Analyse), "form" = Nutzer erfasst neu */
  const [mode, setMode] = useState<"form" | "analysis" | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const formTop = useRef<HTMLDivElement>(null);

  // Keine Session → /join
  useEffect(() => {
    const s = session.data?.status;
    if (s === "none" || s === "limit_reached") router.replace("/join");
  }, [session.data?.status, router]);

  const profile = company.data ?? null;
  const view: "loading" | "form" | "analysis" =
    !session.data || (active && company.isPending)
      ? "loading"
      : mode ?? (profile ? "analysis" : "form");

  // Während eines Neu-Anlegens das alte Profil nicht zeigen
  const shownProfile = submittedId && profile?.companyId !== submittedId ? null : profile;

  const goStep = (n: FormStep) => {
    setStep(n);
    formTop.current?.scrollIntoView({ block: "start" });
    window.scrollTo({ top: 0 });
  };

  const next = () => {
    if (!check(STEP_FIELDS[step])) return;
    if (step < 3) return goStep((step + 1) as FormStep);
    if (!check()) {
      // Fehler in früherem Schritt → dorthin springen
      const bad = ([1, 2] as const).find((n) => Object.keys(validateDraft(draft, STEP_FIELDS[n])).length);
      if (bad) goStep(bad);
      return;
    }
    create.mutate(toCompanyInput(draft), {
      onSuccess: ({ companyId }) => {
        setSubmittedId(companyId);
        setMode("analysis");
        window.scrollTo({ top: 0 });
      },
    });
  };

  const editInputs = () => {
    if (profile) {
      setDraft({
        name: profile.name,
        website: profile.website ?? "",
        location: profile.location.label,
        services: [...profile.services],
        searchRadiusKm: Math.min(300, Math.max(10, profile.searchRadiusKm)),
        presetKey: COMPANY_PRESETS.find((p) => p.name === profile.name)?.key ?? null,
      });
    }
    setStep(1);
    setMode("form");
    window.scrollTo({ top: 0 });
  };

  const confirm = (v: ReviewValues) =>
    update.mutate({ ...v, confirmed: true }, { onSuccess: () => router.push("/opportunities") });

  const retry = () => {
    if (!profile) return;
    create.mutate(
      {
        name: profile.name,
        website: profile.website,
        location: profile.location.label,
        services: profile.services,
        searchRadiusKm: Math.min(300, Math.max(10, profile.searchRadiusKm)),
      },
      { onSuccess: ({ companyId }) => setSubmittedId(companyId) },
    );
  };

  if (session.isError || company.isError) {
    return (
      <Frame step={1}>
        <div className="py-24" role="alert">
          <p className="label-mono text-deadline-urgent">Verbindung</p>
          <h1 className="font-display mt-2 text-4xl font-semibold">Der Server ist gerade nicht erreichbar.</h1>
          <PrimaryButton
            type="button"
            className="mt-8 flex-none"
            onClick={() => (session.isError ? session.refetch() : company.refetch())}
          >
            Erneut versuchen
          </PrimaryButton>
        </div>
      </Frame>
    );
  }

  if (view === "loading") {
    return (
      <Frame step={1}>
        <div className="grid min-h-[50dvh] place-items-center" aria-busy="true" aria-live="polite">
          <span className="label-mono text-steel motion-safe:animate-pulse">Profil wird geladen …</span>
        </div>
      </Frame>
    );
  }

  if (view === "analysis") {
    return (
      <Frame step={4} isEdit={isEdit && !!profile?.confirmed}>
        <AnalysisView
          profile={shownProfile}
          isEdit={isEdit}
          onConfirm={confirm}
          confirming={update.isPending || update.isSuccess}
          confirmError={update.isError ? "Speichern fehlgeschlagen. Bitte erneut versuchen." : null}
          onRetry={retry}
          retrying={create.isPending}
          onContinueAnyway={() =>
            profile &&
            confirm({
              services: profile.services,
              specializations: profile.specializations,
              searchRadiusKm: Math.min(300, Math.max(10, profile.searchRadiusKm)),
            })
          }
          onEditInputs={editInputs}
        />
      </Frame>
    );
  }

  return (
    <Frame step={step} isEdit={isEdit && !!profile?.confirmed}>
      <div ref={formTop} className="grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-16 xl:gap-24">
        <form
          className="min-w-0 lg:max-w-[36rem]"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          {step === 1 && (
            <StepCompany
              draft={draft}
              errors={errors}
              patch={patch}
              onPreset={(key) => {
                const p = COMPANY_PRESETS.find((x) => x.key === key);
                if (p) applyPreset(p);
              }}
            />
          )}
          {step === 2 && <StepLocation draft={draft} errors={errors} patch={patch} />}
          {step === 3 && <StepServices draft={draft} errors={errors} patch={patch} />}

          {create.isError && (
            <p role="alert" className="text-deadline-urgent mt-6 text-sm">
              Übermittlung fehlgeschlagen: {create.error.message}. Bitte erneut versuchen.
            </p>
          )}

          <ActionBar>
            {step > 1 ? (
              <SecondaryButton type="button" onClick={() => goStep((step - 1) as FormStep)} aria-label="Zurück">
                <ArrowLeft className="size-4" aria-hidden />
                <span className="max-sm:sr-only">Zurück</span>
              </SecondaryButton>
            ) : profile ? (
              <SecondaryButton type="button" onClick={() => setMode("analysis")}>
                Abbrechen
              </SecondaryButton>
            ) : null}
            <PrimaryButton type="submit" disabled={create.isPending}>
              {step < 3 ? "Weiter" : create.isPending ? "Wird übermittelt …" : "Profil analysieren"}
              {!create.isPending && <ArrowRight className="size-4" aria-hidden />}
            </PrimaryButton>
          </ActionBar>
        </form>

        <aside className="hidden lg:block" aria-label="Vorschau Planblatt">
          <div className="sticky top-32">
            <PlanSheet
              name={draft.name}
              location={draft.location}
              radiusKm={draft.searchRadiusKm}
              services={draft.services}
              sheet={step}
            />
            <p className="text-steel mt-3 font-mono text-[0.6875rem]">
              Vorschau · füllt sich mit Ihren Eingaben
            </p>
          </div>
        </aside>
      </div>
    </Frame>
  );
}

function Frame({ step, isEdit, children }: { step: number; isEdit?: boolean; children: React.ReactNode }) {
  return (
    <div className="bg-paper text-ink min-h-dvh">
      <TopBar step={step} editHref={isEdit ? "/opportunities" : undefined} />
      <main className="mx-auto max-w-[1320px] px-5 pt-5 pb-6 sm:pt-8 lg:px-10 lg:pt-12 lg:pb-20">{children}</main>
    </div>
  );
}
