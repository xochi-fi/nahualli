import { secp256k1 } from "@noble/curves/secp256k1";
import { describe, expect, it } from "vitest";

import { generateRandomKeys } from "../src/generate.js";

describe("generateRandomKeys", () => {
  it("returns valid spending and viewing key pairs", () => {
    const result = generateRandomKeys();

    expect(result.spendingKey.privateKey.length).toBe(32);
    expect(result.spendingKey.publicKey.length).toBe(33);
    expect(result.viewingKey.privateKey.length).toBe(32);
    expect(result.viewingKey.publicKey.length).toBe(33);
  });

  it("spending and viewing keys are different", () => {
    const result = generateRandomKeys();
    expect(result.spendingKey.publicKeyHex).not.toBe(result.viewingKey.publicKeyHex);
  });

  it("has no matched pattern and zero attempts", () => {
    const result = generateRandomKeys();
    expect(result.matchedPattern).toBeNull();
    expect(result.attempts).toBe(0);
  });

  it("keys are valid secp256k1", () => {
    const result = generateRandomKeys();
    const recoveredSpending = secp256k1.getPublicKey(result.spendingKey.privateKey, true);
    const recoveredViewing = secp256k1.getPublicKey(result.viewingKey.privateKey, true);
    expect(result.spendingKey.publicKey).toEqual(recoveredSpending);
    expect(result.viewingKey.publicKey).toEqual(recoveredViewing);
  });
});
