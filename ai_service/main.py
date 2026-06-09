import os
import time
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
import requests
from PIL import Image, ImageDraw
import numpy as np
import io

app = FastAPI(title="Pothole Detection AI Microservice")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Set up storage directories
MEDIA_DIR = os.path.join("..", "media")
ORIGINAL_DIR = os.path.join(MEDIA_DIR, "uploads", "images")
ANNOTATED_DIR = os.path.join(MEDIA_DIR, "uploads", "annotated")

os.makedirs(ORIGINAL_DIR, exist_ok=True)
os.makedirs(ANNOTATED_DIR, exist_ok=True)

# Try loading YOLOv8 model
yolo_model = None
model_loaded = False

# Paths to search for weights
WEIGHTS_PATHS = [
    os.path.join("..", "yolov8", "model1_50epoch.pt"),
    os.path.join("yolov8", "model1_50epoch.pt"),
    os.path.join("..", "legacy", "yolov8", "model1_50epoch.pt"),
]

try:
    from ultralytics import YOLO
    for path in WEIGHTS_PATHS:
        if os.path.exists(path):
            print(f"Loading YOLOv8 weights from: {path}")
            yolo_model = YOLO(path)
            model_loaded = True
            break
    if not yolo_model:
        print("YOLOv8 weights file not found. Running in MOCK/FALLBACK mode.")
except Exception as e:
    print(f"Could not load ultralytics YOLO: {e}. Running in MOCK/FALLBACK mode.")

def reverse_geocode(lat: float, lon: float):
    url = "https://nominatim.openstreetmap.org/reverse"
    params = {'lat': lat, 'lon': lon, 'format': 'json', 'zoom': 18}
    headers = {'User-Agent': 'pothole-detection-microservice'}
    try:
        response = requests.get(url, params=params, headers=headers, timeout=5)
        if response.status_code == 200:
            data = response.json()
            address = data.get('display_name', '')
            addr_info = data.get('address', {})
            area = addr_info.get('suburb') or addr_info.get('locality') or addr_info.get('neighborhood') or addr_info.get('city_district') or addr_info.get('county')
            return address, area
    except Exception as e:
        print(f"Geocoding error: {e}")
    return "", ""

@app.post("/detect")
async def detect_potholes(
    image: UploadFile = File(...),
    latitude: float = Form(None),
    longitude: float = Form(None)
):
    try:
        # Read uploaded image bytes
        image_bytes = await image.read()
        pil_image = Image.open(io.BytesIO(image_bytes))
        
        # Save original image
        filename = f"report_{int(time.time())}_{image.filename}"
        original_path = os.path.join(ORIGINAL_DIR, filename)
        pil_image.save(original_path)
        
        # Bounding box results & detection state
        potholes = []
        annotated_filename = None
        severity = "Low"
        
        if model_loaded and yolo_model:
            # Run YOLOv8 detection
            results = yolo_model.predict(source=original_path, save=False)
            boxes = results[0].boxes
            
            if len(boxes) > 0:
                # Load PIL image for drawing bounding boxes
                draw = ImageDraw.Draw(pil_image)
                max_box_area = 0
                img_width, img_height = pil_image.size
                
                for box in boxes:
                    # Get box coordinates in xyxy format
                    xyxy = box.xyxy[0].tolist()
                    conf = float(box.conf[0])
                    cls = int(box.cls[0])
                    
                    potholes.append({
                        "box": xyxy,
                        "confidence": conf,
                        "class": cls
                    })
                    
                    # Draw box
                    draw.rectangle(xyxy, outline="red", width=5)
                    
                    # Calculate relative area to infer severity
                    box_width = xyxy[2] - xyxy[0]
                    box_height = xyxy[3] - xyxy[1]
                    box_area = box_width * box_height
                    if box_area > max_box_area:
                        max_box_area = box_area
                
                # Save annotated image
                annotated_filename = f"annotated_{filename}"
                annotated_path = os.path.join(ANNOTATED_DIR, annotated_filename)
                pil_image.save(annotated_path)
                
                # Classify severity based on largest bounding box relative area
                total_area = img_width * img_height
                relative_area = (max_box_area / total_area) * 100
                if relative_area > 8:
                    severity = "High"
                elif relative_area > 2:
                    severity = "Medium"
                else:
                    severity = "Low"
        else:
            # --- MOCK/FALLBACK MODE ---
            # If weight file is missing, we look for "pothole" in filename to simulate a positive result.
            has_pothole_keyword = "pothole" in image.filename.lower() or "report" in image.filename.lower()
            
            if has_pothole_keyword:
                draw = ImageDraw.Draw(pil_image)
                w, h = pil_image.size
                
                # Mock a few boxes
                mock_boxes = [
                    [int(w * 0.25), int(h * 0.4), int(w * 0.65), int(h * 0.75)]
                ]
                
                for box in mock_boxes:
                    draw.rectangle(box, outline="red", width=5)
                    potholes.append({
                        "box": box,
                        "confidence": 0.89,
                        "class": 0
                    })
                
                # Save annotated image
                annotated_filename = f"annotated_{filename}"
                annotated_path = os.path.join(ANNOTATED_DIR, annotated_filename)
                pil_image.save(annotated_path)
                
                # Mock severity
                severity = "Medium"
        
        # Geocode the coordinates if provided
        address = ""
        area_name = ""
        if latitude is not None and longitude is not None:
            address, area_name = reverse_geocode(latitude, longitude)
        
        return {
            "success": True,
            "potholes_detected": len(potholes) > 0,
            "potholes_count": len(potholes),
            "original_image_path": f"uploads/images/{filename}",
            "annotated_image_path": f"uploads/annotated/{annotated_filename}" if annotated_filename else None,
            "latitude": latitude,
            "longitude": longitude,
            "address": address,
            "area_name": area_name.lower() if area_name else "none",
            "severity": severity
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Inference service error: {str(e)}")

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "yolo_loaded": model_loaded,
        "mode": "production" if model_loaded else "mock_fallback"
    }

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
