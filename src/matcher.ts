import { DEFAULT_WORKERS, OPS_PER_SECOND_ESTIMATE } from "./constants.js";
import type { GrindDifficulty } from "./types.js";

const HEX_RE = /^[0-9a-fA-F]+$/;

export function validatePattern(pattern: string): string {
  if (pattern.length === 0) {
    throw new Error("Pattern must not be empty");
  }

  const clean = pattern.startsWith("0x") ? pattern.slice(2) : pattern;

  if (clean.length === 0) {
    throw new Error("Pattern must contain at least one hex character");
  }

  if (!HEX_RE.test(clean)) {
    throw new Error(`Pattern contains invalid hex characters: "${clean}"`);
  }

  return clean.toLowerCase();
}

export function matchesPrefix(publicKeyHex: string, pattern: string): boolean {
  // Skip the 02/03 parity prefix byte (2 hex chars)
  const xCoordHex = publicKeyHex.slice(2);
  return xCoordHex.startsWith(pattern);
}

export function estimateGrindTime(
  patternLength: number,
  workers: number = DEFAULT_WORKERS,
): GrindDifficulty {
  const expectedAttempts = 16 ** patternLength;
  const opsPerSecond = OPS_PER_SECOND_ESTIMATE * workers;
  const expectedSeconds = expectedAttempts / opsPerSecond;

  let difficulty: GrindDifficulty["difficulty"];
  if (expectedSeconds < 1) {
    difficulty = "instant";
  } else if (expectedSeconds < 60) {
    difficulty = "seconds";
  } else if (expectedSeconds < 3600) {
    difficulty = "minutes";
  } else if (expectedSeconds < 86400) {
    difficulty = "hours";
  } else {
    difficulty = "impractical";
  }

  return { expectedAttempts, expectedSeconds, difficulty };
}
