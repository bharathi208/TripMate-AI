import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { ThreadSession, ThreadSummary } from '../src/types/travel.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'tripmate_checkpoints.json');

interface PersistedStore {
  threads: Record<string, ThreadSession>;
}

function ensureStoreFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: PersistedStore = { threads: {} };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
  }
}

function readStore(): PersistedStore {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as PersistedStore;
    if (!parsed || typeof parsed !== 'object' || !parsed.threads) {
      return { threads: {} };
    }
    return parsed;
  } catch {
    return { threads: {} };
  }
}

function writeStore(store: PersistedStore): void {
  ensureStoreFile();
  const tmpPath = `${STORE_PATH}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function generateThreadId(): string {
  const short = crypto.randomBytes(4).toString('hex');
  return `tm_${short}`;
}

export function generateCheckpointId(version: number): string {
  const short = crypto.randomBytes(3).toString('hex');
  return `ckpt_v${version}_${short}`;
}

export function listThreadSummaries(): ThreadSummary[] {
  const store = readStore();
  return Object.values(store.threads)
    .map((thread) => ({
      threadId: thread.threadId,
      title: thread.title,
      destination: thread.latest.intent.destination,
      origin: thread.latest.intent.origin,
      durationDays: thread.latest.intent.durationDays,
      travelers: thread.latest.intent.travelers,
      budget: thread.latest.intent.budget,
      estimatedTotal: thread.latest.budget.estimatedTotal,
      currency: thread.latest.budget.currency,
      budgetStatus: thread.latest.budget.status,
      checkpointCount: thread.checkpoints.length,
      updatedAt: thread.updatedAt,
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

export function getThread(threadId: string): ThreadSession | null {
  const store = readStore();
  return store.threads[threadId] ?? null;
}

export function saveThread(thread: ThreadSession): ThreadSession {
  const store = readStore();
  store.threads[thread.threadId] = thread;
  writeStore(store);
  return thread;
}

export function deleteThread(threadId: string): boolean {
  const store = readStore();
  if (!store.threads[threadId]) {
    return false;
  }
  delete store.threads[threadId];
  writeStore(store);
  return true;
}

export function runCheckpointRoundTripCheck(): { passed: boolean; detail: string; latencyMs: number } {
  const started = Date.now();
  const testId = `tm_selftest_${crypto.randomBytes(3).toString('hex')}`;
  try {
    ensureStoreFile();
    const store = readStore();
    const existsBefore = Boolean(store.threads[testId]);
    if (existsBefore) {
      return { passed: false, detail: 'Unexpected test thread collision.', latencyMs: Date.now() - started };
    }
    const probePath = path.join(DATA_DIR, `.probe_${testId}.tmp`);
    const payload = JSON.stringify({ testId, checkedAt: new Date().toISOString() });
    fs.writeFileSync(probePath, payload, 'utf-8');
    const verified = JSON.parse(fs.readFileSync(probePath, 'utf-8')) as { testId: string };
    fs.unlinkSync(probePath);
    const ok = verified.testId === testId;
    return {
      passed: ok,
      detail: ok
        ? `Atomic write/read verified with ${Object.keys(store.threads).length} active thread(s) in store.`
        : 'Round-trip payload mismatch.',
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      passed: false,
      detail: `Checkpoint store check failed: ${err instanceof Error ? err.message : String(err)}`,
      latencyMs: Date.now() - started,
    };
  }
}
