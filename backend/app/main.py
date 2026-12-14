import os
import secrets
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, engine, get_db
from app.models import AuditLog, Complaint, ComplaintLink, Department, Evidence
from app.schemas import ComplaintCreate, ComplaintStatusUpdate, VerificationRequest
from app.scheduler import scheduler, start_scheduler
from app.services.llm import DEPARTMENTS, check_evidence, classify_complaint, find_duplicate

load_dotenv()
Base.metadata.create_all(bind=engine)
app = FastAPI(title="CivicRelay API", version="1.0.0")
origins = [origin.strip() for origin in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    db = SessionLocal()
    try:
        for name in DEPARTMENTS:
            if db.query(Department).filter(Department.name == name).first() is None:
                db.add(Department(name=name))
        seed_empty_database = db.query(Complaint).count() == 0
        db.commit()
    finally:
        db.close()
    if seed_empty_database:
        from seed import seed_data

        seed_data()
    start_scheduler()


@app.on_event("shutdown")
def shutdown():
    if scheduler.running:
        scheduler.shutdown(wait=False)


def _log(db: Session, complaint: Complaint, event: str, details: str = ""):
    db.add(AuditLog(complaint_id=complaint.id, event=event, details=details, created_at=datetime.utcnow()))


def _summary(complaint: Complaint):
    return {
        "id": complaint.id,
        "tracking_id": complaint.tracking_id,
        "text": complaint.text,
        "language": complaint.language,
        "district": complaint.district,
        "category": complaint.category,
        "department": complaint.department,
        "urgency": complaint.urgency,
        "status": complaint.status,
        "created_at": complaint.created_at,
        "deadline": complaint.deadline,
        "escalation_level": complaint.escalation_level,
        "classification_reason": complaint.classification_reason,
        "resolved_at": complaint.resolved_at,
        "citizen_response": complaint.citizen_response,
    }


def _detail(db: Session, complaint: Complaint):
    result = _summary(complaint)
    result["timeline"] = [
        {"event": event.event, "details": event.details, "created_at": event.created_at}
        for event in db.query(AuditLog)
        .filter(AuditLog.complaint_id == complaint.id)
        .order_by(AuditLog.created_at.asc(), AuditLog.id.asc())
        .all()
    ]
    result["evidence"] = [
        {"id": item.id, "file_name": item.file_name, "match": item.check_match,
         "reason": item.check_reason, "created_at": item.created_at}
        for item in complaint.evidence
    ]
    links = db.query(ComplaintLink).filter(ComplaintLink.complaint_id == complaint.id).all()
    result["duplicate_of"] = [
        {"tracking_id": link.original_complaint.tracking_id, "similarity": link.similarity}
        for link in links
    ]
    return result


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/departments")
def departments(db: Session = Depends(get_db)):
    return [department.name for department in db.query(Department).order_by(Department.name).all()]


@app.post("/complaints")
def create_complaint(payload: ComplaintCreate, db: Session = Depends(get_db)):
    classification = classify_complaint(payload.text)
    department = db.query(Department).filter(Department.name == classification["department"]).first()
    if department is None:
        department = Department(name=classification["department"])
        db.add(department)
        db.flush()
    now = datetime.utcnow()
    days = {"high": 1, "medium": 3, "low": 7}[classification["urgency"]]
    complaint = Complaint(
        tracking_id=f"CR-{uuid.uuid4().hex[:10].upper()}",
        text=payload.text.strip(),
        language=payload.language,
        district=payload.district.strip(),
        category=classification["department"],
        department=classification["department"],
        urgency=classification["urgency"],
        status="open",
        created_at=now,
        deadline=now + timedelta(days=days),
        escalation_level=1,
        classification_reason=classification["reason"],
    )
    db.add(complaint)
    db.flush()
    _log(db, complaint, "filed", "Complaint received.")
    _log(
        db,
        complaint,
        "classified",
        f"Assigned to {complaint.department}; urgency {complaint.urgency}. {complaint.classification_reason}",
    )
    candidates = (
        db.query(Complaint.id, Complaint.text)
        .filter(
            Complaint.district == complaint.district,
            Complaint.department == complaint.department,
            Complaint.id != complaint.id,
        )
        .all()
    )
    duplicate = find_duplicate(complaint.text, [(item.id, item.text) for item in candidates])
    duplicate_data = None
    if duplicate:
        original_id, similarity = duplicate
        original = db.query(Complaint).filter(Complaint.id == original_id).first()
        db.add(
            ComplaintLink(
                complaint_id=complaint.id,
                original_complaint_id=original.id,
                similarity=similarity,
                created_at=now,
            )
        )
        _log(db, complaint, "duplicate_linked", f"Similar to {original.tracking_id} ({similarity}% match).")
        duplicate_data = {"tracking_id": original.tracking_id, "similarity": similarity}
    db.commit()
    db.refresh(complaint)
    result = _summary(complaint)
    result["duplicate"] = duplicate_data
    return result


@app.get("/complaints")
def list_complaints(
    district: Optional[str] = None,
    department: Optional[str] = None,
    status: Optional[str] = None,
    urgency: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Complaint)
    for field, value in (("district", district), ("department", department), ("status", status), ("urgency", urgency)):
        if value:
            query = query.filter(getattr(Complaint, field) == value)
    return [_summary(item) for item in query.order_by(Complaint.created_at.desc()).all()]


@app.get("/complaints/{tracking_id}")
def get_complaint(tracking_id: str, db: Session = Depends(get_db)):
    complaint = db.query(Complaint).filter(Complaint.tracking_id == tracking_id.upper()).first()
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return _detail(db, complaint)


@app.patch("/complaints/{complaint_id}/status")
async def update_status(
    complaint_id: int,
    status: str = Form(...),
    photo: Optional[UploadFile] = File(default=None),
    officer_key: Optional[str] = Header(default=None, alias="X-Officer-Key"),
    db: Session = Depends(get_db),
):
    configured_key = os.getenv("OFFICER_PASSCODE", "")
    if (
        not configured_key
        or not officer_key
        or not secrets.compare_digest(officer_key.encode("utf-8"), configured_key.encode("utf-8"))
    ):
        raise HTTPException(status_code=401, detail="Invalid officer passcode")
    allowed = {"open", "in_progress", "pending_verification", "closed", "reopened", "resolved"}
    if status not in allowed:
        raise HTTPException(status_code=422, detail="Invalid complaint status")
    complaint = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found")
    now = datetime.utcnow()
    new_status = "pending_verification" if status == "resolved" else status
    complaint.status = new_status
    if new_status == "pending_verification":
        complaint.resolved_at = now
        complaint.citizen_response = None
    _log(db, complaint, "resolved" if status == "resolved" else "status_updated", f"Status changed to {new_status}.")
    if photo is not None:
        if not photo.content_type or not photo.content_type.startswith("image/"):
            raise HTTPException(status_code=415, detail="Evidence must be an image")
        image_bytes = await photo.read(8 * 1024 * 1024 + 1)
        if len(image_bytes) > 8 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Evidence image must be 8 MB or smaller")
        extension = Path(photo.filename or "evidence.jpg").suffix.lower()
        if extension not in {".jpg", ".jpeg", ".png", ".webp"}:
            extension = ".jpg"
        upload_dir = Path(os.getenv("UPLOAD_DIR", "uploads"))
        upload_dir.mkdir(parents=True, exist_ok=True)
        file_name = f"{uuid.uuid4().hex}{extension}"
        stored_path = upload_dir / file_name
        stored_path.write_bytes(image_bytes)
        check = check_evidence(complaint.text, image_bytes, photo.content_type)
        db.add(
            Evidence(
                complaint_id=complaint.id,
                file_name=file_name,
                stored_path=str(stored_path),
                check_match=check["match"],
                check_reason=check["reason"],
                created_at=now,
            )
        )
        _log(db, complaint, "evidence_uploaded", f"AI evidence flag: {check['match']}. {check['reason']}")
    db.commit()
    db.refresh(complaint)
    return _detail(db, complaint)


@app.post("/complaints/{tracking_id}/verify")
def verify_complaint(tracking_id: str, payload: VerificationRequest, db: Session = Depends(get_db)):
    complaint = db.query(Complaint).filter(Complaint.tracking_id == tracking_id.upper()).first()
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found")
    if complaint.status != "pending_verification":
        raise HTTPException(status_code=409, detail="Complaint is not awaiting verification")
    now = datetime.utcnow()
    complaint.citizen_response = payload.verdict
    if payload.verdict == "fixed":
        complaint.status = "closed"
        _log(db, complaint, "verified", "Citizen confirmed the issue is fixed.")
    else:
        complaint.status = "reopened"
        complaint.escalation_level = min(3, complaint.escalation_level + 1)
        extension_days = {"high": 1, "medium": 3, "low": 7}[complaint.urgency]
        complaint.deadline = now + timedelta(days=extension_days)
        _log(
            db,
            complaint,
            "reopened",
            f"Citizen reported issue not fixed; escalated to level {complaint.escalation_level}.",
        )
    db.commit()
    db.refresh(complaint)
    return _detail(db, complaint)


@app.get("/analytics")
def analytics(db: Session = Depends(get_db)):
    now = datetime.utcnow()
    resolved_rows = (
        db.query(Complaint.department, func.avg(func.julianday(Complaint.resolved_at) - func.julianday(Complaint.created_at)))
        .filter(Complaint.status == "closed", Complaint.resolved_at.isnot(None))
        .group_by(Complaint.department)
        .all()
    )
    by_district = (
        db.query(Complaint.district, func.count(Complaint.id))
        .group_by(Complaint.district)
        .order_by(func.count(Complaint.id).desc())
        .all()
    )
    eligible = db.query(Complaint).filter(Complaint.citizen_response.in_(["fixed", "not_fixed"])).all()
    accepted = {}
    for item in eligible:
        entry = accepted.setdefault(item.department, {"accepted": 0, "total": 0})
        entry["total"] += 1
        if item.citizen_response == "fixed":
            entry["accepted"] += 1
    recent = db.query(Complaint.district, Complaint.category, func.count(Complaint.id).label("total")).filter(
        Complaint.created_at >= now - timedelta(days=30)
    ).group_by(Complaint.district, Complaint.category).having(func.count(Complaint.id) >= 3).all()
    return {
        "average_resolution_hours_by_department": [
            {"department": name, "hours": round(days * 24, 1)} for name, days in resolved_rows
        ],
        "complaints_by_district": [{"district": name, "count": count} for name, count in by_district],
        "overdue_count": db.query(Complaint).filter(Complaint.status != "closed", Complaint.deadline < now).count(),
        "resolution_accepted_rate_by_department": [
            {"department": name, "rate": round(values["accepted"] * 100 / values["total"], 1), **values}
            for name, values in accepted.items()
        ],
        "repeat_problem_areas": [
            {"district": district, "category": category, "count": count}
            for district, category, count in recent
        ],
    }


@app.get("/audit/{tracking_id}")
def audit_history(tracking_id: str, db: Session = Depends(get_db)):
    complaint = db.query(Complaint).filter(Complaint.tracking_id == tracking_id.upper()).first()
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return _detail(db, complaint)["timeline"]
