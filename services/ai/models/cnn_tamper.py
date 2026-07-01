import numpy as np
class TamperDetector:
    def predict(self, image):
        arr = np.asarray(image.convert('L').resize((256,256)), dtype=np.float32)
        edge_energy = np.abs(np.diff(arr, axis=0)).mean() + np.abs(np.diff(arr, axis=1)).mean()
        tampered = edge_energy > 95
        return {'label': 'tampered' if tampered else 'authentic', 'confidence': float(min(99, max(65, 100 - abs(edge_energy-45))))}
