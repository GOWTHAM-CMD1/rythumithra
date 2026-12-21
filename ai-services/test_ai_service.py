import base64
import io
from fastapi.testclient import TestClient
from PIL import Image

from main import INTERNAL_SECRET, app

client = TestClient(app)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_rejects_unauthorized_internal_caller():
    res = client.post(
        "/ai/assistant/chat",
        json={"question": "How to manage paddy water?", "locale": "en", "context_chunks": []},
    )
    assert res.status_code == 401


def test_grounded_chat_and_uncertainty_escalation():
    res_uncertain = client.post(
        "/ai/assistant/chat",
        headers={"X-Internal-Secret": INTERNAL_SECRET},
        json={"question": "Unknown rare exotic crop virus?", "locale": "en", "context_chunks": []},
    )
    assert res_uncertain.status_code == 200
    data_uncertain = res_uncertain.json()
    assert data_uncertain["confidence"] < 0.65
    assert data_uncertain["escalate_to_expert"] is True


def test_disease_triage_validates_image_and_safety():
    img = Image.new("RGB", (128, 128), color=(45, 130, 55))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")

    res = client.post(
        "/ai/disease-triage",
        headers={"X-Internal-Secret": INTERNAL_SECRET},
        json={
            "crop_name": "Paddy",
            "image_base64": b64,
            "mime_type": "image/png",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["escalate_recommended"] is True
    assert "never a guaranteed diagnosis" in body["safety_disclaimer"]
