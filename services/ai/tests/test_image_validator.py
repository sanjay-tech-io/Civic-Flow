import io
import datetime
import piexif
from PIL import Image
from modules.image_validator import router as image_router, gps_from_exif
from tests.conftest import make_client


class FakeTamperDetector:
    def __init__(self, tampered=False, confidence=90):
        self.tampered = tampered
        self.confidence = confidence

    def predict(self, image):
        return {'label': 'tampered' if self.tampered else 'authentic', 'confidence': self.confidence}


def _deg_to_dms(deg_float):
    deg = int(deg_float)
    minutes_float = (deg_float - deg) * 60
    minutes = int(minutes_float)
    seconds = round((minutes_float - minutes) * 60 * 100)
    return [(deg, 1), (minutes, 1), (seconds, 100)]


def make_jpeg_with_gps(lat, lng):
    buf = io.BytesIO()
    Image.new('RGB', (64, 64), color=(10, 20, 30)).save(buf, format='JPEG')
    raw = buf.getvalue()
    gps_ifd = {
        piexif.GPSIFD.GPSLatitudeRef: 'N' if lat >= 0 else 'S',
        piexif.GPSIFD.GPSLatitude: _deg_to_dms(abs(lat)),
        piexif.GPSIFD.GPSLongitudeRef: 'E' if lng >= 0 else 'W',
        piexif.GPSIFD.GPSLongitude: _deg_to_dms(abs(lng)),
    }
    exif_bytes = piexif.dump({'GPS': gps_ifd})
    out = io.BytesIO()
    piexif.insert(exif_bytes, raw, out)
    return out.getvalue()


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def test_gps_from_exif_round_trips_accurately():
    jpeg = make_jpeg_with_gps(12.9716, 77.5946)
    exif = piexif.load(jpeg)
    lat, lng = gps_from_exif(exif)
    assert abs(lat - 12.9716) < 1e-4
    assert abs(lng - 77.5946) < 1e-4


def test_verify_image_flags_gps_mismatch():
    jpeg = make_jpeg_with_gps(12.9716, 77.5946)  # photo actually taken here
    client = make_client(image_router, {'tamper': FakeTamperDetector(), 'recent_hashes': []})
    resp = client.post(
        '/ai/verify-image',
        data={'submitted_lat': '13.05', 'submitted_lng': '77.60', 'submitted_timestamp': now_iso()},
        files={'image': ('a.jpg', jpeg, 'image/jpeg')}
    )
    body = resp.json()
    assert body['gpsMatch'] is False
    assert 'gps_mismatch' in body['flags']


def test_verify_image_passes_when_gps_and_timestamp_match():
    jpeg = make_jpeg_with_gps(12.9716, 77.5946)
    client = make_client(image_router, {'tamper': FakeTamperDetector(), 'recent_hashes': []})
    resp = client.post(
        '/ai/verify-image',
        data={'submitted_lat': '12.9716', 'submitted_lng': '77.5946', 'submitted_timestamp': now_iso()},
        files={'image': ('a.jpg', jpeg, 'image/jpeg')}
    )
    body = resp.json()
    assert body['gpsMatch'] is True
    assert body['timestampMatch'] is True
    assert body['verdict'] == 'OK'


def test_verify_image_flags_tampered():
    jpeg = make_jpeg_with_gps(12.9716, 77.5946)
    client = make_client(image_router, {'tamper': FakeTamperDetector(tampered=True, confidence=95), 'recent_hashes': []})
    resp = client.post(
        '/ai/verify-image',
        data={'submitted_lat': '12.9716', 'submitted_lng': '77.5946', 'submitted_timestamp': now_iso()},
        files={'image': ('a.jpg', jpeg, 'image/jpeg')}
    )
    body = resp.json()
    assert body['tamperDetected'] is True
    assert body['verdict'] == 'Tampered'


def test_stale_timestamp_is_flagged():
    jpeg = make_jpeg_with_gps(12.9716, 77.5946)
    client = make_client(image_router, {'tamper': FakeTamperDetector(), 'recent_hashes': []})
    stale = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=5)).isoformat()
    resp = client.post(
        '/ai/verify-image',
        data={'submitted_lat': '12.9716', 'submitted_lng': '77.5946', 'submitted_timestamp': stale},
        files={'image': ('a.jpg', jpeg, 'image/jpeg')}
    )
    body = resp.json()
    assert body['timestampMatch'] is False
    assert 'timestamp_stale' in body['flags']
