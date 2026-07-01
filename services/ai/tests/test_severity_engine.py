from modules.severity_engine import router as severity_router
from tests.conftest import make_client


class FakeRetriever:
    def __init__(self, context=None):
        self.context = context or []

    def top_completed(self, description, k=3):
        return self.context


def predict(client, **overrides):
    payload = {'issue_category': 'pothole', 'reporter_count': 1, 'latitude': 0, 'longitude': 0, 'description': 'test'}
    payload.update(overrides)
    return client.post('/ai/predict-severity', json=payload).json()


def test_exposed_wire_scores_as_emergency():
    client = make_client(severity_router, {'retriever': FakeRetriever()})
    body = predict(client, issue_category='exposed_wire')
    assert body['severity'] == 'EMERGENCY'  # base 90 + 3 (1 reporter) = 93 > 89 threshold


def test_pothole_with_one_reporter_scores_as_high():
    client = make_client(severity_router, {'retriever': FakeRetriever()})
    body = predict(client, issue_category='pothole')
    assert body['severity'] == 'HIGH'  # base 60 + 3 = 63, between 61-75


def test_more_reporters_raises_the_score():
    client = make_client(severity_router, {'retriever': FakeRetriever()})
    low = predict(client, issue_category='damaged_footpath', reporter_count=1)
    high = predict(client, issue_category='damaged_footpath', reporter_count=10)
    assert high['priorityScore'] > low['priorityScore']


def test_accessibility_zone_bumps_score():
    client = make_client(severity_router, {'retriever': FakeRetriever()})
    elsewhere = predict(client, issue_category='pothole', latitude=0, longitude=0)
    near_access = predict(client, issue_category='pothole', latitude=12.9716, longitude=77.5946)
    assert near_access['priorityScore'] > elsewhere['priorityScore']
    assert 'accessibility zone' in near_access['reasoning']


def test_rag_context_from_critical_historical_case_bumps_score():
    plain_client = make_client(severity_router, {'retriever': FakeRetriever()})
    plain = predict(plain_client)
    context_client = make_client(severity_router, {'retriever': FakeRetriever([{'severity': 'CRITICAL', 'department': 'Road Division', 'resolution_time': '2 hours'}])})
    boosted = predict(context_client)
    assert boosted['priorityScore'] == plain['priorityScore'] + 5
    assert 'Road Division' in boosted['reasoning']
