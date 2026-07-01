from fastapi import APIRouter, UploadFile, File, Form, Request
from PIL import Image
import io, tempfile, os, re
router = APIRouter(prefix='/ai')
@router.post('/check-relevance')
async def relevance(request: Request, image: UploadFile = File(...), description: str = Form(...)):
    raw=await image.read(); img=Image.open(io.BytesIO(raw)).convert('RGB')
    clip = request.app.state.clip.similarity(img, description)
    with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as f: f.write(raw); path=f.name
    try: labels=request.app.state.yolo.labels(path)
    finally: os.unlink(path)
    words=set(re.findall(r'[a-zA-Z_]+', description.lower()))
    matches=[x for x in labels if x.lower() in words]
    object_score=len(matches)/max(1,len(labels)) if labels else .5
    score=.6*((clip+1)/2)+.4*object_score
    return {'relevanceScore': round(score,2), 'clipSimilarity': round(clip,2), 'detectedObjects': labels, 'objectMatchScore': round(object_score,2), 'pass': score > .60}
