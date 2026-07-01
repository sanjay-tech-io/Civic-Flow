class Retriever:
    def __init__(self, embedding_model, store):
        self.embedding_model = embedding_model; self.store = store
        seed = ['pothole near school resolved by Road Division in 3 days','water leak critical case resolved by Water Works in 8 hours','exposed wire emergency resolved by Electricity Board in 2 hours']
        self.store.add(self.embedding_model.encode(seed), [{'category':'pothole','severity':'HIGH','resolution_time':'3 days','department':'Road Division'}, {'category':'water_leak','severity':'CRITICAL','resolution_time':'8 hours','department':'Water Works'}, {'category':'exposed_wire','severity':'EMERGENCY','resolution_time':'2 hours','department':'Electricity Board'}])
    def top_completed(self, description, k=3):
        v = self.embedding_model.encode([description])
        return self.store.search(v, k)
