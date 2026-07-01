import io
from PIL import Image
from modules.relevance_engine import router as relevance_router
from tests.conftest import make_client


class FakeClip:
    def __init__(self, similarity):
        self.similarity_value = similarity

    def similarity(self, image, text):
        return self.similarity_value


class FakeYolo:
    def __init__(self, labels):
        self.labels_value = labels

    def labels(self, path):
        return self.labels_value


def make_image_bytes():
    buf = io.BytesIO()
    Image.new('RGB', (64, 64), color=(1, 2, 3)).save(buf, format='JPEG')
    buf.seek(0)
    return buf


def check_relevance(client, description):
    return client.post('/ai/check-relevance', data={'description': description}, files={'image': ('a.jpg', make_image_bytes(), 'image/jpeg')}).json()


def test_matching_description_and_detected_objects_passes():
    client = make_client(relevance_router, {'clip': FakeClip(0.4), 'yolo': FakeYolo(['pothole', 'road'])})
    body = check_relevance(client, 'There is a pothole on the road')
    assert body['pass'] is True
    assert body['objectMatchScore'] == 1.0


def test_unrelated_description_fails():
    client = make_client(relevance_router, {'clip': FakeClip(-0.2), 'yolo': FakeYolo(['cat'])})
    body = check_relevance(client, 'completely unrelated text about the weather today')
    assert body['pass'] is False
    assert body['objectMatchScore'] == 0.0
