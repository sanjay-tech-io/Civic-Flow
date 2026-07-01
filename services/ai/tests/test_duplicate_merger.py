import io
import numpy as np
from PIL import Image
from modules.duplicate_merger import router as duplicate_router
from tests.conftest import make_client


class FakeEmbeddingModel:
    def __init__(self, vector):
        self.vector = vector

    def encode(self, texts):
        return np.array([self.vector for _ in texts], dtype='float32')


class FakeRetriever:
    def __init__(self, vector):
        self.embedding_model = FakeEmbeddingModel(vector)


def make_image_bytes():
    buf = io.BytesIO()
    Image.new('RGB', (64, 64), color=(120, 40, 10)).save(buf, format='JPEG')
    buf.seek(0)
    return buf


def check_duplicate(client, report_id, lat, lng, description):
    return client.post(
        '/ai/check-duplicate',
        data={'report_id': report_id, 'latitude': str(lat), 'longitude': str(lng), 'description': description},
        files={'image': ('photo.jpg', make_image_bytes(), 'image/jpeg')}
    ).json()


def test_first_report_in_an_area_is_never_a_duplicate():
    client = make_client(duplicate_router, {'retriever': FakeRetriever([1.0] + [0.0] * 383), 'duplicate_entries': []})
    body = check_duplicate(client, 'r1', 12.9716, 77.5946, 'pothole near school')
    assert body['isDuplicate'] is False
    assert body['clusterSize'] == 1


def test_same_area_and_photo_is_flagged_as_duplicate_of_the_first_report():
    client = make_client(duplicate_router, {'retriever': FakeRetriever([1.0] + [0.0] * 383), 'duplicate_entries': []})
    check_duplicate(client, 'r1', 12.9716, 77.5946, 'pothole near school')
    body = check_duplicate(client, 'r2', 12.9717, 77.5947, 'pothole near school gate')
    assert body['isDuplicate'] is True
    assert body['masterReportId'] == 'r1'


def test_visually_identical_report_far_away_is_not_clustered():
    # Same image bytes (so hash similarity would be 1.0) but ~9km away - GPS radius
    # pre-filter should exclude it regardless of image/semantic similarity.
    client = make_client(duplicate_router, {'retriever': FakeRetriever([1.0] + [0.0] * 383), 'duplicate_entries': []})
    check_duplicate(client, 'r1', 12.9716, 77.5946, 'pothole')
    body = check_duplicate(client, 'r2', 13.05, 77.60, 'pothole')
    assert body['isDuplicate'] is False
    assert body['masterReportId'] is None
