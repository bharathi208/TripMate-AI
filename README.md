# TripMate AI — Multi-Agent Travel Planning & Recommendation System

**Live App (Development Preview):** [https://ais-dev-ombgwhntohi5unb3avi5pu-1046424917312.asia-southeast1.run.app](https://ais-dev-ombgwhntohi5unb3avi5pu-1046424917312.asia-southeast1.run.app) *(signed-in owner preview)*  
**Public Share URL:** `https://ais-pre-ombgwhntohi5unb3avi5pu-1046424917312.asia-southeast1.run.app` *(activates after publishing the app from AI Studio)*

> **Deployment Note:** Open **Publish** in AI Studio to deploy the container live so the public URL stops returning `404`. If your deployment generates a different public URL, update the links above.

---

## Overview

**TripMate AI** is an intelligent, multi-agent travel planning web application that turns natural-language travel requests into structured, personalized trip plans. It coordinates five specialized AI agents over a shared workflow state, streams execution progress live via Server-Sent Events (SSE), reconciles trip expenses deterministically, and persists versioned checkpoints by unique `thread_id` so travelers can resume and refine existing plans.

---

## Key Features

- **Natural-Language Trip Composer**: Submit free-form travel briefs alongside optional structured overrides (origin, destination, dates, travelers, budget, currency, accommodation tier, and pace) with strict Zod request validation.
- **5-Agent Directed Workflow**:
  1. **Intake & Parser Agent** — Extracts and validates structured trip parameters (`TravelIntent`).
  2. **Flight Research Agent** — Researches realistic airline routes, durations, stops, and fare bands using live web search grounding.
  3. **Hotel Research Agent** — Identifies neighborhood-matched stays with rates, walkability notes, and web citations. *(Runs in parallel with Flight Research.)*
  4. **Itinerary Planner Agent** — Builds geographically clustered day-by-day plans with morning, afternoon, and evening slots, transit tips, and dining suggestions.
  5. **Budget & Synthesis Agent** — Deterministically reconciles category totals against target budget and generates local tips, packing essentials, safety/etiquette advice, and an AI transparency notice.
- **Session Continuity & Thread Checkpointing**: Every generated trip and follow-up refinement creates a versioned checkpoint snapshot keyed by `thread_id`, stored atomically server-side (`.data/tripmate_checkpoints.json`) with full conversation history and JSON export.
- **Interactive Budget Analytics**: Visualizes category spend and allocation shares using Recharts alongside a tabular expense ledger and cost-saving recommendations.
- **Curriculum Blueprints & Evaluation Suite**: Browse, copy, and download matching Python / FastAPI / Pydantic / LangGraph / PostgreSQL / pytest / Docker reference files and run automated validation and checkpoint round-trip tests directly inside the **Curriculum** tab.

---

## Tech Stack

### Live Full-Stack Web App
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend**: Express, TypeScript (`tsx`), Server-Sent Events (SSE), Zod validation
- **AI Orchestration**: `@google/genai` (`ai.interactions.create` with `gemini-helium`, structured JSON `response_format`, and Google Search grounding)
- **Persistence**: Atomic server-side JSON checkpoint store (`.data/tripmate_checkpoints.json`)

### Course Curriculum Reference (`/curriculum_reference` & In-App Tab)
- Python, FastAPI, Pydantic, LangGraph, LangChain, Groq LLM, AviationStack, Tavily, PostgreSQL (`PostgresSaver`), Jinja2, `pytest`, Docker & Docker Compose

---

## Project Structure

```text
├── server.ts                  # Express server, API routes, SSE streaming, Vite middleware
├── server/
│   ├── agents.ts              # 5-agent travel planning graph & deterministic budget math
│   ├── checkpointStore.ts     # Atomic thread_id checkpoint persistence
│   ├── curriculumFiles.ts     # Exportable FastAPI/LangGraph/Docker reference modules
│   ├── gemini.ts              # Server-side @google/genai client & citation extractor
│   └── validation.ts          # Zod request & refinement schemas
├── src/
│   ├── App.tsx                # Workspace shell, top bar, saved threads drawer
│   ├── types/travel.ts        # Shared TypeScript interfaces
│   ├── lib/api.ts             # Typed API & SSE streaming client
│   └── components/
│       ├── PlanComposer.tsx
│       ├── ItineraryView.tsx
│       ├── ExpensesView.tsx
│       ├── AgentPipelinePanel.tsx
│       └── CurriculumAndEvalView.tsx
└── curriculum_reference/      # README, requirements.txt, and docker-compose.yml
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status and model configuration check |
| `POST` | `/api/validate` | Validates a travel planning request payload |
| `POST` | `/api/plan/stream` | Streams live 5-agent execution and saves a new thread checkpoint |
| `POST` | `/api/threads/:threadId/refine/stream` | Resumes an existing thread checkpoint and saves a new version |
| `GET` | `/api/threads` | Lists saved travel thread summaries |
| `GET` | `/api/threads/:threadId` | Retrieves a full thread session and checkpoint history |
| `GET` | `/api/threads/:threadId/export` | Downloads the complete trip plan as JSON |
| `DELETE` | `/api/threads/:threadId` | Deletes a saved thread |
| `POST` | `/api/evaluate` | Runs automated validation, checkpoint I/O, and optional live AI probe |
| `GET` | `/api/curriculum` | Returns downloadable curriculum reference files |

---

## Running Locally

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your key:
   ```bash
   GEMINI_API_KEY="your_gemini_api_key"
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Type-check & build**
   ```bash
   npm run lint
   npm run build
   ```

---

## Course Objectives Mapping

1. **Architecture & Multi-Agent Design**: Directed graph separating intake, parallel flight/hotel research, itinerary scheduling, and budget synthesis.
2. **NLP Request Processing & Validation**: Structured parsing and strict field/date/budget validation (`server/validation.ts` & `app/schemas.py`).
3. **Workflow Orchestration & Checkpointing**: Shared state graph with versioned thread checkpointing (`server/checkpointStore.ts` & `app/graph.py`).
4. **Web Integration**: Responsive browser workspace consuming REST and SSE endpoints with grounded citations and expense charts.
5. **Evaluation & Containerization**: Built-in evaluation runner (`POST /api/evaluate`), `pytest` specs, and Docker Compose blueprint.

---

## Transparency Notice

Flight fares, nightly hotel rates, and entry fees shown in generated itineraries are AI-researched estimates grounded in public web results. Travelers should verify live availability, visas, cancellation terms, and final pricing directly with airlines and properties prior to booking.
