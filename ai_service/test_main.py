"""Contract tests for the FastAPI endpoints with a tiny in-memory ONNX stub."""
import importlib.util
import io
import json
import sys
import types
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image


@pytest.fixture
def client(tmp_path, monkeypatch):
    model_path = tmp_path / "stub.onnx"
    model_path.touch()
    classes_path = tmp_path / "classes.json"
    classes_path.write_text(json.dumps([
        {"index": 0, "slug": "pho", "name": "Phở"},
        {"index": 1, "slug": "bun-bo", "name": "Bún bò"},
    ]), encoding="utf-8")
    monkeypatch.setenv("MODEL_PATH", str(model_path))
    monkeypatch.setenv("CLASSES_PATH", str(classes_path))

    class Session:
        def __init__(self, *_args, **_kwargs): pass
        def get_inputs(self): return [types.SimpleNamespace(name="image", shape=[1, 3, 32, 32])]
        def get_outputs(self): return [types.SimpleNamespace(name="logits", shape=[1, 2])]
        def run(self, _names, _feed): return [np.array([[5.0, 1.0]], dtype=np.float32)]

    ort_stub = types.ModuleType("onnxruntime")
    ort_stub.SessionOptions = lambda: types.SimpleNamespace(intra_op_num_threads=0, inter_op_num_threads=0)
    ort_stub.InferenceSession = Session
    monkeypatch.setitem(sys.modules, "onnxruntime", ort_stub)
    spec = importlib.util.spec_from_file_location("ai_service_test_main", Path(__file__).with_name("main.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return TestClient(module.app)


def jpeg_bytes():
    image = Image.new("RGB", (48, 32), color=(120, 80, 40))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG")
    return buffer.getvalue()


def test_health_and_valid_jpeg_prediction(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["num_classes"] == 2
    response = client.post("/predict", files={"file": ("meal.jpg", jpeg_bytes(), "image/jpeg")})
    assert response.status_code == 200
    assert response.json()["recognized"] is True
    assert response.json()["predictions"][0]["slug"] == "pho"


def test_rejects_unsupported_content_type_and_invalid_image(client):
    assert client.post("/predict", files={"file": ("meal.webp", b"x", "image/webp")}).status_code == 415
    response = client.post("/predict", files={"file": ("meal.jpg", b"not an image", "image/jpeg")})
    assert response.status_code == 400
