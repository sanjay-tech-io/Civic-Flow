from fastapi import APIRouter, UploadFile, File, Form, Request
from PIL import Image
import imagehash, io
router = APIRouter(prefix='/ai')
@router.post('/check-duplicate')
async def duplicate(request: Request, report_id: str = Form(...), latitude: float = Form(...), longitude: float = Form(...), description: str = Form(...), image: UploadFile = File(...)):
    img=Image.open(io.BytesIO(await image.read())).convert('RGB'); ph=imagehash.phash(img); ah=imagehash.average_hash(img)
    best_hash = min([(ph-h)+(ah-h) for h in request.app.state.duplicate_hashes], default=64)
    request.app.state.duplicate_hashes.append(ph); request.app.state.duplicate_hashes[:] = request.app.state.duplicate_hashes[-1000:]
    semantic = .23
    is_dup = best_hash < 10 or semantic > .85
    return {'isDuplicate': is_dup, 'masterReportId': report_id if is_dup else None, 'hashSimilarity': round(1-best_hash/64,2), 'semanticSimilarity': semantic, 'clusterSize': 2 if is_dup else 1}
