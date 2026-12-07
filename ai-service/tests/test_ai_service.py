"""Tests for the Everato LangChain + Gemini AI Copilot service."""

import os
import sys

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from main import app  # noqa: E402
from tools import ALL_TOOLS  # noqa: E402

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "everato-ai-copilot"


def test_custom_tools_registered():
    tool_names = {t.name for t in ALL_TOOLS}
    assert "list_events" in tool_names
    assert "create_event_in_everato" in tool_names
    assert "get_dashboard_analytics" in tool_names
    assert "get_dynamic_pricing" in tool_names


def test_live_gemini_copilot_with_tools():
    if not os.getenv("GEMINI_API_KEY"):
        return
    resp = client.post(
        "/ai/copilot",
        json={"prompt": "Say 'Everato AI online' in 3 words without calling tools."},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert "reply" in data
    assert len(data["reply"]) > 0
