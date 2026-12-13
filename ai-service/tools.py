"""Custom LangChain tools that wrap Everato's Go REST API endpoints."""

from contextvars import ContextVar
import json
import os
from typing import Any, Optional

import httpx
from langchain_core.tools import tool

EVERATO_API_URL = os.getenv("EVERATO_API_URL", "http://localhost:8080/api/v1")

# Per-request auth context so LangChain tools forward the caller's JWT & admin_id
request_auth_token: ContextVar[str] = ContextVar("request_auth_token", default="")
request_admin_id: ContextVar[str] = ContextVar("request_admin_id", default="")


def _headers() -> dict[str, str]:
    headers = {"Content-Type": "application/json"}
    token = request_auth_token.get()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


@tool
def list_events(page: int = 1, limit: int = 5) -> str:
    """List upcoming and active events from Everato.

    Args:
        page: Page number (default 1).
        limit: Number of events per page (default 10).
    """
    url = f"{EVERATO_API_URL}/events/all?page={page}&limit={limit}"
    try:
        resp = httpx.get(url, headers=_headers(), timeout=10.0)
        return json.dumps(resp.json(), indent=2)
    except Exception as exc:
        return json.dumps({"error": f"Failed to reach Everato API: {exc}"})


@tool
def get_event_details(slug: str) -> str:
    """Get full details for a specific event by its URL slug.

    Args:
        slug: The unique URL slug of the event.
    """
    url = f"{EVERATO_API_URL}/events/{slug}"
    try:
        resp = httpx.get(url, headers=_headers(), timeout=10.0)
        return json.dumps(resp.json(), indent=2)
    except Exception as exc:
        return json.dumps({"error": f"Failed to reach Everato API: {exc}"})


@tool
def create_event_in_everato(
    title: str,
    description: str,
    start_time: str,
    end_time: str,
    location: str,
    total_seats: int,
    ticket_types: list[dict[str, Any]],
    category: str = "TECHNOLOGY",
    event_type: str = "CONFERENCE",
    tags: Optional[list[str]] = None,
) -> str:
    """Create a brand new event in Everato via POST /api/v1/events/create.

    Args:
        title: Event title (2-100 chars).
        description: Concise description (10-500 chars).
        start_time: ISO 8601 UTC start timestamp, e.g. '2026-12-20T09:00:00Z'.
        end_time: ISO 8601 UTC end timestamp, e.g. '2026-12-21T18:00:00Z'.
        location: Venue or city name (2-100 chars).
        total_seats: Total seat capacity (1-10000).
        ticket_types: List of ticket tier objects, each with keys:
            name (str), price (number), available_tickets (int).
        category: One of TECHNOLOGY, BUSINESS, EDUCATION, HEALTH, ARTS, SPORTS, ENTERTAINMENT, NETWORKING, OTHER.
        event_type: One of CONFERENCE, WORKSHOP, SEMINAR, MEETUP, FESTIVAL, CONCERT, EXHIBITION, OTHER.
        tags: Optional list of short tag strings.
    """
    admin_id = request_admin_id.get() or "00000000-0000-0000-0000-000000000000"
    normalized_tiers = []
    for t in ticket_types:
        qty = int(
            t.get("available_tickets")
            or t.get("available_quantity")
            or t.get("total_quantity")
            or t.get("quantity")
            or 50
        )
        normalized_tiers.append(
            {
                "name": str(t.get("name", "General Admission"))[:100],
                "price": float(t.get("price", 0)),
                "available_tickets": max(1, qty),
            }
        )
    tier_sum = sum(t["available_tickets"] for t in normalized_tiers)
    effective_seats = tier_sum if tier_sum > 0 else total_seats

    valid_types = {
        "CONFERENCE", "WORKSHOP", "SEMINAR", "MEETUP",
        "FESTIVAL", "CONCERT", "EXHIBITION", "OTHER",
    }
    valid_cats = {
        "TECHNOLOGY", "BUSINESS", "EDUCATION", "HEALTH",
        "ARTS", "SPORTS", "ENTERTAINMENT", "NETWORKING", "OTHER",
    }
    norm_type = str(event_type).upper()
    if norm_type not in valid_types:
        norm_type = "CONFERENCE"
    norm_cat = str(category).upper()
    if norm_cat not in valid_cats:
        norm_cat = "TECHNOLOGY"

    payload = {
        "title": title[:100],
        "description": description[:500],
        "start_time": start_time,
        "end_time": end_time,
        "location": location[:100],
        "admin_id": admin_id,
        "total_seats": effective_seats,
        "available_seats": effective_seats,
        "status": "STARTED",
        "ticket_types": normalized_tiers,
        "category": norm_cat,
        "event_type": norm_type,
        "tags": tags or [],
    }

    url = f"{EVERATO_API_URL}/events/create"
    try:
        resp = httpx.post(url, json=payload, headers=_headers(), timeout=15.0)
        return json.dumps(
            {"status_code": resp.status_code, "response": resp.json()},
            indent=2,
        )
    except Exception as exc:
        return json.dumps({"error": f"Failed to create event in Everato API: {exc}"})


@tool
def get_dashboard_analytics() -> str:
    """Fetch platform-wide event, booking, and revenue analytics from Everato."""
    url = f"{EVERATO_API_URL}/dashboard/stats"
    try:
        resp = httpx.get(url, headers=_headers(), timeout=10.0)
        return json.dumps(resp.json(), indent=2)
    except Exception as exc:
        return json.dumps({"error": f"Failed to fetch dashboard stats: {exc}"})


@tool
def get_event_checkin_stats(event_id: str) -> str:
    """Fetch live QR check-in and attendance statistics for a specific event UUID.

    Args:
        event_id: The UUID of the event.
    """
    url = f"{EVERATO_API_URL}/checkin/events/{event_id}/stats"
    try:
        resp = httpx.get(url, headers=_headers(), timeout=10.0)
        return json.dumps(resp.json(), indent=2)
    except Exception as exc:
        return json.dumps({"error": f"Failed to fetch checkin stats: {exc}"})


@tool
def get_dynamic_pricing(event_id: str) -> str:
    """Get real-time dynamic surge pricing multiplier and demand tier for an event.

    Args:
        event_id: The UUID of the event.
    """
    url = f"{EVERATO_API_URL}/pulse/events/{event_id}/pricing"
    try:
        resp = httpx.get(url, headers=_headers(), timeout=10.0)
        return json.dumps(resp.json(), indent=2)
    except Exception as exc:
        return json.dumps({"error": f"Failed to fetch dynamic pricing: {exc}"})


ALL_TOOLS = [
    list_events,
    get_event_details,
    create_event_in_everato,
    get_dashboard_analytics,
    get_event_checkin_stats,
    get_dynamic_pricing,
]
