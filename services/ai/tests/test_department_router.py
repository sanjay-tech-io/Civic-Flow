from modules.department_router import router as department_router
from tests.conftest import make_client


def route(client, issue_category, severity):
    return client.post('/ai/route-department', json={'issue_category': issue_category, 'severity': severity}).json()


def test_routes_known_categories_to_the_correct_department():
    client = make_client(department_router, {})
    assert route(client, 'exposed_wire', 'EMERGENCY')['assignedDepartment'] == 'Electricity Board'
    assert route(client, 'water_leak', 'HIGH')['assignedDepartment'] == 'Water Works'
    assert route(client, 'fallen_tree', 'HIGH')['assignedDepartment'] == 'Tree & Park Division'
    assert route(client, 'garbage_overflow', 'MEDIUM')['assignedDepartment'] == 'Waste Management'


def test_unknown_category_falls_back_to_road_division():
    client = make_client(department_router, {})
    body = route(client, 'something_unrecognized', 'LOW')
    assert body['assignedDepartment'] == 'Road Division'


def test_only_high_severity_and_above_auto_dispatches():
    client = make_client(department_router, {})
    assert route(client, 'pothole', 'LOW')['autoDispatched'] is False
    assert route(client, 'pothole', 'MEDIUM')['autoDispatched'] is False
    assert route(client, 'pothole', 'HIGH')['autoDispatched'] is True
    assert route(client, 'pothole', 'CRITICAL')['autoDispatched'] is True
