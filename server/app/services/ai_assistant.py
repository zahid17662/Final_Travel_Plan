import json
import logging
import re
from typing import Any, Dict, List

from google import genai
from google.genai import types
from google.genai.errors import APIError

from app.core import config

logger = logging.getLogger("ai_assistant")

_DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite"
_TIMEOUT_MS = 20_000
_MAX_SUGGESTIONS = 6

_JSON_OBJECT_RE = re.compile(r"\{.*\}", re.DOTALL)
_BULLET_LINE_RE = re.compile(
    r"^(?:[-*•]|\d+[.)])\s+\*{0,2}([^:*(\n–—-]+?)\*{0,2}"
    r"(?:\s*\(([^)]+)\))?"
    r"(?:\s*[:\-–—]\s*(.+))?$"
)


class AIAssistantError(Exception):
    """Raised for any failure generating AI suggestions. The message is always safe to show
    a user or log -- it never includes the API key or raw provider error bodies that might.
    """


def _format_existing_places(existing_places: List[Dict[str, Any]]) -> str:
    formatted = []
    for place in existing_places:
        name = (place.get("name") or "").strip()
        if not name:
            continue
        category = (place.get("category") or "").strip()
        formatted.append(f"{name} ({category})" if category else name)
    return ", ".join(formatted) or "none yet"


def _build_prompt(destination: str, existing_places: List[Dict[str, Any]], prompt: str) -> str:
    already_added = _format_existing_places(existing_places)
    return (
        "You are a concise, knowledgeable travel planning assistant.\n"
        f"Destination: {destination}\n"
        f"Places already in itinerary: {already_added}\n"
        f"Traveler request: {prompt}\n\n"
        "Respond with ONLY a valid JSON object (no markdown fences, no extra prose) matching:\n"
        '{"message": "<a helpful 2-4 sentence reply tailored to their request>", '
        '"suggestions": [{"name": "<place name>", "category": "<1-2 word category>", '
        '"rating": <number between 1.0 and 5.0>, "note": "<one short sentence>"}]}\n'
        "Provide 3 to 6 concrete place suggestions in or near the destination, avoiding any "
        "places already in the itinerary. If the traveler asks something non-place-specific "
        '(such as a packing checklist or general tip), answer in "message" and return '
        'an empty "suggestions" array.'
    )


def _strip_code_fences(text: str) -> str:
    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = stripped.split("\n", 1)[1] if "\n" in stripped else stripped[3:]
        if stripped.endswith("```"):
            stripped = stripped[:-3]
        stripped = stripped.removeprefix("json\n").removeprefix("json")
    return stripped.strip()


def _normalize_suggestion(raw: Dict[str, Any]) -> Dict[str, Any] | None:
    name = str(raw.get("name") or "").strip()
    if not name:
        return None
    category = str(raw.get("category") or "Attraction").strip() or "Attraction"
    note = str(raw.get("note") or "").strip()
    try:
        rating = float(raw.get("rating", 4.5))
    except (TypeError, ValueError):
        rating = 4.5
    rating = round(max(1.0, min(5.0, rating)), 1)
    return {
        "name": name,
        "category": category,
        "rating": rating,
        "note": note,
    }


def _parse_json_payload(parsed: Any) -> Dict[str, Any] | None:
    if not isinstance(parsed, dict):
        return None
    message = parsed.get("message")
    raw_suggestions = parsed.get("suggestions")
    if not isinstance(message, str) or not message.strip():
        return None
    if raw_suggestions is None:
        raw_suggestions = []
    if not isinstance(raw_suggestions, list):
        return None

    suggestions: List[Dict[str, Any]] = []
    for item in raw_suggestions:
        if isinstance(item, dict):
            normalized = _normalize_suggestion(item)
            if normalized is not None:
                suggestions.append(normalized)
        if len(suggestions) >= _MAX_SUGGESTIONS:
            break

    return {"message": message.strip(), "suggestions": suggestions}


def _fallback_parse_text(raw_text: str) -> Dict[str, Any]:
    """Fallback parser when Gemini ignores JSON formatting and returns prose or bullets."""
    cleaned = _strip_code_fences(raw_text)

    # Fallback 1: extract an embedded JSON object surrounded by prose.
    match = _JSON_OBJECT_RE.search(cleaned)
    if match:
        try:
            embedded = json.loads(match.group(0))
            parsed = _parse_json_payload(embedded)
            if parsed is not None:
                return parsed
        except (TypeError, ValueError, json.JSONDecodeError):
            pass

    # Fallback 2: extract bulleted suggestions from plain text and return prose as message.
    suggestions: List[Dict[str, Any]] = []
    for line in cleaned.splitlines():
        line_match = _BULLET_LINE_RE.match(line.strip())
        if not line_match:
            continue
        name = line_match.group(1).strip()
        category = (line_match.group(2) or "Attraction").strip()
        note = (line_match.group(3) or "").strip()
        if name and len(name) <= 100:
            suggestions.append(
                {
                    "name": name,
                    "category": category,
                    "rating": 4.5,
                    "note": note,
                }
            )
        if len(suggestions) >= _MAX_SUGGESTIONS:
            break

    return {"message": cleaned, "suggestions": suggestions}


def _parse_gemini_response(raw_text: str) -> Dict[str, Any]:
    if not raw_text or not raw_text.strip():
        raise AIAssistantError("The AI service returned an empty response. Please try again.")

    cleaned = _strip_code_fences(raw_text)
    try:
        direct = json.loads(cleaned)
        parsed = _parse_json_payload(direct)
        if parsed is not None:
            return parsed
    except (TypeError, ValueError, json.JSONDecodeError):
        pass

    return _fallback_parse_text(raw_text)


def generate_suggestions(
    destination: str,
    existing_places: List[Dict[str, Any]],
    prompt: str,
) -> Dict[str, Any]:
    """Ask Gemini for 3-6 place suggestions tailored to this trip.

    Returns {"message": str, "suggestions": [{"name","category","rating","note"}, ...]}.
    Raises AIAssistantError with a sanitized message (never the API key) on any failure.
    """
    api_key = (config.GEMINI_API_KEY or "").strip()
    if not api_key:
        raise AIAssistantError("The AI Assistant is not configured yet (no Gemini API key set).")

    instruction = _build_prompt(destination, existing_places, prompt)
    model_name = (getattr(config, "GEMINI_MODEL", None) or _DEFAULT_GEMINI_MODEL).strip()

    try:
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=_TIMEOUT_MS),
        )
        response = client.models.generate_content(
            model=model_name,
            contents=instruction,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7,
            ),
        )
    except APIError as exc:
        logger.warning("Gemini API error (status=%s)", getattr(exc, "code", "unknown"))
        raise AIAssistantError("The AI service is temporarily unavailable. Please try again shortly.")
    except (TimeoutError, OSError):
        logger.warning("Gemini request timed out or failed at network layer")
        raise AIAssistantError("Could not reach the AI service right now. Please try again shortly.")
    except Exception:
        logger.warning("Unexpected failure calling Gemini SDK")
        raise AIAssistantError("Something went wrong generating suggestions. Please try again.")

    raw_text = getattr(response, "text", None) or ""
    return _parse_gemini_response(raw_text)
