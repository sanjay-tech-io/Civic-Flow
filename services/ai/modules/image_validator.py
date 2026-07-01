from fastapi import APIRouter, UploadFile, File, Form, Request
from PIL import Image
import imagehash, piexif, io, datetime, math
router = APIRouter(prefix='/ai')

GPS_MATCH_RADIUS_M = 500
TIMESTAMP_MATCH_SECONDS = 900


def _dms_to_decimal(dms, ref):
    deg = dms[0][0] / dms[0][1]
    minute = dms[1][0] / dms[1][1]
    sec = dms[2][0] / dms[2][1]
    value = deg + minute / 60 + sec / 3600
    return -value if ref in (b'S', b'W', 'S', 'W') else value


def gps_from_exif(exif):
    gps = exif.get('GPS') if exif else None
    if not gps or piexif.GPSIFD.GPSLatitude not in gps or piexif.GPSIFD.GPSLongitude not in gps:
        return None
    lat = _dms_to_decimal(gps[piexif.GPSIFD.GPSLatitude], gps.get(piexif.GPSIFD.GPSLatitudeRef, b'N'))
    lng = _dms_to_decimal(gps[piexif.GPSIFD.GPSLongitude], gps.get(piexif.GPSIFD.GPSLongitudeRef, b'E'))
    return lat, lng


def _distance_m(a_lat, a_lng, b_lat, b_lng):
    r = 6371000
    p = math.pi / 180
    x = math.sin((b_lat - a_lat) * p / 2) ** 2 + math.cos(a_lat * p) * math.cos(b_lat * p) * math.sin((b_lng - a_lng) * p / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


@router.post('/verify-image')
async def verify_image(request: Request, image: UploadFile = File(...), submitted_lat: float = Form(...), submitted_lng: float = Form(...), submitted_timestamp: str = Form(...)):
    raw = await image.read(); img = Image.open(io.BytesIO(raw)).convert('RGB')
    flags = []; gps_match = False; timestamp_match = False
    try:
        exif = piexif.load(raw)
        gps_coords = gps_from_exif(exif)
        if gps_coords is None:
            flags.append('missing_gps_exif')
        else:
            distance = _distance_m(gps_coords[0], gps_coords[1], submitted_lat, submitted_lng)
            gps_match = distance <= GPS_MATCH_RADIUS_M
            if not gps_match:
                flags.append('gps_mismatch')
    except Exception:
        flags.append('missing_or_invalid_exif')
    try:
        ts = datetime.datetime.fromisoformat(submitted_timestamp.replace('Z', '+00:00'))
        delta = abs((datetime.datetime.now(datetime.timezone.utc) - ts).total_seconds())
        timestamp_match = delta <= TIMESTAMP_MATCH_SECONDS
        if not timestamp_match:
            flags.append('timestamp_stale')
    except Exception:
        flags.append('timestamp_unparseable')
    ph = imagehash.phash(img); dup = min([ph - h for h in request.app.state.recent_hashes], default=64); request.app.state.recent_hashes.append(ph); request.app.state.recent_hashes[:] = request.app.state.recent_hashes[-500:]
    tamper = request.app.state.tamper.predict(img); tampered = tamper['label'] == 'tampered'
    confidence = max(0, min(99.5, tamper['confidence'] - (20 if dup < 5 else 0) - (10 if flags else 0)))
    verdict = 'Tampered' if tampered else 'Suspect' if flags or dup < 5 else 'OK'
    return {'isAuthentic': verdict == 'OK', 'confidence': round(confidence, 2), 'verdict': verdict, 'flags': flags, 'gpsMatch': gps_match, 'timestampMatch': timestamp_match, 'tamperDetected': tampered}
