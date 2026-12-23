import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import {
  deleteThread,
  getThread,
  listThreadSummaries,
  runCheckpointRoundTripCheck,
} from './server/checkpointStore.ts';
import {
  RefinementRequestSchema,
  validateTravelPlanRequest,
} from './server/validation.ts';
import { executeTravelPlanningWorkflow } from './server/agents.ts';
import { CURRICULUM_FILES } from './server/curriculumFiles.ts';
import { GEMINI_MODEL, getGeminiClient } from './server/gemini.ts';
import type { AgentEvent, EvaluationCheck, EvaluationReport } from './src/types/travel.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '1mb' }));

function sendSse(res: Response, event: AgentEvent): void {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

app.get('/api/health', (_req: Request, res: Response) => {
  const hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  res.json({
    ok: true,
    service: 'TripMate AI',
    model: GEMINI_MODEL,
    aiReady: hasGeminiKey,
    checkpointStore: 'local-thread-json',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/curriculum', (_req: Request, res: Response) => {
  res.json({ files: CURRICULUM_FILES });
});

app.get('/api/threads', (_req: Request, res: Response) => {
  res.json({ threads: listThreadSummaries() });
});

app.get('/api/threads/:threadId', (req: Request, res: Response) => {
  const thread = getThread(String(req.params.threadId));
  if (!thread) {
    res.status(404).json({ error: 'Trip thread not found.' });
    return;
  }
  res.json({ thread });
});

app.get('/api/threads/:threadId/export', (req: Request, res: Response) => {
  const thread = getThread(String(req.params.threadId));
  if (!thread) {
    res.status(404).json({ error: 'Trip thread not found.' });
    return;
  }
  const safeName = thread.latest.intent.destination
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'trip';
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="tripmate-${safeName}-${thread.threadId}.json"`);
  res.send(JSON.stringify(thread, null, 2));
});

app.delete('/api/threads/:threadId', (req: Request, res: Response) => {
  const deleted = deleteThread(String(req.params.threadId));
  if (!deleted) {
    res.status(404).json({ error: 'Trip thread not found.' });
    return;
  }
  res.json({ ok: true, deletedId: req.params.threadId });
});

app.post('/api/validate', (req: Request, res: Response) => {
  const validation = validateTravelPlanRequest(req.body);
  res.json(validation);
});

app.post('/api/plan/stream', async (req: Request, res: Response) => {
  const validation = validateTravelPlanRequest(req.body);
  if (!validation.valid || !validation.parsed) {
    res.status(400).json({ error: 'Invalid travel request.', issues: validation.issues });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    await executeTravelPlanningWorkflow(
      { request: validation.parsed },
      (event) => sendSse(res, event)
    );
  } catch (err) {
    console.error('[TripMate] Plan workflow failed:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error while executing travel agents.';
    sendSse(res, { type: 'error', message });
  } finally {
    res.end();
  }
});

app.post('/api/threads/:threadId/refine/stream', async (req: Request, res: Response) => {
  const threadId = String(req.params.threadId);
  const existingThread = getThread(threadId);
  if (!existingThread) {
    res.status(404).json({ error: 'Trip thread not found.' });
    return;
  }

  const parsed = RefinementRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid refinement instruction.',
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    await executeTravelPlanningWorkflow(
      {
        request: { prompt: parsed.data.instruction },
        existingThread,
        refinementInstruction: parsed.data.instruction,
      },
      (event) => sendSse(res, event)
    );
  } catch (err) {
    console.error('[TripMate] Refinement workflow failed:', err);
    const message =
      err instanceof Error ? err.message : 'Unexpected error while refining trip plan.';
    sendSse(res, { type: 'error', message });
  } finally {
    res.end();
  }
});

app.post('/api/evaluate', async (req: Request, res: Response) => {
  const checks: EvaluationCheck[] = [];

  // Check 1: Valid request passes schema
  const t1 = Date.now();
  const validRes = validateTravelPlanRequest({
    prompt: '5 days in Kyoto for 2 adults focused on architecture and food',
    origin: 'San Francisco',
    destination: 'Kyoto',
    startDate: '2027-04-10',
    endDate: '2027-04-14',
    travelers: 2,
    budget: 4200,
    currency: 'USD',
  });
  checks.push({
    id: 'schema_valid',
    objective: 'Objective 2 · Validation',
    name: 'Accepts valid structured request',
    passed: validRes.valid,
    latencyMs: Date.now() - t1,
    detail: validRes.valid
      ? 'Schema accepted all fields and date range.'
      : validRes.issues.map((i) => i.message).join(' '),
  });

  // Check 2: Reversed date range & short prompt rejected
  const t2 = Date.now();
  const invalidRes = validateTravelPlanRequest({
    prompt: 'hi',
    startDate: '2027-05-12',
    endDate: '2027-05-08',
    travelers: 0,
  });
  const caughtCount = invalidRes.issues.length;
  checks.push({
    id: 'schema_reject',
    objective: 'Objective 2 · Validation',
    name: 'Rejects malformed dates, travelers & short prompts',
    passed: !invalidRes.valid && caughtCount >= 2,
    latencyMs: Date.now() - t2,
    detail: `Caught ${caughtCount} validation issue(s) cleanly without crashing.`,
  });

  // Check 3: Checkpoint store atomic write/read
  const ckptCheck = runCheckpointRoundTripCheck();
  checks.push({
    id: 'checkpoint_io',
    objective: 'Objective 3 · Persistence',
    name: 'Thread checkpoint atomic read/write',
    passed: ckptCheck.passed,
    latencyMs: ckptCheck.latencyMs,
    detail: ckptCheck.detail,
  });

  // Check 4: Curriculum reference artifacts available
  const t4 = Date.now();
  checks.push({
    id: 'curriculum_artifacts',
    objective: 'Objective 5 · Deployment',
    name: 'Python, LangGraph, FastAPI & Docker blueprints present',
    passed: CURRICULUM_FILES.length >= 6,
    latencyMs: Date.now() - t4,
    detail: `${CURRICULUM_FILES.length} reference file(s) ready for export and inspection.`,
  });

  // Check 5: Optional live Gemini ping when requested
  if (req.body?.includeLiveModelPing === true) {
    const t5 = Date.now();
    try {
      const ai = getGeminiClient();
      const ping = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: 'Reply with the single word: OK',
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
      const text = (ping.output_text ?? '').trim();
      checks.push({
        id: 'gemini_live_ping',
        objective: 'Objective 2 & 5 · AI Integration',
        name: `Live model probe (${GEMINI_MODEL})`,
        passed: text.length > 0,
        latencyMs: Date.now() - t5,
        detail: text ? `Model responded "${text.slice(0, 24)}" successfully.` : 'Empty response received.',
      });
    } catch (err) {
      checks.push({
        id: 'gemini_live_ping',
        objective: 'Objective 2 & 5 · AI Integration',
        name: `Live model probe (${GEMINI_MODEL})`,
        passed: false,
        latencyMs: Date.now() - t5,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const report: EvaluationReport = {
    runAt: new Date().toISOString(),
    overallPassed: passedCount === checks.length,
    passedCount,
    totalCount: checks.length,
    checks,
  };

  res.json(report);
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripMate AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TripMate AI server:', err);
  process.exit(1);
});
