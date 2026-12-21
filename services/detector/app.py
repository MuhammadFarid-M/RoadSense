"""Reference YOLO inference service for RoadSense (see docs/DETECTION_API.md).

Run:  MODEL_PATH=weights/pothole.pt uvicorn app:app --port 8001
Then set DETECTION_API_URL=http://localhost:8001/detect in RoadSense's .env
"""
import io
import os

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from PIL import Image

MODEL_PATH = os.environ.get("MODEL_PATH")
API_KEY = os.environ.get("DETECTION_API_KEY")
CONF = float(os.environ.get("CONFIDENCE", "0.25"))

if not MODEL_PATH or not os.path.exists(MODEL_PATH):
    raise SystemExit("Set MODEL_PATH to a trained YOLO pothole weights file (.pt). None is bundled.")

from ultralytics import YOLO  # noqa: E402  (imported after the guard so the error above is clear)

model = YOLO(MODEL_PATH)
app = FastAPI(title="RoadSense detector")


@app.post("/detect")
async def detect(image: UploadFile = File(...), authorization: str | None = Header(default=None)):
    if API_KEY and authorization != f"Bearer {API_KEY}":
        raise HTTPException(401, "Unauthorized")
    try:
        img = Image.open(io.BytesIO(await image.read())).convert("RGB")
    except Exception:
        raise HTTPException(400, "Not a valid image")
    result = model.predict(img, conf=CONF, verbose=False)[0]
    detections = []
    for box in result.boxes:
        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
        detections.append({
            "bbox": {"x": x1, "y": y1, "width": x2 - x1, "height": y2 - y1},
            "confidence": float(box.conf[0]),
            "label": result.names[int(box.cls[0])],
            # width_cm / length_cm / depth_cm / severity intentionally omitted: plain object detection
            # cannot measure them. Add them here only if your model really estimates them.
        })
    return {"model": {"name": os.path.basename(MODEL_PATH), "version": "1"}, "image": {"width": img.width, "height": img.height}, "detections": detections}
