import type {
  AgentEvent,
  CurriculumFile,
  EvaluationReport,
  ThreadSession,
  ThreadSummary,
  TravelPlanRequest,
  ValidationCheckResult,
} from '../types/travel.ts';

export async function fetchThreads(): Promise<ThreadSummary[]> {
  const res = await fetch('/api/threads');
  if (!res.ok) throw new Error('Unable to load saved trips.');
  const data = (await res.json()) as { threads: ThreadSummary[] };
  return data.threads;
}

export async function fetchThread(threadId: string): Promise<ThreadSession> {
  const res = await fetch(`/api/threads/${encodeURIComponent(threadId)}`);
  if (!res.ok) throw new Error('Trip thread could not be loaded.');
  const data = (await res.json()) as { thread: ThreadSession };
  return data.thread;
}

export async function removeThread(threadId: string): Promise<void> {
  const res = await fetch(`/api/threads/${encodeURIComponent(threadId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Unable to delete trip thread.');
}

export async function validatePlanInput(
  payload: TravelPlanRequest
): Promise<ValidationCheckResult> {
  const res = await fetch('/api/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Validation request failed.');
  return (await res.json()) as ValidationCheckResult;
}

export async function runEvaluationSuite(
  includeLiveModelPing: boolean
): Promise<EvaluationReport> {
  const res = await fetch('/api/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ includeLiveModelPing }),
  });
  if (!res.ok) throw new Error('Evaluation suite failed to execute.');
  return (await res.json()) as EvaluationReport;
}

export async function fetchCurriculumFiles(): Promise<CurriculumFile[]> {
  const res = await fetch('/api/curriculum');
  if (!res.ok) throw new Error('Unable to load curriculum files.');
  const data = (await res.json()) as { files: CurriculumFile[] };
  return data.files;
}

async function consumeSseStream(
  url: string,
  body: unknown,
  onEvent: (event: AgentEvent) => void
): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let message = 'Request failed.';
    try {
      const errData = (await res.json()) as {
        error?: string;
        issues?: Array<{ field: string; message: string }>;
      };
      if (errData.issues?.length) {
        message = errData.issues.map((i) => `${i.field}: ${i.message}`).join(' · ');
      } else if (errData.error) {
        message = errData.error;
      }
    } catch {
      // Fallback to status text
      message = res.statusText || message;
    }
    throw new Error(message);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Streaming response body unavailable.');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      const lines = chunk.split('\n');
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const rawJson = line.slice(6).trim();
          if (!rawJson) continue;
          try {
            const event = JSON.parse(rawJson) as AgentEvent;
            onEvent(event);
          } catch {
            // Skip malformed partial frame
          }
        }
      }
    }
  }
}

export function streamNewPlan(
  payload: TravelPlanRequest,
  onEvent: (event: AgentEvent) => void
): Promise<void> {
  return consumeSseStream('/api/plan/stream', payload, onEvent);
}

export function streamRefinement(
  threadId: string,
  instruction: string,
  onEvent: (event: AgentEvent) => void
): Promise<void> {
  return consumeSseStream(
    `/api/threads/${encodeURIComponent(threadId)}/refine/stream`,
    { instruction },
    onEvent
  );
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}
