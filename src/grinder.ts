import { generateKeyPair } from "./keys.js";
import { matchesPrefix } from "./matcher.js";
import type { StealthKeyPair } from "./types.js";

export interface GrindBatchResult {
  match: StealthKeyPair;
  attempts: number;
}

export function grindBatch(pattern: string, batchSize: number): GrindBatchResult | null {
  for (let i = 0; i < batchSize; i++) {
    const keyPair = generateKeyPair();
    if (matchesPrefix(keyPair.publicKeyHex, pattern)) {
      return { match: keyPair, attempts: i + 1 };
    }
  }
  return null;
}
