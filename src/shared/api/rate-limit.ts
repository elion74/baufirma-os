/**
 * Einfaches In-Memory-Rate-Limit (Sliding Window) für kostenpflichtige Aktionen.
 * Reicht für genau eine App-Instanz (Docker Compose auf dem VPS); bei mehreren
 * Instanzen müsste es in die Datenbank oder nach Redis.
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** Zählt einen Treffer für `key`. Liefert die Wartezeit in ms, falls das Limit erreicht ist, sonst 0. */
  take(key: string, now = Date.now()): number {
    const recent = (this.hits.get(key) ?? []).filter((at) => at > now - this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return recent[0]! + this.windowMs - now;
    }

    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) {
      this.prune(now);
    }
    return 0;
  }

  private prune(now: number): void {
    for (const [key, times] of this.hits) {
      if (!times.some((at) => at > now - this.windowMs)) {
        this.hits.delete(key);
      }
    }
  }
}

export function formatWait(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  return minutes <= 1 ? "einer Minute" : `${minutes} Minuten`;
}
