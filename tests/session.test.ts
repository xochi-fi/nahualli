import { secp256k1 } from "@noble/curves/secp256k1";
import { describe, expect, it } from "vitest";
import { matchesPrefix } from "../src/matcher.js";
import { createGrindingSession } from "../src/session.js";
import type { GrindingSessionState, GrindingStatus } from "../src/types.js";

describe("createGrindingSession", () => {
  it("emits an initial idle snapshot on subscribe", () => {
    const session = createGrindingSession({ pattern: "a" });
    const states: GrindingSessionState[] = [];

    const unsubscribe = session.subscribe((state) => states.push(state));
    unsubscribe();

    expect(states).toEqual([
      {
        status: "idle",
        error: null,
        attemptsPerSecond: 0,
        totalAttempts: 0,
        elapsedMs: 0,
        result: null,
      },
    ]);
  });

  it("moves to stopped when stopped before start", () => {
    const session = createGrindingSession({ pattern: "a" });
    const states: GrindingSessionState[] = [];

    session.subscribe((state) => states.push(state));
    session.stop();

    expect(states.at(-1)?.status).toBe("stopped");
  });

  it("rejects invalid patterns", () => {
    expect(() => createGrindingSession({ pattern: "xyz" })).toThrow("invalid hex");
  });

  it("rejects invalid worker counts", () => {
    expect(() => createGrindingSession({ pattern: "a", workers: 0 })).toThrow("positive integer");
    expect(() => createGrindingSession({ pattern: "a", workers: -1 })).toThrow("positive integer");
    expect(() => createGrindingSession({ pattern: "a", workers: 1.5 })).toThrow("positive integer");
  });

  it("getState returns current state without subscribing", async () => {
    const session = createGrindingSession({ pattern: "a" });
    expect(session.getState().status).toBe("idle");

    await session.start();
    expect(session.getState().status).toBe("found");
    expect(session.getState().result).not.toBeNull();
  });

  it("snapshot isolates key buffers between subscribers", async () => {
    const session = createGrindingSession({ pattern: "a" });
    const statesA: GrindingSessionState[] = [];
    const statesB: GrindingSessionState[] = [];

    session.subscribe((s) => statesA.push(s));
    session.subscribe((s) => statesB.push(s));
    await session.start();

    const resultA = statesA.at(-1)?.result;
    const resultB = statesB.at(-1)?.result;
    expect(resultA).not.toBeNull();
    expect(resultB).not.toBeNull();

    if (!resultA || !resultB) throw new Error("unreachable");

    // Different buffer instances
    expect(resultA.spendingKey.privateKey.buffer).not.toBe(resultB.spendingKey.privateKey.buffer);

    // Mutating one does not affect the other
    resultA.spendingKey.privateKey[0] = 0xff;
    expect(resultB.spendingKey.privateKey[0]).not.toBe(0xff);
  });

  it("subscriber error does not break other subscribers", async () => {
    const session = createGrindingSession({ pattern: "a" });
    const states: GrindingSessionState[] = [];

    session.subscribe(() => {
      throw new Error("bad subscriber");
    });
    session.subscribe((s) => states.push(s));
    await session.start();

    expect(states.length).toBeGreaterThan(0);
    expect(states.at(-1)?.status).toBe("found");
  });

  it("finds a match on main thread (no Worker support)", async () => {
    // In Node.js test environment, Worker is not available,
    // so this exercises the main-thread fallback
    const session = createGrindingSession({ pattern: "a" });
    const states: GrindingSessionState[] = [];

    session.subscribe((state) => states.push(state));
    await session.start();

    const final = states.at(-1);
    expect(final?.status).toBe("found");
    expect(final?.result).not.toBeNull();
    expect(final?.result?.matchedPattern).toBe("a");
    expect(final?.result?.spendingKey.publicKey.length).toBe(33);
    expect(final?.result?.viewingKey.publicKey.length).toBe(33);
    expect(final?.totalAttempts).toBeGreaterThan(0);
  });

  it("result is cryptographically valid and matches pattern", async () => {
    const pattern = "ab";
    const session = createGrindingSession({ pattern });
    await session.start();

    const { result } = session.getState();
    if (!result) throw new Error("unreachable");

    // spending key: private recovers public
    const recoveredSpending = secp256k1.getPublicKey(result.spendingKey.privateKey, true);
    expect(result.spendingKey.publicKey).toEqual(recoveredSpending);

    // viewing key: private recovers public
    const recoveredViewing = secp256k1.getPublicKey(result.viewingKey.privateKey, true);
    expect(result.viewingKey.publicKey).toEqual(recoveredViewing);

    // spending key actually matches the requested pattern
    expect(matchesPrefix(result.spendingKey.publicKeyHex, pattern)).toBe(true);

    // spending and viewing keys are independent
    expect(result.spendingKey.publicKeyHex).not.toBe(result.viewingKey.publicKeyHex);
  });

  it("state transitions follow idle -> running -> found", async () => {
    const session = createGrindingSession({ pattern: "a" });
    const statuses: GrindingStatus[] = [];

    session.subscribe((s) => {
      if (statuses.at(-1) !== s.status) {
        statuses.push(s.status);
      }
    });
    await session.start();

    expect(statuses[0]).toBe("idle");
    expect(statuses[1]).toBe("running");
    expect(statuses.at(-1)).toBe("found");
  });

  it("stop during active grinding moves to stopped", async () => {
    // Use a long pattern so grinding doesn't finish instantly
    const session = createGrindingSession({ pattern: "abcdef" });
    const statuses: GrindingStatus[] = [];

    session.subscribe((s) => {
      if (statuses.at(-1) !== s.status) {
        statuses.push(s.status);
      }
      // Stop as soon as we see it running
      if (s.status === "running") {
        session.stop();
      }
    });
    await session.start();

    expect(statuses).toContain("running");
    expect(statuses.at(-1)).toBe("stopped");
  });

  it("can be restarted after stop", async () => {
    const session = createGrindingSession({ pattern: "a" });

    // First run: stop immediately
    const unsub = session.subscribe((s) => {
      if (s.status === "running") session.stop();
    });
    await session.start();
    expect(session.getState().status).toBe("stopped");
    unsub();

    // Second run: let it find a match
    await session.start();
    expect(session.getState().status).toBe("found");
    expect(session.getState().result).not.toBeNull();
  });
});
