"""Tests for server/app/services/ai_assistant.py using a mocked google.genai.Client."""

from types import SimpleNamespace

import pytest
from google.genai.errors import APIError

from app.services.ai_assistant import AIAssistantError, generate_suggestions


def _install_fake_client(monkeypatch, *, text=None, error=None, capture=None):
    class FakeModels:
        def generate_content(self, *, model, contents, config):
            if capture is not None:
                capture["model"] = model
                capture["contents"] = contents
                capture["config"] = config
            if error is not None:
                raise error
            return SimpleNamespace(text=text)

    class FakeClient:
        def __init__(self, *, api_key=None, http_options=None, **_kwargs):
            if capture is not None:
                capture["api_key"] = api_key
                capture["http_options"] = http_options
            self.models = FakeModels()

    monkeypatch.setattr("app.services.ai_assistant.genai.Client", FakeClient)


def test_raises_when_no_api_key_configured(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", None)
    with pytest.raises(AIAssistantError, match="not configured"):
        generate_suggestions(destination="Paris, France", existing_places=[], prompt="food spots")


def test_parses_successful_gemini_json_and_passes_categories(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", "fake-key")
    payload = (
        '{"message": "Here are some picks for Paris.", '
        '"suggestions": [{"name": "Le Comptoir", "category": "Restaurant", "rating": 4.6, '
        '"note": "Classic bistro fare."}, '
        '{"name": "Cafe de Flore", "category": "Cafe", "rating": 9.9, "note": "Historic cafe."}]}'
    )
    capture = {}
    _install_fake_client(monkeypatch, text=payload, capture=capture)

    result = generate_suggestions(
        destination="Paris, France",
        existing_places=[{"name": "Louvre", "category": "Museum"}],
        prompt="food spots",
    )

    assert capture["api_key"] == "fake-key"
    assert capture["model"] == "gemini-3.1-flash-lite"
    assert "Louvre (Museum)" in capture["contents"]
    assert result["message"] == "Here are some picks for Paris."
    assert result["suggestions"] == [
        {"name": "Le Comptoir", "category": "Restaurant", "rating": 4.6, "note": "Classic bistro fare."},
        {"name": "Cafe de Flore", "category": "Cafe", "rating": 5.0, "note": "Historic cafe."},
    ]


def test_strips_markdown_code_fences_before_parsing(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", "fake-key")
    fenced = '```json\n{"message": "ok", "suggestions": []}\n```'
    _install_fake_client(monkeypatch, text=fenced)

    result = generate_suggestions(destination="Rome", existing_places=[], prompt="packing list")
    assert result == {"message": "ok", "suggestions": []}


def test_fallback_parser_extracts_embedded_json_from_prose(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", "fake-key")
    mixed = (
        "Sure! Here is your plan:\n"
        '{"message": "Top spots in Rome.", '
        '"suggestions": [{"name": "Trastevere", "category": "Neighborhood", "rating": 4.8, "note": "Charming evening strolls."}]}\n'
        "Have a great trip!"
    )
    _install_fake_client(monkeypatch, text=mixed)

    result = generate_suggestions(destination="Rome", existing_places=[], prompt="evening walks")
    assert result["message"] == "Top spots in Rome."
    assert len(result["suggestions"]) == 1
    assert result["suggestions"][0]["name"] == "Trastevere"


def test_fallback_parser_handles_plain_bulleted_text_gracefully(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", "fake-key")
    plain = (
        "Great choices for Lisbon:\n"
        "- Alfama (District): Cobblestone streets and viewpoints.\n"
        "- Time Out Market (Food Hall): Great variety of local dishes."
    )
    _install_fake_client(monkeypatch, text=plain)

    result = generate_suggestions(destination="Lisbon", existing_places=[], prompt="highlights")
    assert "Great choices for Lisbon" in result["message"]
    assert [s["name"] for s in result["suggestions"]] == ["Alfama", "Time Out Market"]
    assert result["suggestions"][0]["category"] == "District"


def test_raises_on_gemini_api_error_without_leaking_key(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", "super-secret-key")
    _install_fake_client(
        monkeypatch,
        error=APIError(429, {"error": {"message": "Quota exceeded for super-secret-key"}}),
    )

    with pytest.raises(AIAssistantError) as exc_info:
        generate_suggestions(destination="Rome", existing_places=[], prompt="anything")
    assert "super-secret-key" not in str(exc_info.value)


def test_raises_on_timeout_without_leaking_key(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", "super-secret-key")
    _install_fake_client(monkeypatch, error=TimeoutError("timed out with super-secret-key"))

    with pytest.raises(AIAssistantError) as exc_info:
        generate_suggestions(destination="Rome", existing_places=[], prompt="anything")
    assert "super-secret-key" not in str(exc_info.value)


def test_raises_when_model_returns_empty_text(monkeypatch):
    monkeypatch.setattr("app.services.ai_assistant.config.GEMINI_API_KEY", "fake-key")
    _install_fake_client(monkeypatch, text="   ")

    with pytest.raises(AIAssistantError, match="empty response"):
        generate_suggestions(destination="Rome", existing_places=[], prompt="anything")
