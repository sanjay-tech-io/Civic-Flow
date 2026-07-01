import faiss, numpy as np, os, json, uuid


class VectorStore:
    """FAISS in-memory index for fast search, optionally backed by a pgvector table on the
    same Neon/Postgres database so resolved-report embeddings survive a service restart
    instead of resetting to the bootstrap seed every time (see retriever.py). If DATABASE_URL
    isn't reachable (e.g. pgvector extension not installed yet) this falls back to
    in-memory-only mode rather than failing startup - the RAG feature degrades gracefully to
    "bootstrap seed only" instead of crashing the whole AI service.
    """
    def __init__(self, dim=384):
        self.dim = dim
        self.index = faiss.IndexFlatIP(dim)  # embeddings are pre-normalized, so inner product == cosine similarity
        self.rows = []
        self._conn = None
        database_url = os.environ.get('DATABASE_URL')
        if database_url:
            try:
                import psycopg
                self._conn = psycopg.connect(database_url, autocommit=True)
                self._ensure_table()
                self._load_from_db()
            except Exception as e:
                print(f'[vector_store] pgvector unavailable, falling back to in-memory only: {e}')
                self._conn = None

    def _ensure_table(self):
        with self._conn.cursor() as cur:
            cur.execute('CREATE EXTENSION IF NOT EXISTS vector')
            cur.execute(f'''
                CREATE TABLE IF NOT EXISTS "ReportEmbedding" (
                    id text PRIMARY KEY,
                    "reportId" text,
                    category text,
                    severity text,
                    department text,
                    "resolutionTime" text,
                    embedding vector({self.dim}),
                    "createdAt" timestamp DEFAULT now()
                )
            ''')

    def _load_from_db(self):
        with self._conn.cursor() as cur:
            cur.execute('SELECT "reportId", category, severity, department, "resolutionTime", embedding::text FROM "ReportEmbedding"')
            for reportId, category, severity, department, resolutionTime, embedding in cur.fetchall():
                vec = np.asarray(json.loads(embedding), dtype='float32')
                self.index.add(vec.reshape(1, -1))
                self.rows.append({'category': category, 'severity': severity, 'department': department, 'resolution_time': resolutionTime})

    def add(self, vectors, payloads):
        arr = np.asarray(vectors, dtype='float32')
        self.index.add(arr)
        self.rows.extend(payloads)

    def add_and_persist(self, report_id, vector, payload):
        self.add([vector], [payload])
        if self._conn:
            vec_literal = '[' + ','.join(f'{x:.8f}' for x in vector) + ']'
            with self._conn.cursor() as cur:
                cur.execute(
                    'INSERT INTO "ReportEmbedding" (id, "reportId", category, severity, department, "resolutionTime", embedding) VALUES (%s,%s,%s,%s,%s,%s,%s::vector)',
                    (str(uuid.uuid4()), report_id, payload.get('category'), payload.get('severity'), payload.get('department'), payload.get('resolution_time'), vec_literal)
                )

    def search(self, vector, top_k=3):
        if self.index.ntotal == 0: return []
        scores, indices = self.index.search(np.asarray(vector, dtype='float32'), top_k)
        return [{'score': float(scores[0][n]), **self.rows[idx]} for n, idx in enumerate(indices[0]) if idx >= 0]
