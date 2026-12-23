# TripMate AI — Course Curriculum Reference (Python / FastAPI / LangGraph)

This folder mirrors the five objectives described in the course curriculum alongside the live full-stack TypeScript + Gemini web application running at the workspace root.

## Objectives Covered
1. **Architecture & Multi-Agent Design**: Directed state graph (`Intake` -> `Flights || Hotels` -> `Itinerary` -> `Budget & Synthesis`).
2. **NLP & Request Validation**: FastAPI + Pydantic schemas (`schemas.py`) with date-order, duration, and budget guardrails.
3. **Orchestration & Checkpointing**: LangGraph `StateGraph` + PostgreSQL `PostgresSaver` keyed by `thread_id`.
4. **Web Integration**: REST endpoints returning structured itineraries, flight/hotel options, expenses, and recommendations.
5. **Evaluation & Containerization**: `Dockerfile`, `docker-compose.yml`, and pytest suite ready for deployment.

## Local Quickstart
```bash
docker compose up --build
```
Copy `.env.example` values before starting (never commit live API keys).
