import { generateKeyPair } from "./keys.js";
import type { StealthKeyResult } from "./types.js";

export function generateRandomKeys(): StealthKeyResult {
  return {
    spendingKey: generateKeyPair(),
    viewingKey: generateKeyPair(),
    matchedPattern: null,
    attempts: 0,
  };
}
