import { describe, expect, it } from "vitest";

import { grindBatch } from "../src/grinder.js";
import { matchesPrefix } from "../src/matcher.js";

describe("grindBatch", () => {
  it("finds a 1-char prefix match within a batch", () => {
    // 1/16 probability per attempt, 1000 attempts -> virtually guaranteed
    const result = grindBatch("a", 1000);

    if (!result) throw new Error("unreachable");
    expect(result.match.publicKey.length).toBe(33);
    expect(matchesPrefix(result.match.publicKeyHex, "a")).toBe(true);
    expect(result.attempts).toBeGreaterThan(0);
    expect(result.attempts).toBeLessThanOrEqual(1000);
  });

  it("finds a 2-char prefix match within a large batch", () => {
    // 1/256 probability, 5000 attempts should be enough
    const result = grindBatch("ff", 5000);

    if (!result) throw new Error("unreachable");
    expect(matchesPrefix(result.match.publicKeyHex, "ff")).toBe(true);
  });

  it("returns null when no match in batch", () => {
    // 12-char prefix is statistically impossible in 10 attempts
    const result = grindBatch("deadbeefcafe", 10);
    expect(result).toBeNull();
  });
});
