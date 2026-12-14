from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


class ComplaintCreate(BaseModel):
    text: str = Field(min_length=8, max_length=5000)
    language: Literal["hi", "en"] = "en"
    district: str = Field(min_length=2, max_length=80)


class ComplaintStatusUpdate(BaseModel):
    status: Literal["open", "in_progress", "pending_verification", "closed", "reopened", "resolved"]


class VerificationRequest(BaseModel):
    verdict: Literal["fixed", "not_fixed"]


class ComplaintSummary(BaseModel):
    id: int
    tracking_id: str
    text: str
    language: str
    district: str
    category: str
    department: str
    urgency: str
    status: str
    created_at: datetime
    deadline: datetime
    escalation_level: int
    classification_reason: str
    resolved_at: Optional[datetime] = None
    citizen_response: Optional[str] = None

    class Config:
        from_attributes = True
