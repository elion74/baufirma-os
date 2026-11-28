/**
 * Prozessweite Warteschlange mit begrenzter Parallelität und zwei Prioritäten.
 *
 * `high` (interaktiv: KI-Profil, Anschreiben) wird vor `low` (Hintergrund: Matching) gestartet, innerhalb einer
 * Priorität gilt FIFO. Reicht für genau eine App-Instanz (Docker Compose auf dem VPS).
 */
export type QueuePriority = "high" | "low";

type Task<T> = {
  run: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
};

export class TaskQueue {
  private readonly waiting: Record<QueuePriority, Task<unknown>[]> = { high: [], low: [] };
  private running = 0;

  constructor(private concurrency: number) {
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new Error("concurrency muss eine positive ganze Zahl sein");
    }
  }

  /** wartende Aufgaben (ohne laufende) */
  get pending(): number {
    return this.waiting.high.length + this.waiting.low.length;
  }

  get active(): number {
    return this.running;
  }

  setConcurrency(concurrency: number): void {
    this.concurrency = Math.max(1, Math.floor(concurrency));
    this.drain();
  }

  run<T>(fn: () => Promise<T>, priority: QueuePriority = "low"): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.waiting[priority].push({ run: fn, resolve, reject } as Task<unknown>);
      this.drain();
    });
  }

  private drain(): void {
    while (this.running < this.concurrency) {
      const task = this.waiting.high.shift() ?? this.waiting.low.shift();
      if (!task) return;
      this.running += 1;
      void Promise.resolve()
        .then(task.run)
        .then(task.resolve, task.reject)
        .finally(() => {
          this.running -= 1;
          this.drain();
        });
    }
  }
}
