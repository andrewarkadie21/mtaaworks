"""POST /trust-score: scores workers from the vouches and ratings that Laravel sends."""
from typing import Dict, List

from fastapi import APIRouter
from pydantic import BaseModel, Field

from trust_engine import TrustParams, score_workers

router = APIRouter()
PARAMS = TrustParams()


class WorkerIn(BaseModel):
    id: int
    ratings: List[int] = Field(default_factory=list)


class VouchIn(BaseModel):
    voucher_id: int
    vouched_id: int
    weight: float = 1.0


class TrustRequest(BaseModel):
    workers: List[WorkerIn]
    vouches: List[VouchIn] = Field(default_factory=list)
    # Community figures count fully (1.0); clients count at a reduced weight.
    pretrust: Dict[int, float] = Field(default_factory=dict)


@router.post("/trust-score")
def trust_score(req: TrustRequest):
    workers = {w.id: [min(5, max(1, r)) for r in w.ratings] for w in req.workers}
    vouches = [(v.voucher_id, v.vouched_id, v.weight) for v in req.vouches]
    results = score_workers(workers, vouches, req.pretrust, PARAMS)
    return {"scores": [{"worker_id": w, **r} for w, r in results.items()]}