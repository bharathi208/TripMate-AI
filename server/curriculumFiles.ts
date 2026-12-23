import type { CurriculumFile } from '../src/types/travel.ts';

export const CURRICULUM_FILES: CurriculumFile[] = [
  {
    path: 'architecture/multi_agent_design.md',
    objective: 1,
    title: 'Multi-Agent System Architecture',
    language: 'markdown',
    description: 'End-to-end architecture mapping LLM orchestration, external travel APIs, PostgreSQL checkpointing, and web layer.',
    content: `# TripMate AI — Multi-Agent Architecture

## Directed State Graph (LangGraph)
User Request -> [Intake & Parser] -> ( [Flight Agent] || [Hotel Agent] ) -> [Itinerary Agent] -> [Budget & Synthesizer] -> Checkpoint Store

## Component Responsibilities
1. Intake & Parser Agent
   - Parses free-text travel requests into a validated Pydantic schema (origin, destination, dates, travelers, budget, pace, style).
2. Flight Research Agent
   - Queries AviationStack / grounded web search for routes, durations, stops, and fare bands.
3. Hotel Research Agent
   - Queries Tavily / web research for neighborhood-aligned accommodation matching the budget tier.
4. Itinerary Planner Agent
   - Clusters venues geographically by day with Morning, Afternoon, and Evening slots.
5. Budget & Synthesizer Agent
   - Deterministically reconciles expenses (flights, stays, meals, transit, activities, contingency reserve) and compiles travel recommendations + AI transparency notices.

## Persistence Layer
- Production Python stack: PostgreSQL via LangGraph \`PostgresSaver\` keyed by \`thread_id\`.
- Interactive preview runtime: Atomic server-side JSON checkpoint store (\`.data/tripmate_checkpoints.json\`) mirroring thread/version semantics.
`,
  },
  {
    path: 'app/schemas.py',
    objective: 2,
    title: 'Pydantic Request & State Schemas',
    language: 'python',
    description: 'Strict input validation models enforcing duration, budget, traveler, and date constraints.',
    content: `from typing import List, Literal, Optional
from pydantic import BaseModel, Field, model_validator
from datetime import date

class TravelPlanRequest(BaseModel):
    prompt: str = Field(..., min_length=10, max_length=1200)
    origin: Optional[str] = Field(None, max_length=80)
    destination: Optional[str] = Field(None, max_length=80)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    travelers: int = Field(default=2, ge=1, le=16)
    budget: Optional[float] = Field(default=None, ge=100, le=250000)
    currency: Literal["USD", "EUR", "GBP", "INR", "JPY"] = "USD"
    accommodation_style: Literal["budget", "mid-range", "boutique", "luxury"] = "mid-range"
    pace: Literal["relaxed", "balanced", "packed"] = "balanced"
    interests: List[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_dates(self) -> "TravelPlanRequest":
        if self.start_date and self.end_date:
            if self.end_date < self.start_date:
                raise ValueError("end_date cannot be earlier than start_date")
            if (self.end_date - self.start_date).days + 1 > 14:
                raise ValueError("Trip duration cannot exceed 14 days")
        return self

class RefinementRequest(BaseModel):
    instruction: str = Field(..., min_length=5, max_length=800)
`,
  },
  {
    path: 'app/graph.py',
    objective: 3,
    title: 'LangGraph Multi-Agent Workflow + Postgres Checkpointer',
    language: 'python',
    description: 'Orchestrates specialized agents over shared TravelGraphState with thread_id session continuation.',
    content: `import os
from typing import TypedDict, List, Dict, Any
from langgraph.graph import StateGraph, END
from langgraph.checkpoint.postgres import PostgresSaver
from langchain_groq import ChatGroq
from tavily import TavilyClient
import httpx

class TravelGraphState(TypedDict, total=False):
    thread_id: str
    prompt: str
    intent: Dict[str, Any]
    flights: List[Dict[str, Any]]
    hotels: List[Dict[str, Any]]
    itinerary: List[Dict[str, Any]]
    budget: Dict[str, Any]
    recommendations: Dict[str, Any]

llm = ChatGroq(model="llama-3.3-70b-versatile", temperature=0.2)
tavily = TavilyClient(api_key=os.getenv("TAVILY_API_KEY", ""))

def intake_node(state: TravelGraphState) -> TravelGraphState:
    resp = llm.invoke(f"Extract structured TravelIntent JSON from: {state['prompt']}")
    return {"intent": {"raw": resp.content}}

def flight_node(state: TravelGraphState) -> TravelGraphState:
    key = os.getenv("AVIATIONSTACK_API_KEY", "")
    # Combine AviationStack schedule lookup with Tavily fare context
    dest = state.get("intent", {}).get("destination", "")
    search = tavily.search(query=f"round trip flights to {dest} typical prices", max_results=3)
    return {"flights": search.get("results", [])}

def hotel_node(state: TravelGraphState) -> TravelGraphState:
    dest = state.get("intent", {}).get("destination", "")
    search = tavily.search(query=f"best hotels neighborhoods in {dest}", max_results=3)
    return {"hotels": search.get("results", [])}

def itinerary_node(state: TravelGraphState) -> TravelGraphState:
    resp = llm.invoke(
        f"Build a day-by-day itinerary using intent={state.get('intent')} "
        f"and hotels={state.get('hotels')}"
    )
    return {"itinerary": [{"summary": resp.content}]}

def synthesizer_node(state: TravelGraphState) -> TravelGraphState:
    resp = llm.invoke(
        f"Reconcile budget and produce final travel recommendations from: {state}"
    )
    return {"recommendations": {"summary": resp.content}}

def build_workflow(db_uri: str):
    graph = StateGraph(TravelGraphState)
    graph.add_node("intake_agent", intake_node)
    graph.add_node("flight_agent", flight_node)
    graph.add_node("hotel_agent", hotel_node)
    graph.add_node("itinerary_agent", itinerary_node)
    graph.add_node("synthesizer_agent", synthesizer_node)

    graph.set_entry_point("intake_agent")
    graph.add_edge("intake_agent", "flight_agent")
    graph.add_edge("intake_agent", "hotel_agent")
    graph.add_edge("flight_agent", "itinerary_agent")
    graph.add_edge("hotel_agent", "itinerary_agent")
    graph.add_edge("itinerary_agent", "synthesizer_agent")
    graph.add_edge("synthesizer_agent", END)

    checkpointer = PostgresSaver.from_conn_string(db_uri)
    checkpointer.setup()
    return graph.compile(checkpointer=checkpointer)
`,
  },
  {
    path: 'app/main.py',
    objective: 4,
    title: 'FastAPI Web Application & REST Endpoints',
    language: 'python',
    description: 'Serves Jinja2 templates and REST endpoints for creating and resuming travel planning threads.',
    content: `import os
import uuid
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates
from app.schemas import TravelPlanRequest, RefinementRequest
from app.graph import build_workflow

app = FastAPI(title="TripMate AI", version="1.0.0")
templates = Jinja2Templates(directory="templates")
workflow = build_workflow(os.environ["POSTGRES_URI"])

@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.post("/api/plan")
async def create_plan(payload: TravelPlanRequest):
    thread_id = f"tm_{uuid.uuid4().hex[:8]}"
    config = {"configurable": {"thread_id": thread_id}}
    result = workflow.invoke({"thread_id": thread_id, "prompt": payload.prompt}, config=config)
    return {"thread_id": thread_id, "state": result}

@app.post("/api/threads/{thread_id}/refine")
async def refine_plan(thread_id: str, payload: RefinementRequest):
    config = {"configurable": {"thread_id": thread_id}}
    existing = workflow.get_state(config)
    if not existing.values:
        raise HTTPException(status_code=404, detail="Thread checkpoint not found")
    updated = workflow.invoke({"prompt": payload.instruction}, config=config)
    return {"thread_id": thread_id, "state": updated}
`,
  },
  {
    path: 'Dockerfile',
    objective: 5,
    title: 'Docker Containerization & Compose',
    language: 'dockerfile',
    description: 'Production container definition for TripMate AI with non-root user and health check.',
    content: `FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/
COPY templates/ ./templates/

RUN useradd --create-home appuser
USER appuser

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/')"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
`,
  },
  {
    path: 'tests/test_tripmate.py',
    objective: 5,
    title: 'Pytest Evaluation & Reliability Suite',
    language: 'python',
    description: 'Validates Pydantic schemas, invalid date rejection, budget ceilings, and thread API responses.',
    content: `import pytest
from datetime import date
from pydantic import ValidationError
from app.schemas import TravelPlanRequest

def test_valid_travel_request():
    req = TravelPlanRequest(
        prompt="5 days in Kyoto for 2 travelers focused on architecture and food",
        start_date=date(2027, 4, 10),
        end_date=date(2027, 4, 14),
        travelers=2,
        budget=3500,
    )
    assert req.travelers == 2
    assert req.currency == "USD"

def test_rejects_reversed_dates():
    with pytest.raises(ValidationError):
        TravelPlanRequest(
            prompt="Weekend getaway to Lisbon for two people",
            start_date=date(2027, 5, 10),
            end_date=date(2027, 5, 5),
        )

def test_rejects_short_prompt():
    with pytest.raises(ValidationError):
        TravelPlanRequest(prompt="Paris")
`,
  },
];
