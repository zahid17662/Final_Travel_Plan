"""server/app/services/reservation_parser.py: extracts {type, title, confirmation_no,
starts_at, cost, notes} from a pasted confirmation email via Gemini. Mirrors
test_ai_assistant_service.py's mocking approach (mocks the google-genai client, no real key
or network call needed).
"""

import pytest

from app.services.reservation_parser import ReservationParseError, parse_reservation_email


class _FakeResponse:
    def __init__(self, text):
        self.text = text


def test_raises_when_no_api_key_configured(monkeypatch):
    monkeypatch.setattr("app.services.reservation_parser.config.GEMINI_API_KEY", None)
    with pytest.raises(ReservationParseError, match="not configured"):
        parse_reservation_email("Subject: Your flight\nConfirmation: ABC123")


def test_parses_a_realistic_flight_confirmation_email(monkeypatch):
    monkeypatch.setattr("app.services.reservation_parser.config.GEMINI_API_KEY", "fake-key")
    payload = (
        '{"type": "flight", "title": "Biman Bangladesh Airlines BG147 to Dubai", '
        '"confirmation_no": "K8D2LQ", "starts_at": "2026-12-05T18:40:00", "cost": 540.0, '
        '"notes": "Terminal 2, check-in closes 1hr before departure."}'
    )

    class _FakeModels:
        def generate_content(self, *, model, contents, config):
            return _FakeResponse(payload)

    class _FakeClient:
        def __init__(self, *, api_key, http_options):
            assert api_key == "fake-key"
            self.models = _FakeModels()

    monkeypatch.setattr("app.services.reservation_parser.genai.Client", _FakeClient)

    result = parse_reservation_email(
        "Subject: Your Biman Bangladesh Airlines booking\n"
        "Confirmation: K8D2LQ\nFlight BG147 departs 2026-12-05 18:40 to Dubai (DXB).\n"
        "Terminal 2. Check-in closes 1 hour before departure. Total paid: $540.00"
    )

    assert result == {
        "type": "flight",
        "title": "Biman Bangladesh Airlines BG147 to Dubai",
        "confirmation_no": "K8D2LQ",
        "starts_at": "2026-12-05T18:40:00",
        "cost": 540.0,
        "notes": "Terminal 2, check-in closes 1hr before departure.",
    }


def test_defaults_type_to_activity_when_unrecognized(monkeypatch):
    monkeypatch.setattr("app.services.reservation_parser.config.GEMINI_API_KEY", "fake-key")
    payload = '{"type": "something-weird", "title": "Mystery booking"}'

    class _FakeModels:
        def generate_content(self, *, model, contents, config):
            return _FakeResponse(payload)

    class _FakeClient:
        def __init__(self, *, api_key, http_options):
            self.models = _FakeModels()

    monkeypatch.setattr("app.services.reservation_parser.genai.Client", _FakeClient)

    result = parse_reservation_email("some garbled text")
    assert result["type"] == "activity"
    assert result["title"] == "Mystery booking"
    assert result["confirmation_no"] is None
    assert result["cost"] is None


def test_raises_when_no_title_could_be_extracted(monkeypatch):
    monkeypatch.setattr("app.services.reservation_parser.config.GEMINI_API_KEY", "fake-key")
    payload = '{"type": "flight"}'

    class _FakeModels:
        def generate_content(self, *, model, contents, config):
            return _FakeResponse(payload)

    class _FakeClient:
        def __init__(self, *, api_key, http_options):
            self.models = _FakeModels()

    monkeypatch.setattr("app.services.reservation_parser.genai.Client", _FakeClient)

    with pytest.raises(ReservationParseError):
        parse_reservation_email("totally garbled email with no useful info")


def test_raises_on_gemini_api_error(monkeypatch):
    monkeypatch.setattr("app.services.reservation_parser.config.GEMINI_API_KEY", "fake-key")
    from google.genai.errors import APIError

    class _FakeModels:
        def generate_content(self, *, model, contents, config):
            raise APIError(500, {"message": "boom"})

    class _FakeClient:
        def __init__(self, *, api_key, http_options):
            self.models = _FakeModels()

    monkeypatch.setattr("app.services.reservation_parser.genai.Client", _FakeClient)

    with pytest.raises(ReservationParseError):
        parse_reservation_email("some email text")


def test_error_message_never_contains_the_api_key(monkeypatch):
    monkeypatch.setattr("app.services.reservation_parser.config.GEMINI_API_KEY", "super-secret-key")

    class _FakeClient:
        def __init__(self, *, api_key, http_options):
            raise RuntimeError("boom")

    monkeypatch.setattr("app.services.reservation_parser.genai.Client", _FakeClient)

    with pytest.raises(ReservationParseError) as exc_info:
        parse_reservation_email("some email text")
    assert "super-secret-key" not in str(exc_info.value)
