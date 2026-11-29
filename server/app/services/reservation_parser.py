import json
import logging
from typing import Any, Dict, Optional

from google import genai
from google.genai import types
from google.genai.errors import APIError

from app.core import config

logger = logging.getLogger("reservation_parser")

_DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite"
_TIMEOUT_MS = 20_000
_VALID_TYPES = {"flight", "hotel", "car", "restaurant", "activity"}


class ReservationParseError(Exception):
    """Raised for any failure parsing a pasted email. The message is always safe to show a
    user or log -- it never includes the API key or raw provider error bodies that might.
    """


def _build_prompt(raw_text: str) -> str:
    return (
        "Extract travel reservation details from this pasted confirmation email.\n"
        "Respond with ONLY a valid JSON object (no markdown fences, no extra prose) matching:\n"
        '{"type": "<one of: flight, hotel, car, restaurant, activity>", '
        '"title": "<a short descriptive title, e.g. airline + flight number + destination, '
        'or hotel name>", "confirmation_no": "<confirmation/booking number, or null if none>", '
        '"starts_at": "<ISO 8601 date-time of departure/check-in/reservation, or null if '
        'not determinable>", "cost": <total cost as a number, or null if not stated>, '
        '"notes": "<one short useful sentence, or null>"}\n'
        "If the email is not a travel confirmation at all, still return your best-guess "
        '"title" summarizing it and leave the other fields null.\n\n'
        f"Email:\n{raw_text}"
    )


def _normalize(raw: Dict[str, Any]) -> Dict[str, Any]:
    type_ = str(raw.get("type") or "").strip().lower()
    if type_ not in _VALID_TYPES:
        type_ = "activity"

    title = str(raw.get("title") or "").strip()

    confirmation_no = raw.get("confirmation_no")
    confirmation_no = str(confirmation_no).strip() if confirmation_no else None

    starts_at = raw.get("starts_at")
    starts_at = str(starts_at).strip() if starts_at else None

    cost: Optional[float]
    try:
        cost = float(raw["cost"]) if raw.get("cost") is not None else None
    except (TypeError, ValueError):
        cost = None

    notes = raw.get("notes")
    notes = str(notes).strip() or None if notes else None

    return {
        "type": type_,
        "title": title,
        "confirmation_no": confirmation_no,
        "starts_at": starts_at,
        "cost": cost,
        "notes": notes,
    }


def _strip_code_fences(text: str) -> str:
    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = stripped.split("\n", 1)[1] if "\n" in stripped else stripped[3:]
        if stripped.endswith("```"):
            stripped = stripped[:-3]
        stripped = stripped.removeprefix("json\n").removeprefix("json")
    return stripped.strip()


def parse_reservation_email(raw_text: str) -> Dict[str, Any]:
    """Extracts {"type","title","confirmation_no","starts_at","cost","notes"} from a pasted
    confirmation email via Gemini. Raises ReservationParseError (safe message, never the API
    key) on any failure, including when no usable title could be extracted at all.
    """
    api_key = (config.GEMINI_API_KEY or "").strip()
    if not api_key:
        raise ReservationParseError("The email import feature is not configured yet (no Gemini API key set).")

    model_name = (getattr(config, "GEMINI_MODEL", None) or _DEFAULT_GEMINI_MODEL).strip()

    try:
        client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=_TIMEOUT_MS))
        response = client.models.generate_content(
            model=model_name,
            contents=_build_prompt(raw_text),
            config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.2),
        )
    except APIError as exc:
        logger.warning("Gemini API error (status=%s)", getattr(exc, "code", "unknown"))
        raise ReservationParseError("The email import service is temporarily unavailable. Please try again shortly.")
    except (TimeoutError, OSError):
        logger.warning("Gemini request timed out or failed at network layer")
        raise ReservationParseError("Could not reach the email import service right now. Please try again shortly.")
    except Exception:
        logger.warning("Unexpected failure calling Gemini SDK")
        raise ReservationParseError("Something went wrong parsing that email. Please try again or fill the form manually.")

    raw_text_response = getattr(response, "text", None) or ""
    cleaned = _strip_code_fences(raw_text_response)
    try:
        parsed = json.loads(cleaned)
        if not isinstance(parsed, dict):
            raise ValueError("not a JSON object")
    except (TypeError, ValueError, json.JSONDecodeError):
        logger.warning("Could not parse Gemini response as JSON")
        raise ReservationParseError("Could not read that email. Please fill the form manually.")

    result = _normalize(parsed)
    if not result["title"]:
        raise ReservationParseError("Could not find enough details in that email. Please fill the form manually.")
    return result
