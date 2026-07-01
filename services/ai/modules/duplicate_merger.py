from fastapi import APIRouter, UploadFile, File, Form, Request
from PIL import Image
import imagehash, io, math
import numpy as np
router = APIRouter(prefix='/ai')

GPS_CLUSTER_RADIUS_M = 150
HASH_SIMILARITY_THRESHOLD = .84   # (64 - 10) / 64
SEMANTIC_SIMILARITY_THRESHOLD = .85


def _distance_m(a_lat, a_lng, b_lat, b_lng):
    r = 6371000
    p = math.pi / 180
    x = math.sin((b_lat - a_lat) * p / 2) ** 2 + math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lng - a_lng) * p / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


@router.post('/check-duplicate')
async def duplicate(request: Request, report_id: str = Form(...), latitude: float = Form(...), longitude: float = Form(...), description: str = Form(...), image: UploadFile = File(...)):
    img = Image.open(io.BytesIO(await image.read())).convert('RGB')
    ph = imagehash.phash(img); ah = imagehash.average_hash(img)
    # sentence-transformers encode() normalizes embeddings, so cosine similarity is a plain dot product
    vec = request.app.state.retriever.embedding_model.encode([description])[0]

    entries = request.app.state.duplicate_entries
    # Only compare against reports within the GPS cluster radius - a visually similar photo
    # from across town is not a duplicate report of the same issue.
    candidates = [e for e in entries if _distance_m(latitude, longitude, e['lat'], e['lng']) <= GPS_CLUSTER_RADIUS_M]

    best = None
    for entry in candidates:
        hash_sim = 1 - min(64, (ph - entry['ph']) + (ah - entry['ah'])) / 64
        semantic_sim = float(np.dot(vec, entry['vec']))
        score = max(hash_sim, semantic_sim)
        if best is None or score > best['score']:
            best = {'score': score, 'hash_sim': hash_sim, 'semantic_sim': semantic_sim, 'report_id': entry['report_id']}

    entries.append({'ph': ph, 'ah': ah, 'vec': vec, 'report_id': report_id, 'lat': latitude, 'lng': longitude})
    request.app.state.duplicate_entries = entries[-2000:]

    is_dup = best is not None and (best['hash_sim'] >= HASH_SIMILARITY_THRESHOLD or best['semantic_sim'] > SEMANTIC_SIMILARITY_THRESHOLD)
    return {
        'isDuplicate': is_dup,
        'masterReportId': best['report_id'] if is_dup else None,
        'hashSimilarity': round(best['hash_sim'], 2) if best else 0.0,
        'semanticSimilarity': round(best['semantic_sim'], 2) if best else 0.0,
        'clusterSize': 2 if is_dup else 1
    }
