"""
AI Service nhận diện món ăn (FastAPI + ONNX Runtime) - dùng cho UC13.

Cần 2 file đặt cùng thư mục với main.py:
  best_model.onnx (xuất từ best_model.pt bằng export_onnx.py)
  classes.json    (tạo bởi merge_datasets.py)

Chạy:
  pip install -r requirements.txt
  uvicorn main:app --host 127.0.0.1 --port 8000

Kiểm thử nhanh: mở http://127.0.0.1:8000/docs -> POST /predict -> Try it out.

Biến môi trường (không bắt buộc):
  MODEL_PATH, CLASSES_PATH, CONF_THRESHOLD (mặc định 0.30), MAX_IMAGE_MB (mặc định 5)
"""
import io
import json
import os
from pathlib import Path

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError

BASE = Path(__file__).resolve().parent
MODEL_PATH = Path(os.getenv("MODEL_PATH", BASE / "best_model.onnx"))
CLASSES_PATH = Path(os.getenv("CLASSES_PATH", BASE / "classes.json"))
CONF_THRESHOLD = float(os.getenv("CONF_THRESHOLD", "0.30"))  # UC13: dưới 30% = không nhận diện được
MAX_BYTES = int(os.getenv("MAX_IMAGE_MB", "5")) * 1024 * 1024  # UC13: tối đa 5MB
ALLOWED_TYPES = {"image/jpeg", "image/png"}                    # UC13: JPG/PNG
TOP_K = 3

# Giới hạn số luồng để tiết kiệm RAM trên server miễn phí (Render 512MB)
sess_options = ort.SessionOptions()
sess_options.intra_op_num_threads = 1
sess_options.inter_op_num_threads = 1

session = ort.InferenceSession(
    str(MODEL_PATH),
    sess_options=sess_options,
    providers=["CPUExecutionProvider"],
)
input_meta = session.get_inputs()[0]
output_meta = session.get_outputs()[0]
input_name = input_meta.name
output_name = output_meta.name
size = int(input_meta.shape[2])

meta = sorted(json.loads(CLASSES_PATH.read_text(encoding="utf-8")), key=lambda c: c["index"])
if isinstance(output_meta.shape[1], int) and len(meta) != output_meta.shape[1]:
    raise RuntimeError(
        "Số lớp trong classes.json không khớp với best_model.onnx. "
        "Hãy dùng đúng classes.json tương ứng với mô hình đã xuất."
    )

classes = [c["slug"] for c in meta]
names = {c["slug"]: c.get("name", c["slug"]) for c in meta}

MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
BILINEAR = getattr(Image, "Resampling", Image).BILINEAR


def preprocess_image(img: Image.Image) -> np.ndarray:
    """Tiền xử lý giống hệt tập val/test lúc huấn luyện (Resize -> CenterCrop -> Normalize)."""
    resize_short = int(size * 256 / 224)
    w, h = img.size
    if w <= h:
        new_w = resize_short
        new_h = int(round(h * resize_short / w))
    else:
        new_h = resize_short
        new_w = int(round(w * resize_short / h))

    img = img.resize((new_w, new_h), BILINEAR)

    left = (new_w - size) // 2
    top = (new_h - size) // 2
    img = img.crop((left, top, left + size, top + size))

    arr = np.asarray(img, dtype=np.float32) / 255.0
    arr = (arr - MEAN) / STD
    return np.transpose(arr, (2, 0, 1))[None, ...]


app = FastAPI(title="AI Service nhận diện món ăn (ONNX)")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "runtime": "onnxruntime",
        "img_size": size,
        "num_classes": len(classes),
    }


@app.post("/predict")
def predict(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=415, detail="Chỉ chấp nhận ảnh JPG hoặc PNG")

    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Ảnh vượt quá {MAX_BYTES // (1024 * 1024)}MB",
        )

    try:
        img = Image.open(io.BytesIO(data))
        img = ImageOps.exif_transpose(img).convert("RGB")  # xoay đúng chiều ảnh chụp từ điện thoại
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(status_code=400, detail="Ảnh không hợp lệ")

    x = preprocess_image(img)
    logits = session.run([output_name], {input_name: x})[0][0]

    logits = logits - np.max(logits)
    exp = np.exp(logits)
    probs = exp / np.sum(exp)

    top_idx = np.argsort(probs)[::-1][:TOP_K]
    predictions = [
        {
            "slug": classes[i],
            "name": names[classes[i]],
            "confidence": round(float(probs[i]) * 100, 1),
        }
        for i in top_idx
    ]
    recognized = float(probs[top_idx[0]]) >= CONF_THRESHOLD
    return {
        "recognized": recognized,
        "predictions": predictions,
        "message": None if recognized else "Không nhận diện được món ăn trong ảnh",
    }
