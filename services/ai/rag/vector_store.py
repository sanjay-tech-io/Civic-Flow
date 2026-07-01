import faiss, numpy as np
class VectorStore:
    def __init__(self, dim=384):
        self.index = faiss.IndexFlatL2(dim); self.rows = []
    def add(self, vectors, payloads):
        arr = np.asarray(vectors, dtype='float32'); self.index.add(arr); self.rows.extend(payloads)
    def search(self, vector, top_k=3):
        if self.index.ntotal == 0: return []
        d,i = self.index.search(np.asarray(vector, dtype='float32'), top_k)
        return [{'distance': float(d[0][n]), **self.rows[idx]} for n,idx in enumerate(i[0]) if idx >= 0]
