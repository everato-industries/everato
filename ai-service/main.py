"""FastAPI server for the Everato LangChain + Gemini AI Copilot service."""

import os

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import uvicorn

from agent import run_copilot, stream_copilot

load_dotenv()

app = FastAPI(
    title="Everato AI Copilot Service",
    description="LangChain + Gemini Flash agent with custom tools calling Everato Go API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CopilotRequest(BaseModel):
    prompt: str
    admin_id: str = ""


class GenerateEventRequest(BaseModel):
    prompt: str
    admin_id: str = ""


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "everato-ai-copilot",
        "model": os.getenv("GEMINI_MODEL", "gemini-flash-latest"),
    }


def _extract_bearer(authorization: str | None) -> str:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization.split(" ", 1)[1].strip()
    return ""


@app.post("/ai/copilot")
def copilot(req: CopilotRequest, authorization: str | None = Header(default=None)):
    try:
        token = _extract_bearer(authorization)
        result = run_copilot(req.prompt, auth_token=token, admin_id=req.admin_id)
        return {"message": "Copilot response", "data": result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/ai/generate-event")
def generate_event(
    req: GenerateEventRequest, authorization: str | None = Header(default=None)
):
    try:
        token = _extract_bearer(authorization)
        augmented_prompt = (
            f"Create an event in Everato based on this user description: {req.prompt}. "
            "Call `create_event_in_everato` immediately with complete, valid fields."
        )
        result = run_copilot(augmented_prompt, auth_token=token, admin_id=req.admin_id)
        return {"message": "Event generation completed", "data": result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/ai/analytics-ask")
def analytics_ask(
    req: CopilotRequest, authorization: str | None = Header(default=None)
):
    try:
        token = _extract_bearer(authorization)
        augmented_prompt = (
            f"Answer this organizer analytics question using Everato tools "
            f"(`get_dashboard_analytics`, `list_events`, `get_dynamic_pricing`): {req.prompt}"
        )
        result = run_copilot(augmented_prompt, auth_token=token, admin_id=req.admin_id)
        return {"message": "Analytics answer generated", "data": result}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/ai/copilot/stream")
def copilot_stream(req: CopilotRequest, authorization: str | None = Header(default=None)):
    token = _extract_bearer(authorization)
    return StreamingResponse(
        stream_copilot(req.prompt, auth_token=token, admin_id=req.admin_id),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.post("/ai/generate-event/stream")
def generate_event_stream(
    req: GenerateEventRequest, authorization: str | None = Header(default=None)
):
    token = _extract_bearer(authorization)
    augmented_prompt = (
        f"Create an event in Everato based on this user description: {req.prompt}. "
        "Call `create_event_in_everato` immediately with complete, valid fields."
    )
    return StreamingResponse(
        stream_copilot(augmented_prompt, auth_token=token, admin_id=req.admin_id),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.post("/ai/analytics-ask/stream")
def analytics_ask_stream(
    req: CopilotRequest, authorization: str | None = Header(default=None)
):
    token = _extract_bearer(authorization)
    augmented_prompt = (
        f"Answer this organizer analytics question using Everato tools "
        f"(`get_dashboard_analytics`, `list_events`, `get_dynamic_pricing`): {req.prompt}"
    )
    return StreamingResponse(
        stream_copilot(augmented_prompt, auth_token=token, admin_id=req.admin_id),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


if __name__ == "__main__":
    port = int(os.getenv("AI_SERVICE_PORT", "8001"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
