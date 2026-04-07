import { DEFAULT_WORKERS } from "./constants.js";
import { grindBatch } from "./grinder.js";
import { generateKeyPair } from "./keys.js";
import { validatePattern } from "./matcher.js";
import type {
  CreateGrindingSessionInput,
  GrindingSession,
  GrindingSessionState,
  StealthKeyPair,
} from "./types.js";
import { createWorkerPool, type WorkerPool } from "./worker-pool.js";

interface SessionRuntime {
  listeners: Set<(state: GrindingSessionState) => void>;
  state: GrindingSessionState;
  pattern: string;
  workerCount: number;
  pool: WorkerPool | null;
  stopRequested: boolean;
  startedAt: number | null;
  totalAttempts: number;
}

function initialState(): GrindingSessionState {
  return {
    status: "idle",
    error: null,
    attemptsPerSecond: 0,
    totalAttempts: 0,
    elapsedMs: 0,
    result: null,
  };
}

function cloneKeyPair(kp: StealthKeyPair): StealthKeyPair {
  return {
    privateKey: new Uint8Array(kp.privateKey),
    publicKey: new Uint8Array(kp.publicKey),
    publicKeyHex: kp.publicKeyHex,
  };
}

function snapshot(state: GrindingSessionState): GrindingSessionState {
  return {
    ...state,
    result: state.result
      ? {
          spendingKey: cloneKeyPair(state.result.spendingKey),
          viewingKey: cloneKeyPair(state.result.viewingKey),
          matchedPattern: state.result.matchedPattern,
          attempts: state.result.attempts,
        }
      : null,
  };
}

function notify(runtime: SessionRuntime): void {
  for (const listener of runtime.listeners) {
    try {
      listener(snapshot(runtime.state));
    } catch {
      // Subscriber errors must not break notification of other listeners
    }
  }
}

function setState(runtime: SessionRuntime, partial: Partial<GrindingSessionState>): void {
  runtime.state = { ...runtime.state, ...partial };
  notify(runtime);
}

function updateMetrics(runtime: SessionRuntime): void {
  if (runtime.startedAt === null) return;

  const elapsedMs = performance.now() - runtime.startedAt;
  const elapsedSeconds = elapsedMs / 1000;
  setState(runtime, {
    elapsedMs,
    totalAttempts: runtime.totalAttempts,
    attemptsPerSecond: elapsedSeconds > 0 ? runtime.totalAttempts / elapsedSeconds : 0,
  });
}

function foundResult(runtime: SessionRuntime, match: StealthKeyPair, attempts: number): void {
  runtime.totalAttempts = attempts;
  const viewingKey = generateKeyPair();

  setState(runtime, {
    status: "found",
    totalAttempts: attempts,
    elapsedMs: runtime.startedAt !== null ? performance.now() - runtime.startedAt : 0,
    result: {
      spendingKey: match,
      viewingKey,
      matchedPattern: runtime.pattern,
      attempts,
    },
  });
}

function hasWorkerSupport(): boolean {
  return typeof Worker !== "undefined";
}

async function runWithWorkers(runtime: SessionRuntime): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    runtime.pool = createWorkerPool(runtime.workerCount, {
      onProgress(attempts) {
        runtime.totalAttempts += attempts;
        updateMetrics(runtime);
      },
      onResult(match, attempts) {
        foundResult(runtime, match, attempts);
        resolve();
      },
      onError(message) {
        setState(runtime, { status: "error", error: message });
        reject(new Error(message));
      },
    });

    runtime.pool.start(runtime.pattern);
  });
}

async function runMainThread(runtime: SessionRuntime): Promise<void> {
  const batchSize = 1000;

  while (!runtime.stopRequested) {
    const result = grindBatch(runtime.pattern, batchSize);
    if (result !== null) {
      foundResult(runtime, result.match, runtime.totalAttempts + result.attempts);
      return;
    }

    runtime.totalAttempts += batchSize;
    updateMetrics(runtime);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

export function createGrindingSession(input: CreateGrindingSessionInput): GrindingSession {
  const pattern = validatePattern(input.pattern);
  const workerCount =
    input.workers ??
    (typeof navigator !== "undefined" && navigator.hardwareConcurrency
      ? navigator.hardwareConcurrency
      : DEFAULT_WORKERS);

  if (!Number.isInteger(workerCount) || workerCount < 1) {
    throw new Error(`Worker count must be a positive integer, got ${workerCount}`);
  }

  const runtime: SessionRuntime = {
    listeners: new Set(),
    state: initialState(),
    pattern,
    workerCount,
    pool: null,
    stopRequested: false,
    startedAt: null,
    totalAttempts: 0,
  };

  return {
    async start() {
      if (runtime.state.status === "running") return;

      runtime.stopRequested = false;
      runtime.totalAttempts = 0;
      runtime.startedAt = performance.now();
      setState(runtime, { status: "running", error: null, result: null });

      try {
        if (hasWorkerSupport()) {
          await runWithWorkers(runtime);
        } else {
          await runMainThread(runtime);
        }

        if (runtime.stopRequested && runtime.state.status !== "found") {
          setState(runtime, { status: "stopped" });
        }
      } catch (error) {
        if (runtime.state.status !== "error") {
          setState(runtime, {
            status: "error",
            error: error instanceof Error ? error.message : "Grinding failed",
          });
        }
      } finally {
        if (runtime.pool) {
          runtime.pool.terminate();
          runtime.pool = null;
        }
      }
    },

    getState() {
      return snapshot(runtime.state);
    },

    stop() {
      runtime.stopRequested = true;
      if (runtime.pool) {
        runtime.pool.stop();
      }
      if (runtime.state.status !== "running") {
        setState(runtime, { status: "stopped" });
      }
    },

    subscribe(listener) {
      runtime.listeners.add(listener);
      try {
        listener(snapshot(runtime.state));
      } catch {
        // Subscriber errors must not propagate
      }
      return () => runtime.listeners.delete(listener);
    },
  };
}
