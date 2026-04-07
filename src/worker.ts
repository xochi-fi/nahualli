import { grindBatch } from "./grinder.js";
import type { WorkerCommand, WorkerMessage } from "./types.js";

let shouldStop = false;

function post(msg: WorkerMessage): void {
  (self as unknown as { postMessage(msg: WorkerMessage): void }).postMessage(msg);
}

async function runLoop(pattern: string, batchSize: number): Promise<void> {
  shouldStop = false;

  while (!shouldStop) {
    try {
      const result = grindBatch(pattern, batchSize);
      if (result !== null) {
        post({
          type: "result",
          privateKey: Array.from(result.match.privateKey),
          publicKey: Array.from(result.match.publicKey),
          publicKeyHex: result.match.publicKeyHex,
          attempts: result.attempts,
        });
        return;
      }
      post({ type: "progress", attempts: batchSize });
    } catch (err) {
      post({ type: "error", message: err instanceof Error ? err.message : "Worker error" });
      return;
    }

    // Yield to allow stop messages to be processed
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

self.onmessage = (e: MessageEvent<WorkerCommand>) => {
  const cmd = e.data;
  if (cmd.type === "start") {
    void runLoop(cmd.pattern, cmd.batchSize);
  } else if (cmd.type === "stop") {
    shouldStop = true;
  }
};
