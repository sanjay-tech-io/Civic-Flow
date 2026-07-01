from fastapi import APIRouter, Request
from pydantic import BaseModel
router = APIRouter(prefix='/ai')
base_scores = {'exposed_wire':90,'fallen_tree':80,'water_leak':75,'sewage':72,'pothole':60,'broken_streetlight':55,'garbage_overflow':50,'damaged_footpath':45}
class SeverityReq(BaseModel): issue_category: str; reporter_count: int = 1; latitude: float; longitude: float; description: str
@router.post('/predict-severity')
def predict(req: SeverityReq, request: Request):
    score = base_scores.get(req.issue_category, 42) + min(req.reporter_count * 3, 30)
    near_access = abs(req.latitude - 12.9716) < .01 and abs(req.longitude - 77.5946) < .01
    if near_access: score += 20
    context = request.app.state.retriever.top_completed(req.description, 3)
    if context and context[0].get('severity') in ['CRITICAL','EMERGENCY']: score += 5
    score = max(0, min(100, score))
    sev = 'LOW' if score <= 40 else 'MEDIUM' if score <= 60 else 'HIGH' if score <= 75 else 'CRITICAL' if score <= 89 else 'EMERGENCY'
    reason = f"{req.issue_category} with {req.reporter_count} reporter(s)" + (' near accessibility zone. ' if near_access else '. ')
    if context: reason += f"Similar historical case routed to {context[0]['department']} resolved in {context[0]['resolution_time']}."
    return {'severity': sev, 'priorityScore': int(score), 'reasoning': reason}
