import Link from "next/link";

/** Platzhalter-Landing – wird durch die Story (WP5b) ersetzt. Legt KEINE Session an. */
export default function Home() {
  return (
    <main className="dark bg-night text-chalk bg-plan-grid-dark flex min-h-dvh flex-col justify-between p-6 md:p-12">
      <header className="label-mono text-[#9aa2a9]">Foresight · Bau- und Infrastruktur-Intelligence</header>
      <section className="max-w-3xl">
        <p className="label-mono text-mark mb-4">01 — Jede Baustelle beginnt als Linie</p>
        <h1 className="font-display text-5xl leading-[0.95] font-semibold md:text-7xl">
          Ausschreibungen sehen, bevor der Bagger kommt.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-[#c9c5bb]">
          Foresight liest öffentliche Bekanntmachungen aus TED, bewertet sie für Ihr Unternehmen und führt die besten
          Chancen in Ihre Akquise.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/join"
            className="bg-mark inline-flex h-12 items-center px-6 font-medium text-white transition-colors hover:bg-[#c4106b]"
          >
            Unternehmen analysieren
          </Link>
          <Link
            href="/present"
            className="inline-flex h-12 items-center border border-[#3a3f44] px-6 font-medium hover:border-[#6b747c]"
          >
            Präsentationsmodus
          </Link>
        </div>
      </section>
      <footer className="label-mono text-[#6b747c]">foresight.maximwerner.de</footer>
    </main>
  );
}
