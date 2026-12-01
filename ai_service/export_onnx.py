"""
Xuất mô hình PyTorch (best_model.pt) sang định dạng ONNX (best_model.onnx)
để chạy nhẹ hơn bằng onnxruntime trên Render Free (giới hạn 512MB RAM).
"""
from pathlib import Path
import numpy as np
import onnxruntime as ort
import torch
import torch.nn as nn
from torchvision import models

BASE = Path(__file__).resolve().parent
PT_PATH = BASE / "best_model.pt"
ONNX_PATH = BASE / "best_model.onnx"


def build_model(arch, num_classes, state_dict=None):
    """Dựng lại đúng kiến trúc lúc huấn luyện."""
    m = models.get_model(arch, weights=None)
    if arch.startswith("efficientnet"):
        in_features = m.classifier[1].in_features
        if state_dict is not None and "classifier.1.1.weight" in state_dict:
            m.classifier[1] = nn.Sequential(nn.Dropout(0.3), nn.Linear(in_features, num_classes))
        else:
            m.classifier[1] = nn.Linear(in_features, num_classes)
    elif arch == "convnext_tiny":
        m.classifier[2] = nn.Linear(m.classifier[2].in_features, num_classes)
    else:
        m.fc = nn.Linear(m.fc.in_features, num_classes)
    return m


def main():
    ckpt = torch.load(PT_PATH, map_location="cpu")
    classes = ckpt["classes"]
    arch = ckpt["arch"]
    size = int(ckpt["img_size"])

    model = build_model(arch, len(classes), ckpt.get("model"))
    model.load_state_dict(ckpt["model"])
    model.eval()

    dummy = torch.randn(1, 3, size, size)

    # dynamo=False để xuất ra 1 file .onnx duy nhất (không tách file .data)
    torch.onnx.export(
        model,
        dummy,
        str(ONNX_PATH),
        export_params=True,
        opset_version=17,
        do_constant_folding=True,
        input_names=["input"],
        output_names=["logits"],
        dynamo=False,
    )
    print(f"Đã xuất thành công: {ONNX_PATH} ({ONNX_PATH.stat().st_size / 1024 / 1024:.2f} MB)")

    with torch.inference_mode():
        pt_out = model(dummy).numpy()

    sess = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
    ort_out = sess.run(["logits"], {"input": dummy.numpy()})[0]
    max_diff = float(np.max(np.abs(pt_out - ort_out)))
    print(f"Sai số tối đa giữa PyTorch và ONNX: {max_diff:.2e}")


if __name__ == "__main__":
    main()
