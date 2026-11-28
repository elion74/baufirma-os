import { closeDatabase, getDatabase } from "./client";
import { tenders } from "./schema";

const DAY = 24 * 60 * 60 * 1_000;
const now = new Date();

const demoTenders = [
  {
    publicationNumber: "DEMO-STRASSE-001",
    title: "Sanierung einer innerstädtischen Hauptverkehrsstraße",
    description: "Synthetische Demo-Ausschreibung für Straßen- und Tiefbauarbeiten.",
    buyerName: "Demo-Stadt Süd",
    cpvCodes: ["45233120", "45221220"],
    nutsCodes: ["DE111"],
    countryCode: "DE",
    deadline: new Date(now.getTime() + 30 * DAY),
    publishedAt: now,
    sourceUrl: "https://example.invalid/tenders/strasse-001",
    rawData: { source: "seed", synthetic: true },
  },
  {
    publicationNumber: "DEMO-SCHULE-002",
    title: "Energetische Sanierung eines Schulgebäudes",
    description: "Synthetische Demo-Ausschreibung für Hochbau und Gebäudesanierung.",
    buyerName: "Demo-Landkreis Mitte",
    cpvCodes: ["45214200", "45453100"],
    nutsCodes: ["DE212"],
    countryCode: "DE",
    deadline: new Date(now.getTime() + 45 * DAY),
    publishedAt: now,
    sourceUrl: "https://example.invalid/tenders/schule-002",
    rawData: { source: "seed", synthetic: true },
  },
  {
    publicationNumber: "DEMO-KANAL-003",
    title: "Erneuerung eines kommunalen Abwasserkanals",
    description: "Synthetische Demo-Ausschreibung für Kanal- und Tiefbauarbeiten.",
    buyerName: "Demo-Gemeinde Nord",
    cpvCodes: ["45232400", "45221250"],
    nutsCodes: ["DE600"],
    countryCode: "DE",
    deadline: new Date(now.getTime() + 21 * DAY),
    publishedAt: now,
    sourceUrl: "https://example.invalid/tenders/kanal-003",
    rawData: { source: "seed", synthetic: true },
  },
];

async function seed() {
  for (const tender of demoTenders) {
    await getDatabase()
      .insert(tenders)
      .values(tender)
      .onConflictDoUpdate({
        target: tenders.publicationNumber,
        set: { ...tender, updatedAt: now },
      });
  }

  console.log(`${demoTenders.length} synthetische Demo-Ausschreibungen gespeichert.`);
}

try {
  await seed();
} finally {
  await closeDatabase();
}
