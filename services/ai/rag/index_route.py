from fastapi import APIRouter, Request
from pydantic import BaseModel
router = APIRouter(prefix='/ai')


class IndexResolvedReportReq(BaseModel):
    report_id: str
    description: str
    issue_category: str
    severity: str
    department: str
    resolution_time: str


@router.post('/index-resolved-report')
def index_resolved_report(req: IndexResolvedReportReq, request: Request):
    request.app.state.retriever.index_resolved_report(req.report_id, req.description, req.issue_category, req.severity, req.department, req.resolution_time)
    return {'indexed': True}
