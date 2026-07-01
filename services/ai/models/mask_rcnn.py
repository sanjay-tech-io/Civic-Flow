import numpy as np
class MaskRcnnChangeModel:
    def change_score(self, before, after):
        a = np.asarray(before.convert('RGB').resize((224,224)), dtype=np.float32)
        b = np.asarray(after.convert('RGB').resize((224,224)), dtype=np.float32)
        return float(np.mean(np.abs(a-b)) / 255.0)
