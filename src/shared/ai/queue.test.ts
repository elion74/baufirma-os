import { describe, expect, it } from "vitest";
import { TaskQueue } from "./queue";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

describe("TaskQueue", () => {
  it("begrenzt die Parallelität", async () => {
    const queue = new TaskQueue(2);
    let running = 0;
    let peak = 0;
    const gates = Array.from({ length: 5 }, deferred);
    const all = gates.map((gate) =>
      queue.run(async () => {
        running += 1;
        peak = Math.max(peak, running);
        await gate.promise;
        running -= 1;
      }),
    );
    await tick();
    expect(queue.active).toBe(2);
    expect(queue.pending).toBe(3);
    gates.forEach((gate) => gate.resolve());
    await Promise.all(all);
    expect(peak).toBe(2);
    expect(queue.active).toBe(0);
    expect(queue.pending).toBe(0);
  });

  it("startet hohe Priorität vor niedriger, sonst FIFO", async () => {
    const queue = new TaskQueue(1);
    const order: string[] = [];
    const blocker = deferred();
    const first = queue.run(() => blocker.promise);
    const tasks = [
      queue.run(async () => void order.push("low-1"), "low"),
      queue.run(async () => void order.push("low-2"), "low"),
      queue.run(async () => void order.push("high-1"), "high"),
    ];
    blocker.resolve();
    await Promise.all([first, ...tasks]);
    expect(order).toEqual(["high-1", "low-1", "low-2"]);
  });

  it("gibt Fehler an den Aufrufer weiter und läuft danach weiter", async () => {
    const queue = new TaskQueue(1);
    await expect(queue.run(async () => Promise.reject(new Error("kaputt")))).rejects.toThrow("kaputt");
    await expect(queue.run(async () => 42)).resolves.toBe(42);
  });
});
