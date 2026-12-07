"""LangChain + Gemini agent orchestrator for Everato AI Copilot."""

import os
from typing import Any

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage, ToolMessage
from langchain_google_genai import ChatGoogleGenerativeAI

from tools import ALL_TOOLS, request_admin_id, request_auth_token

load_dotenv()

SYSTEM_PROMPT = """You are Everato AI Copilot, an intelligent event operations assistant.
You have direct access to custom tools that call Everato's Go REST API.

Rules:
- When the user asks to create an event from a prompt, immediately call `create_event_in_everato` with sensible, complete defaults (ISO 8601 UTC dates in 2026/2027, realistic ticket tiers whose quantities sum to total_seats, concise description under 500 chars).
- When the user asks about events, analytics, pricing, or attendance, call the appropriate tool(s) first before answering.
- Always summarize clearly what actions were taken and present real data returned by the tools.
"""


def build_llm(model_name: str | None = None):
    api_key = os.getenv("GEMINI_API_KEY", "")
    model = model_name or os.getenv("GEMINI_MODEL", "gemini-flash-latest")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set in environment")
    return ChatGoogleGenerativeAI(
        model=model,
        google_api_key=api_key,
        temperature=0.2,
        max_retries=1,
        timeout=20,
    )


def _invoke_with_fallback(messages: list[Any]):
    primary = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
    candidates = [primary]
    for fb in ("gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"):
        if fb not in candidates:
            candidates.append(fb)

    last_exc: Exception | None = None
    for model_name in candidates:
        try:
            llm = build_llm(model_name).bind_tools(ALL_TOOLS)
            return llm.invoke(messages)
        except Exception as exc:
            last_exc = exc
            err_str = str(exc)
            if any(k in err_str for k in ("503", "504", "429", "404", "NOT_FOUND", "UNAVAILABLE", "DEADLINE_EXCEEDED", "timed out")):
                continue
            raise
    if last_exc is not None:
        raise last_exc
    raise RuntimeError("No Gemini models available")


def run_copilot(
    prompt: str,
    auth_token: str = "",
    admin_id: str = "",
    max_steps: int = 5,
) -> dict[str, Any]:
    """Execute a LangChain tool-calling loop with Gemini against Everato's API."""
    tok_reset = request_auth_token.set(auth_token)
    adm_reset = request_admin_id.set(admin_id)
    try:
        tool_map = {t.name: t for t in ALL_TOOLS}

        messages: list[Any] = [
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(content=prompt),
        ]
        tool_calls_log: list[dict[str, Any]] = []

        for _ in range(max_steps):
            ai_msg = _invoke_with_fallback(messages)
            messages.append(ai_msg)

            if not getattr(ai_msg, "tool_calls", None):
                return {
                    "reply": _extract_text(ai_msg.content),
                    "tool_calls": tool_calls_log,
                }

            for tc in ai_msg.tool_calls:
                name = tc["name"]
                args = tc["args"]
                tool_fn = tool_map.get(name)
                if tool_fn is None:
                    result = f"Unknown tool: {name}"
                else:
                    result = tool_fn.invoke(args)

                tool_calls_log.append(
                    {"tool": name, "args": args, "output": result}
                )
                messages.append(
                    ToolMessage(content=str(result), tool_call_id=tc["id"])
                )

        # Final synthesis if max_steps reached
        final_msg = _invoke_with_fallback(messages)
        return {
            "reply": _extract_text(final_msg.content),
            "tool_calls": tool_calls_log,
        }
    finally:
        request_auth_token.reset(tok_reset)
        request_admin_id.reset(adm_reset)


def _extract_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for item in content:
            if isinstance(item, dict) and "text" in item:
                parts.append(item["text"])
            elif isinstance(item, str):
                parts.append(item)
        return "\n".join(parts)
    return str(content)
