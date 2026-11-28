import { describe, expect, it } from "vitest";
import { formatWait, RateLimiter } from "./rate-limit";

describe("RateLimiter", () => {
  it("allows up to max hits per window and key", () => {
    const limiter = new RateLimiter(2, 60_000);

    expect(limiter.take("a", 0)).toBe(0);
    expect(limiter.take("a", 1_000)).toBe(0);
    expect(limiter.take("a", 2_000)).toBe(58_000);
    expect(limiter.take("b", 2_000)).toBe(0);
  });

  it("frees capacity once old hits leave the window", () => {
    const limiter = new RateLimiter(1, 60_000);

    expect(limiter.take("a", 0)).toBe(0);
    expect(limiter.take("a", 59_999)).toBeGreaterThan(0);
    expect(limiter.take("a", 60_001)).toBe(0);
  });
});

describe("formatWait", () => {
  it("rounds up to whole minutes", () => {
    expect(formatWait(10_000)).toBe("einer Minute");
    expect(formatWait(150_000)).toBe("3 Minuten");
  });
});
