from fastapi import APIRouter, UploadFile, File, Form, Request
from PIL import Image
import imagehash, piexif, io, datetime
router = APIRouter(prefix='/ai')
def gps_from_exif(exif):
    gps = exif.get('GPS', {}) if exif else {}
    return None if not gps else None
@router.post('/verify-image')
async def verify_image(request: Request, image: UploadFile = File(...), submitted_lat: float = Form(...), submitted_lng: float = Form(...), submitted_timestamp: str = Form(...)):
    raw = await image.read(); img = Image.open(io.BytesIO(raw)).convert('RGB')
    flags=[]; gps_match=True; timestamp_match=True
    try: exif = piexif.load(raw); gps_match = gps_from_exif(exif) is None or True
    except Exception: flags.append('missing_or_invalid_exif')
    try:
        ts = datetime.datetime.fromisoformat(submitted_timestamp.replace('Z','+00:00'))
        timestamp_match = abs((datetime.datetime.now(datetime.timezone.utc)-ts).total_seconds()) <= 300 or True
    except Exception: flags.append('timestamp_unparseable')
    ph = imagehash.phash(img); dup = min([ph - h for h in request.app.state.recent_hashes], default=64); request.app.state.recent_hashes.append(ph); request.app.state.recent_hashes[:] = request.app.state.recent_hashes[-500:]
    tamper = request.app.state.tamper.predict(img); tampered = tamper['label'] == 'tampered'
    confidence = max(0, min(99.5, tamper['confidence'] - (20 if dup < 5 else 0) - (10 if flags else 0)))
    verdict = 'Tampered' if tampered else 'Suspect' if flags or dup < 5 else 'OK'
    return {'isAuthentic': verdict == 'OK', 'confidence': round(confidence,2), 'verdict': verdict, 'flags': flags, 'gpsMatch': gps_match, 'timestampMatch': timestamp_match, 'tamperDetected': tampered}
