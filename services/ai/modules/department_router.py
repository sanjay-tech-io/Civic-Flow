from fastapi import APIRouter
from pydantic import BaseModel
router = APIRouter(prefix='/ai')
routing = {'pothole':'Road Division','road_damage':'Road Division','damaged_footpath':'Road Division','broken_streetlight':'Electricity Board','exposed_wire':'Electricity Board','water_leak':'Water Works','sewage':'Water Works','fallen_tree':'Tree & Park Division','overgrown_tree':'Tree & Park Division','garbage_overflow':'Waste Management','illegal_dumping':'Waste Management'}
class RouteReq(BaseModel): issue_category: str; severity: str
@router.post('/route-department')
def route_department(req: RouteReq):
    dept = routing.get(req.issue_category, 'Road Division')
    return {'assignedDepartment': dept, 'autoDispatched': req.severity in ['HIGH','CRITICAL','EMERGENCY'], 'reason': f"Issue category '{req.issue_category}' maps to {dept}"}
