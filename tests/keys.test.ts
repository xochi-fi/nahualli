import { secp256k1 } from "@noble/curves/secp256k1";
import { describe, expect, it } from "vitest";

import { generateKeyPair, keyPairFromPrivate } from "../src/keys.js";

describe("generateKeyPair", () => {
  it("produces a valid compressed secp256k1 key pair", () => {
    const kp = generateKeyPair();

    expect(kp.privateKey).toBeInstanceOf(Uint8Array);
    expect(kp.privateKey.length).toBe(32);
    expect(kp.publicKey).toBeInstanceOf(Uint8Array);
    expect(kp.publicKey.length).toBe(33);

    // Compressed pubkey starts with 02 or 03
    expect([0x02, 0x03]).toContain(kp.publicKey[0]);
  });

  it("publicKeyHex matches the public key bytes", () => {
    const kp = generateKeyPair();
    const expectedHex = Array.from(kp.publicKey)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    expect(kp.publicKeyHex).toBe(expectedHex);
  });

  it("private key can recover the public key", () => {
    const kp = generateKeyPair();
    const recovered = secp256k1.getPublicKey(kp.privateKey, true);
    expect(kp.publicKey).toEqual(recovered);
  });
});

describe("keyPairFromPrivate", () => {
  it("derives correct public key from private key", () => {
    const original = generateKeyPair();
    const recovered = keyPairFromPrivate(original.privateKey);
    expect(recovered.publicKey).toEqual(original.publicKey);
    expect(recovered.publicKeyHex).toBe(original.publicKeyHex);
  });
});
