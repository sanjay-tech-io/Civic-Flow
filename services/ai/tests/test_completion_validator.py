import io
from PIL import Image
from modules.completion_validator import router as completion_router, meters
from tests.conftest import make_client


class FakeClip:
    def __init__(self, similarity):
        self.similarity_value = similarity

    def image_similarity(self, a, b):
        return self.similarity_value


class FakeMask:
    def __init__(self, change_score):
        self.change_score_value = change_score

    def change_score(self, a, b):
        return self.change_score_value


def make_image_bytes():
    buf = io.BytesIO()
    Image.new('RGB', (64, 64), color=(50, 60, 70)).save(buf, format='JPEG')
    buf.seek(0)
    return buf


def validate(client, task_lat, task_lng, worker_lat, worker_lng):
    return client.post(
        '/ai/validate-completion',
        data={'task_lat': str(task_lat), 'task_lng': str(task_lng), 'worker_lat': str(worker_lat), 'worker_lng': str(worker_lng), 'issue_category': 'pothole'},
        files={'before_image': ('before.jpg', make_image_bytes(), 'image/jpeg'), 'after_image': ('after.jpg', make_image_bytes(), 'image/jpeg')}
    ).json()


def test_meters_is_zero_for_the_same_point():
    assert meters(12.9716, 77.5946, 12.9716, 77.5946) == 0


def test_passes_with_real_change_and_worker_on_site():
    client = make_client(completion_router, {'clip': FakeClip(0.6), 'mask': FakeMask(0.2)})
    body = validate(client, 12.9716, 77.5946, 12.9716, 77.5947)
    assert body['validationResult'] == 'PASS'
    assert body['gpsMatch'] is True
    assert body['changeDetected'] is True


def test_fails_when_worker_is_far_from_the_reported_location():
    client = make_client(completion_router, {'clip': FakeClip(0.6), 'mask': FakeMask(0.2)})
    body = validate(client, 12.9716, 77.5946, 13.05, 77.60)
    assert body['validationResult'] == 'FAIL'
    assert body['gpsMatch'] is False
    assert 'evidence mismatch' in body['failReason']


def test_fails_when_before_and_after_photos_show_no_real_change():
    # High image similarity + low pixel-diff change score = nothing actually changed
    client = make_client(completion_router, {'clip': FakeClip(0.99), 'mask': FakeMask(0.01)})
    body = validate(client, 12.9716, 77.5946, 12.9716, 77.5946)
    assert body['validationResult'] == 'FAIL'
    assert body['changeDetected'] is False
