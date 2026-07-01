import numpy as np
class EmbeddingModel:
    def __init__(self):
        from sentence_transformers import SentenceTransformer
        self.model = SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2')
    def encode(self, texts):
        return np.asarray(self.model.encode(texts, normalize_embeddings=True), dtype='float32')
