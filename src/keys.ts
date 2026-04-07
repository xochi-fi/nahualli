import { secp256k1 } from "@noble/curves/secp256k1";
import { bytesToHex } from "./hex.js";
import type { StealthKeyPair } from "./types.js";

export function generateKeyPair(): StealthKeyPair {
  const privateKey = secp256k1.utils.randomPrivateKey();
  const publicKey = secp256k1.getPublicKey(privateKey, true);
  return {
    privateKey,
    publicKey,
    publicKeyHex: bytesToHex(publicKey),
  };
}

export function keyPairFromPrivate(privateKey: Uint8Array): StealthKeyPair {
  const publicKey = secp256k1.getPublicKey(privateKey, true);
  return {
    privateKey,
    publicKey,
    publicKeyHex: bytesToHex(publicKey),
  };
}
