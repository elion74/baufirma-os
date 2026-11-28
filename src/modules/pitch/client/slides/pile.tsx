import { MATCHES, PILE } from "../cards";

/** Stapel aus Ausschreibungs-Karten in Endposition (Folie 02 Ende = Folie 03 Anfang). */
export function Pile({ withScores = false }: { withScores?: boolean }) {
  return (
    <>
      {PILE.map((c) => (
        <div
          key={c.id}
          className={`p-card pc${c.rank >= 0 ? " pc-match" : " pc-rest"}`}
          data-i={c.id}
          data-rank={c.rank}
          style={{ transform: `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) rotate(${c.rot.toFixed(2)}deg)` }}
        >
          <span className="c-cpv p-mono">CPV {c.cpv}</span>
          <span className="c-title">{c.title}</span>
          <span className="c-meta">{withScores && c.rank >= 0 ? MATCHES[c.rank].due : c.meta}</span>
          {withScores && c.rank >= 0 && (
            <span className="pc-score" style={{ position: "absolute", right: 30, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 22, opacity: 0 }}>
              <span style={{ width: 180, height: 4, borderRadius: 4, background: "rgba(236,235,231,0.12)", overflow: "hidden" }}>
                <span
                  className="pc-bar"
                  style={{ display: "block", height: "100%", width: `${MATCHES[c.rank].score}%`, background: MATCHES[c.rank].score >= 80 ? "var(--p-accent)" : "var(--p-chalk)", transformOrigin: "0 50%" }}
                />
              </span>
              <span
                className="pc-num p-num"
                data-v={MATCHES[c.rank].score}
                style={{ fontSize: 48, fontWeight: 600, letterSpacing: "-0.02em", width: 72, textAlign: "right", color: MATCHES[c.rank].score >= 80 ? "var(--p-accent)" : "var(--p-chalk)" }}
              >
                {MATCHES[c.rank].score}
              </span>
            </span>
          )}
        </div>
      ))}
    </>
  );
}
