from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from dotenv import load_dotenv
load_dotenv()
@asynccontextmanager
async def lifespan(app: FastAPI):
    from models.clip_model import ClipModel
    from models.yolo_model import YoloModel
    from models.cnn_tamper import TamperDetector
    from models.mask_rcnn import MaskRcnnChangeModel
    from rag.embeddings import EmbeddingModel
    from rag.vector_store import VectorStore
    from rag.retriever import Retriever
    app.state.clip = ClipModel(); app.state.yolo = YoloModel(); app.state.tamper = TamperDetector(); app.state.mask = MaskRcnnChangeModel(); app.state.recent_hashes=[]; app.state.duplicate_entries=[]
    emb = EmbeddingModel(); app.state.retriever = Retriever(emb, VectorStore())
    yield
app = FastAPI(title='CivicFlow AI Service', version='1.0.0', lifespan=lifespan)
from modules.image_validator import router as image_router
from modules.relevance_engine import router as relevance_router
from modules.duplicate_merger import router as duplicate_router
from modules.severity_engine import router as severity_router
from modules.department_router import router as department_router
from modules.completion_validator import router as completion_router
from rag.index_route import router as index_router
for router in [image_router,relevance_router,duplicate_router,severity_router,department_router,completion_router,index_router]: app.include_router(router)
@app.get('/health')
def health(request: Request):
    state = request.app.state
    models_loaded = all(hasattr(state, attr) for attr in ('clip', 'yolo', 'tamper', 'mask', 'retriever'))
    vector_store_connected = bool(getattr(getattr(state, 'retriever', None), 'store', None) and state.retriever.store._conn is not None)
    ok = models_loaded
    return {
        'status': 'ok' if ok else 'degraded',
        'modelsLoaded': models_loaded,
        'ragEntries': state.retriever.store.index.ntotal if models_loaded else 0,
        'pgvectorConnected': vector_store_connected
    }
