"use client";

/** Lab: OpportunityMap isoliert testen (nur Entwicklung). Fixtures NUR hier importieren. */
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { TENDERS } from "@/shared/api/mock/fixtures";
import type { CompanyProfile, GeoPoint, Match } from "@/shared/view-models";

const OpportunityMap = dynamic(() => import("@/modules/opportunities/client/map"), { ssr: false });

const HQ: GeoPoint = { lat: 49.0134, lng: 12.1016 };

const COMPANY: CompanyProfile = {
  companyId: "lab-company",
  name: "Oberpfälzer Tief- und Straßenbau GmbH (Demo)",
  website: null,
  location: { label: "Regensburg", point: HQ },
  locations: [],
  services: ["Straßenbau", "Kanalbau", "Erdarbeiten", "Brückenbau"],
  specializations: [],
  searchRadiusKm: 80,
  profileStatus: "done",
  profileError: null,
  confirmed: true,
  updatedAt: new Date().toISOString(),
};

const SCORES = [92, 86, 78, 71, 64, 58, 95, 47, 41, 35, 30, 66, 82, 53, null, 74];

function km(a: GeoPoint, b: GeoPoint): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function buildMatches(): Match[] {
  return TENDERS.map((t, i) => {
    const score = SCORES[i % SCORES.length];
    return {
      id: `m-${t.id}`,
      tenderId: t.id,
      tender: t,
      score,
      scoreBreakdown: null,
      reasoning: null,
      risks: [],
      recommendation: score === null ? null : score >= 75 ? "pursue" : score >= 50 ? "review" : "skip",
      distanceKm: t.point ? Math.round(km(HQ, t.point) * 10) / 10 : null,
      status: score === null ? "failed" : "scored",
      opportunityId: null,
    };
  });
}

export default function MapLabPage() {
  const matches = useMemo(() => buildMatches(), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [mode, setMode] = useState<"auto" | "2d" | "3d">("auto");

  return (
    <main className="fixed inset-0 flex flex-col bg-paper">
      <header className="flex h-10 items-center gap-3 border-b border-rule px-3 font-mono text-[0.7rem] text-steel">
        <span className="text-ink">LAB · OpportunityMap</span>
        <label className="flex items-center gap-1">
          mode
          <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="bg-transparent text-ink">
            <option value="auto">auto</option>
            <option value="2d">2d</option>
            <option value="3d">3d</option>
          </select>
        </label>
        <span className="hidden sm:inline">sel: {selectedId ?? "–"}</span>
        {opened && <span className="text-mark-ink">geöffnet: {opened}</span>}
        <button type="button" className="ml-auto text-ink underline" onClick={() => setSelectedId(matches[0].id)}>
          Auswahl {matches[0].id}
        </button>
      </header>
      <div className="relative min-h-0 flex-1">
        <OpportunityMap
          key={mode}
          matches={matches}
          company={COMPANY}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpen={setOpened}
          mode={mode}
        />
      </div>
    </main>
  );
}
