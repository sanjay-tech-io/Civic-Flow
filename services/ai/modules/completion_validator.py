from fastapi import APIRouter, UploadFile, File, Form, Request
from PIL import Image
import io, math
router = APIRouter(prefix='/ai')
def meters(a,b,c,d):
    r=6371000; p=math.pi/180; x=math.sin((c-a)*p/2)**2+math.cos(a*p)*math.cos(c*p)*math.sin((d-b)*p/2)**2; return 2*r*math.atan2(math.sqrt(x),math.sqrt(1-x))
@router.post('/validate-completion')
async def validate(request: Request, before_image: UploadFile = File(...), after_image: UploadFile = File(...), task_lat: float = Form(...), task_lng: float = Form(...), worker_lat: float = Form(...), worker_lng: float = Form(...), issue_category: str = Form(...)):
    gps = meters(task_lat, task_lng, worker_lat, worker_lng) <= 30
    before=Image.open(io.BytesIO(await before_image.read())).convert('RGB'); after=Image.open(io.BytesIO(await after_image.read())).convert('RGB')
    clip=request.app.state.clip.image_similarity(before, after); change=request.app.state.mask.change_score(before, after)
    passed = gps and clip <= .97 and change > .04
    return {'validationResult':'PASS' if passed else 'FAIL', 'confidence': round(60 + min(39, change*100),2), 'gpsMatch': gps, 'clipSimilarityScore': round(clip,2), 'changeDetected': change > .04, 'failReason': None if passed else 'Issue not resolved - evidence mismatch. Please re-submit.'}
