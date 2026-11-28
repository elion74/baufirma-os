"use client";

import { ArrowRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/modules/auth/client/use-session";
import { COMPANY_PRESETS, clampRadius } from "@/modules/company/client/presets";
import {
  draftToInput,
  presetToInput,
  useCompanyDraft,
  useCompanyMutations,
  useCompanyProfile,
} from "@/modules/company/client/use-onboarding";
import type { CompanyInput, CompanyUpdate } from "@/shared/view-models";
import { pipelineStarted, startPipeline } from "@/shared/api/live/pipeline";
import { ActionBar, PrimaryButton, SecondaryButton, Shell, Spinner, focusField } from "./chrome";
import { StepAnalysis } from "./step-analysis";
import { StepCompany, type Choice } from "./step-company";
import { StepReview } from "./step-review";

const OVERVIEW = "/overview";

export function OnboardingFlow() {
  const router = useRouter();
  const isEdit = useSearchParams().get("edit") === "1";

  const session = useSession();
  const active = session.data?.status === "active";
  const company = useCompanyProfile(active);
  const { create, update } = useCompanyMutations();
  const { draft, errors, patch, check } = useCompanyDraft();

  const [choice, setChoice] = useState<Choice>("own");
  const [choiceError, setChoiceError] = useState(false);
  /** Nutzer will neu erfassen, obwohl schon ein Profil existiert */
  const [forceForm, setForceForm] = useState(false);
  /** Nach fehlgeschlagener Analyse mit den eigenen Angaben weiter */
  const [continueWithInput, setContinueWithInput] = useState(false);
  /** Zeitpunkt des letzten Anlegens – ältere Profildaten werden bis zum Refetch ignoriert */
  const [submittedAt, setSubmittedAt] = useState(0);
  const [origin, setOrigin] = useState<"form" | "retry">("form");

  // Keine Session → /join
  useEffect(() => {
    const s = session.data?.status;
    if (s === "none" || s === "limit_reached") router.replace("/join");
  }, [session.data?.status, router]);

  const fresh = company.dataUpdatedAt >= submittedAt;
  const profile = fresh ? (company.data ?? null) : null;
  const status = profile?.profileStatus;
  const busy = status === "pending" || status === "running";
  const awaitingNew = submittedAt > 0 && !fresh;

  type View = "loading" | "error" | "form" | "analysis" | "review" | "edit" | "leave";
  const view: View =
    session.isError || company.isError
      ? "error"
      : !session.data || (active && company.isPending)
        ? "loading"
        : forceForm
          ? "form"
          : create.isPending
            ? origin === "retry" ? "analysis" : "form"
          : awaitingNew
            ? "analysis"
            : !profile
              ? "form"
              : isEdit
                ? "edit"
                : busy
                  ? "analysis"
                  : profile.confirmed
                    ? "leave"
                    : status === "failed" && !continueWithInput
                      ? "analysis"
                      : "review";

  // Bestätigtes Profil ohne Bearbeitungswunsch → Übersicht
  useEffect(() => {
    if (view === "leave") router.replace(OVERVIEW);
  }, [view, router]);

  const startCreate = (input: CompanyInput, from: "form" | "retry") => {
    setOrigin(from);
    // Vor dem Absenden stempeln: die Invalidierung lädt das Profil noch vor `onSuccess` neu.
    const at = Date.now();
    create.mutate(input, {
      onSuccess: () => {
        setSubmittedAt(at);
        setForceForm(false);
        setContinueWithInput(false);
        window.scrollTo({ top: 0 });
      },
    });
  };

  const analyse = () => {
    if (!choice) {
      setChoiceError(true);
      focusField("company-choice");
      return;
    }
    if (choice === "own") {
      const bad = check();
      if (bad) {
        focusField(bad === "services" ? "services-group" : bad);
        return;
      }
      startCreate(draftToInput(draft), "form");
      return;
    }
    const preset = COMPANY_PRESETS.find((p) => p.key === choice);
    if (preset) startCreate(presetToInput(preset), "form");
  };

  const retry = () => {
    if (!profile) return;
    startCreate({
      name: profile.name,
      website: profile.website,
      location: profile.location.label,
      services: profile.services,
      searchRadiusKm: clampRadius(profile.searchRadiusKm),
      point: profile.location.point,
    }, "retry");
  };

  const save = (u: CompanyUpdate) =>
    update.mutate(u, {
      onSuccess: (saved) => {
        // Erststart: nach der Bestätigung laufen Import und KI-Bewertung automatisch an (Fortschritt in der Übersicht)
        if (u.confirmed && !pipelineStarted(saved.companyId)) void startPipeline(saved.companyId).catch(() => {});
        router.push(OVERVIEW);
      },
    });

  if (view === "error") {
    return (
      <Shell step={null}>
        <div className="my-auto pb-24" role="alert">
          <h1 className="text-xl font-semibold tracking-[-0.01em]">Keine Verbindung zum Server</h1>
          <p className="text-muted-foreground mt-2 text-[0.9375rem]">Bitte versuchen Sie es in einem Moment noch einmal.</p>
          <PrimaryButton
            type="button"
            className="mt-6"
            onClick={() => (session.isError ? session.refetch() : company.refetch())}
          >
            Erneut versuchen
          </PrimaryButton>
        </div>
      </Shell>
    );
  }

  if (view === "loading" || view === "leave") {
    return (
      <Shell step={null}>
        <div className="text-muted-foreground my-auto flex items-center justify-center gap-3 pb-24 text-[0.9375rem]" aria-busy="true" aria-live="polite">
          <Spinner />
          {view === "leave" ? "Weiter zur Übersicht …" : "Wird geladen …"}
        </div>
      </Shell>
    );
  }

  const backHref = isEdit && profile?.confirmed ? OVERVIEW : undefined;
  const step = view === "form" ? 1 : view === "analysis" ? 2 : view === "review" ? 3 : null;

  return (
    <Shell step={backHref ? null : step} backHref={backHref}>
      <div
        key={view}
        className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 flex flex-1 flex-col duration-200"
      >
        {view === "form" && (
          <form
            noValidate
            className="flex flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              analyse();
            }}
          >
            <StepCompany
              choice={choice}
              onChoice={(c) => {
                setChoice(c);
                setChoiceError(false);
              }}
              draft={draft}
              errors={errors}
              patch={patch}
              choiceError={choiceError}
            />
            {create.isError && (
              <p role="alert" className="text-danger mt-6 text-[0.8125rem]">
                Das hat nicht geklappt: {create.error.message}. Bitte versuchen Sie es erneut.
              </p>
            )}
            <ActionBar
              primary={
                <PrimaryButton type="submit" disabled={create.isPending}>
                  {create.isPending ? "Wird gesendet …" : "Analysieren"}
                  {!create.isPending && <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />}
                </PrimaryButton>
              }
              secondary={
                profile ? (
                  <SecondaryButton type="button" onClick={() => setForceForm(false)}>
                    Abbrechen
                  </SecondaryButton>
                ) : undefined
              }
            />
          </form>
        )}

        {view === "analysis" && (
          <StepAnalysis
            profile={profile}
            onContinue={() => setContinueWithInput(true)}
            onRetry={retry}
            retrying={create.isPending}
          />
        )}

        {(view === "review" || view === "edit") && profile && (
          <StepReview
            key={`${profile.companyId}:${profile.profileStatus}`}
            profile={profile}
            mode={view === "edit" ? "edit" : "confirm"}
            onSubmit={save}
            submitting={update.isPending || update.isSuccess}
            error={update.isError ? "Speichern fehlgeschlagen. Bitte versuchen Sie es erneut." : null}
            onSecondary={() => {
              if (view === "edit") router.push(OVERVIEW);
              else {
                setChoice(null);
                setForceForm(true);
                window.scrollTo({ top: 0 });
              }
            }}
          />
        )}
      </div>
    </Shell>
  );
}
