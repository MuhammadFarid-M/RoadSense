# Pothole detection API contract

RoadSense never invents detections. The web app calls its own `POST /api/detect`, which forwards the image to the
inference service in `DETECTION_API_URL`. If that variable is empty the UI shows **Demo mode** and no analysis happens.

Any service can be plugged in (YOLOv8/v11, ONNX runtime, a cloud endpoint behind a thin adapter) as long as it follows this contract — **no frontend change is needed**.

## Request
`POST {DETECTION_API_URL}` — `multipart/form-data`, field `image` (JPEG/PNG/WebP). Optional header `Authorization: Bearer {DETECTION_API_KEY}`.

## Response (200, JSON)
```json
{
  "model": { "name": "yolov8n-pothole", "version": "1.0" },
  "image": { "width": 1280, "height": 720 },
  "detections": [
    {
      "bbox": { "x": 410, "y": 380, "width": 220, "height": 90 },
      "confidence": 0.91,
      "label": "pothole",
      "width_cm": 42, "length_cm": 60, "depth_cm": 11.5,
      "severity": "high"
    }
  ]
}
```
* `bbox` is in **pixels** of the original image (top-left origin). RoadSense normalises it.
* `confidence` is 0–1. `label`, `width_cm`, `length_cm`, `depth_cm`, `severity` are **optional** — only send what the model really measures.
* Severity: if `depth_cm` is present RoadSense classifies it with the admin-configurable thresholds
  (default **High > 10 cm, Medium 5–10 cm, Low < 5 cm**). Otherwise a model-provided `severity` (`high|medium|low`) is used.
  If neither is present the user is asked to choose the severity.
* An empty `detections` array means "no pothole found".

Non-2xx or malformed responses are shown to the user as a clear error; they can still report manually.

## Reference implementation
`services/detector` — FastAPI + Ultralytics YOLO. You must supply trained pothole weights (`MODEL_PATH`); none are bundled.
Plain YOLO detection gives boxes + confidence only (no real-world depth), so severity will be chosen by the user unless your model estimates depth.
