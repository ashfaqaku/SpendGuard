"""Tests for invoice-service.

The LLM call is mocked so tests run without a real NVIDIA API key or network.
Run:  pytest -q  (from invoice-service/)
"""

import json
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from main import app, _call_nvidia

client = TestClient(app)

# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------
def test_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"


# ---------------------------------------------------------------------------
# Auth (when SERVICE_API_KEY is set)
# ---------------------------------------------------------------------------
def test_extract_requires_api_key(monkeypatch):
    monkeypatch.setenv("SERVICE_API_KEY", "secret123")
    monkeypatch.delenv("NVIDIA_API_KEY", raising=False)
    # Re-import to pick up env; simpler: just check auth header behaviour via
    # the dependency by hitting the endpoint without a key.
    resp = client.post("/extract", files={"file": ("inv.pdf", b"%PDF-1.4 fake", "application/pdf")})
    assert resp.status_code == 401
    assert "API key" in resp.json()["detail"]


def test_extract_with_valid_api_key(monkeypatch):
    monkeypatch.setenv("SERVICE_API_KEY", "secret123")
    # No NVIDIA key set -> extraction should return 500 config error, not 401
    monkeypatch.delenv("NVIDIA_API_KEY", raising=False)
    resp = client.post(
        "/extract",
        files={"file": ("inv.pdf", b"%PDF-1.4 fake", "application/pdf")},
        headers={"X-API-Key": "secret123"},
    )
    assert resp.status_code == 500
    assert "NVIDIA_API_KEY" in resp.json()["detail"]


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------
def test_unsupported_file_type():
    resp = client.post(
        "/extract",
        files={"file": ("notes.txt", b"hello", "text/plain")},
        headers={"X-API-Key": "x"},
    )
    assert resp.status_code == 400
    assert "Unsupported" in resp.json()["detail"]


def test_empty_file():
    resp = client.post(
        "/extract",
        files={"file": ("empty.pdf", b"", "application/pdf")},
        headers={"X-API-Key": "x"},
    )
    assert resp.status_code == 400


# ---------------------------------------------------------------------------
# LLM call is mocked — success path
# ---------------------------------------------------------------------------
@patch("main.get_nvidia_client")
def test_extract_text_pdf_success(mock_get_client, monkeypatch):
    monkeypatch.setenv("NVIDIA_API_KEY", "nvapi-fake-key")
    monkeypatch.setenv("SERVICE_API_KEY", "")
    mock_client = MagicMock()
    mock_choice = MagicMock()
    mock_choice.message.content = json.dumps({
        "vendor": "Acme Corp",
        "invoice_number": "INV-100",
        "invoice_date": "2024-01-15",
        "due_date": "2024-02-15",
        "currency": "USD",
        "subtotal": 90.0,
        "tax": 10.0,
        "total": 100.0,
        "line_items": [{"description": "Seats", "quantity": 10, "unit_price": 9.0, "amount": 90.0}],
        "confidence_score": 0.95,
        "needs_review": False,
    })
    mock_response = MagicMock()
    mock_response.choices = [mock_choice]
    mock_client.chat.completions.create.return_value = mock_response
    mock_get_client.return_value = mock_client

    # Minimal PDF-ish bytes (pdfplumber will fail to parse text -> vision path).
    # To exercise the text path we'd need a real PDF; here we just confirm the
    # happy path returns parsed data via the vision fallback with an image.
    resp = client.post(
        "/extract",
        files={"file": ("inv.png", b"\x89PNG fake image bytes", "image/png")},
        headers={"X-API-Key": "x"},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["success"] is True
    assert data["invoice"]["vendor"] == "Acme Corp"
    assert data["invoice"]["total"] == 100.0
    assert data["method"] == "vision"


# ---------------------------------------------------------------------------
# LLM call mocked — invalid JSON -> graceful failure
# ---------------------------------------------------------------------------
@patch("main.get_nvidia_client")
def test_extract_invalid_json_graceful(mock_get_client, monkeypatch):
    monkeypatch.setenv("NVIDIA_API_KEY", "nvapi-fake-key")
    monkeypatch.setenv("SERVICE_API_KEY", "")
    mock_client = MagicMock()
    mock_choice = MagicMock()
    mock_choice.message.content = "not json at all"
    mock_response = MagicMock()
    mock_response.choices = [mock_choice]
    mock_client.chat.completions.create.return_value = mock_response
    mock_get_client.return_value = mock_client

    resp = client.post(
        "/extract",
        files={"file": ("inv.png", b"\x89PNG fake", "image/png")},
        headers={"X-API-Key": "x"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is False
    assert "parse" in data["error"].lower()
