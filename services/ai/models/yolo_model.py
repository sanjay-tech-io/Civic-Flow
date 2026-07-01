class YoloModel:
    def __init__(self):
        from ultralytics import YOLO
        self.model = YOLO('yolov8n.pt')
    def labels(self, image_path: str):
        result = self.model(image_path, verbose=False)[0]
        names = result.names
        return sorted({names[int(c)] for c in result.boxes.cls.tolist()}) if result.boxes is not None else []
