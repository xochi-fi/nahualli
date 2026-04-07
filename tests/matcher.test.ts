import { describe, expect, it } from "vitest";

import { estimateGrindTime, matchesPrefix, validatePattern } from "../src/matcher.js";

describe("validatePattern", () => {
  it("accepts valid hex", () => {
    expect(validatePattern("dead")).toBe("dead");
    expect(validatePattern("DEAD")).toBe("dead");
    expect(validatePattern("0xbeef")).toBe("beef");
  });

  it("rejects empty pattern", () => {
    expect(() => validatePattern("")).toThrow("must not be empty");
  });

  it("rejects bare 0x", () => {
    expect(() => validatePattern("0x")).toThrow("at least one hex character");
  });

  it("rejects non-hex characters", () => {
    expect(() => validatePattern("xyz")).toThrow("invalid hex");
  });
});

describe("matchesPrefix", () => {
  it("matches X coordinate prefix ignoring parity byte", () => {
    // pubKeyHex = "02dead..." -> X coordinate starts with "dead"
    expect(matchesPrefix("02deadbeef1234567890", "dead")).toBe(true);
    expect(matchesPrefix("03deadbeef1234567890", "dead")).toBe(true);
  });

  it("does not match when prefix differs", () => {
    expect(matchesPrefix("02beef1234567890abcd", "dead")).toBe(false);
  });

  it("handles single char prefix", () => {
    expect(matchesPrefix("02a1234567890abcdef0", "a")).toBe(true);
    expect(matchesPrefix("02b1234567890abcdef0", "a")).toBe(false);
  });
});

describe("estimateGrindTime", () => {
  it("returns instant for 1 char", () => {
    const est = estimateGrindTime(1, 8);
    expect(est.difficulty).toBe("instant");
    expect(est.expectedAttempts).toBe(16);
  });

  it("returns seconds for 5 chars with 4 workers", () => {
    const est = estimateGrindTime(5, 4);
    expect(est.difficulty).toBe("seconds");
    expect(est.expectedAttempts).toBe(1048576);
  });

  it("returns minutes for 6 chars", () => {
    const est = estimateGrindTime(6, 8);
    expect(est.difficulty).toBe("minutes");
  });

  it("returns impractical for very long patterns", () => {
    const est = estimateGrindTime(12, 4);
    expect(est.difficulty).toBe("impractical");
  });
});
