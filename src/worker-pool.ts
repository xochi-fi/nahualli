import { DEFAULT_BATCH_SIZE } from "./constants.js";
import type { StealthKeyPair, WorkerCommand, WorkerMessage } from "./types.js";

export interface WorkerPoolCallbacks {
  onProgress(attempts: number): void;
  onResult(match: StealthKeyPair, attempts: number): void;
  onError(message: string): void;
}

export interface WorkerPool {
  start(pattern: string): void;
  stop(): void;
  terminate(): void;
}

export function createWorkerPool(
  workerCount: number,
  callbacks: WorkerPoolCallbacks,
  workerFactory?: () => Worker,
): WorkerPool {
  const workers: Worker[] = [];
  let totalBatchAttempts = 0;
  let stopped = false;

  function spawnWorker(): Worker {
    if (workerFactory) {
      return workerFactory();
    }
    return new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  }

  function handleMessage(e: MessageEvent<WorkerMessage>): void {
    if (stopped) return;

    const msg = e.data;
    switch (msg.type) {
      case "progress":
        totalBatchAttempts += msg.attempts;
        callbacks.onProgress(msg.attempts);
        break;
      case "result": {
        const privateKey = new Uint8Array(msg.privateKey);
        const publicKey = new Uint8Array(msg.publicKey);
        callbacks.onResult(
          { privateKey, publicKey, publicKeyHex: msg.publicKeyHex },
          totalBatchAttempts + msg.attempts,
        );
        stop();
        break;
      }
      case "error":
        callbacks.onError(msg.message);
        break;
    }
  }

  function stop(): void {
    stopped = true;
    const cmd: WorkerCommand = { type: "stop" };
    for (const w of workers) {
      w.postMessage(cmd);
    }
  }

  function terminate(): void {
    stop();
    for (const w of workers) {
      w.terminate();
    }
    workers.length = 0;
  }

  function start(pattern: string): void {
    stopped = false;
    totalBatchAttempts = 0;

    for (let i = 0; i < workerCount; i++) {
      const w = spawnWorker();
      w.onmessage = handleMessage;
      w.onerror = (err) => {
        callbacks.onError(err.message ?? "Worker crashed");
      };
      workers.push(w);

      const cmd: WorkerCommand = { type: "start", pattern, batchSize: DEFAULT_BATCH_SIZE };
      w.postMessage(cmd);
    }
  }

  return { start, stop, terminate };
}
