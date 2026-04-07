export interface StealthKeyPair {
  privateKey: Uint8Array;
  publicKey: Uint8Array;
  publicKeyHex: string;
}

export interface StealthKeyResult {
  spendingKey: StealthKeyPair;
  viewingKey: StealthKeyPair;
  matchedPattern: string | null;
  attempts: number;
}

export type GrindingStatus = "idle" | "running" | "stopped" | "found" | "error";

export interface GrindingSessionState {
  status: GrindingStatus;
  error: string | null;
  attemptsPerSecond: number;
  totalAttempts: number;
  elapsedMs: number;
  result: StealthKeyResult | null;
}

export interface CreateGrindingSessionInput {
  pattern: string;
  workers?: number;
}

export interface GrindingSession {
  start(): Promise<void>;
  stop(): void;
  getState(): GrindingSessionState;
  subscribe(listener: (state: GrindingSessionState) => void): () => void;
}

export interface GrindDifficulty {
  expectedAttempts: number;
  expectedSeconds: number;
  difficulty: "instant" | "seconds" | "minutes" | "hours" | "impractical";
}

export type WorkerCommand =
  | { type: "start"; pattern: string; batchSize: number }
  | { type: "stop" };

export type WorkerMessage =
  | { type: "progress"; attempts: number }
  | {
      type: "result";
      privateKey: number[];
      publicKey: number[];
      publicKeyHex: string;
      attempts: number;
    }
  | { type: "error"; message: string };
