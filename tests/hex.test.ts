import { describe, expect, it } from "vitest";

import { bytesToHex, hexToBytes } from "../src/hex.js";

describe("bytesToHex", () => {
  it("converts bytes to lowercase hex", () => {
    expect(bytesToHex(new Uint8Array([0xde, 0xad, 0xbe, 0xef]))).toBe("deadbeef");
  });

  it("handles zero bytes", () => {
    expect(bytesToHex(new Uint8Array([0x00, 0x01]))).toBe("0001");
  });

  it("handles empty input", () => {
    expect(bytesToHex(new Uint8Array([]))).toBe("");
  });
});

describe("hexToBytes", () => {
  it("converts hex to bytes", () => {
    expect(hexToBytes("deadbeef")).toEqual(new Uint8Array([0xde, 0xad, 0xbe, 0xef]));
  });

  it("strips 0x prefix", () => {
    expect(hexToBytes("0xdead")).toEqual(new Uint8Array([0xde, 0xad]));
  });

  it("throws on odd-length hex string", () => {
    expect(() => hexToBytes("abc")).toThrow("even length");
    expect(() => hexToBytes("0xabc")).toThrow("even length");
  });

  it("throws on invalid hex characters", () => {
    expect(() => hexToBytes("zzzz")).toThrow("invalid characters");
    expect(() => hexToBytes("0xgg")).toThrow("invalid characters");
  });

  it("handles empty hex string", () => {
    expect(hexToBytes("")).toEqual(new Uint8Array([]));
    expect(hexToBytes("0x")).toEqual(new Uint8Array([]));
  });
});
