from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import AuditLog, Complaint

scheduler = BackgroundScheduler(timezone="UTC")


def _log(db: Session, complaint: Complaint, event: str, details: str, now: datetime):
    db.add(AuditLog(complaint_id=complaint.id, event=event, details=details, created_at=now))


def process_deadlines():
    now = datetime.utcnow()
    db = SessionLocal()
    try:
        complaints = db.query(Complaint).filter(Complaint.status != "closed").all()
        changed = False
        for complaint in complaints:
            if complaint.status == "pending_verification":
                if complaint.resolved_at and complaint.resolved_at <= now - timedelta(days=7):
                    complaint.status = "closed"
                    complaint.citizen_response = "auto_closed"
                    _log(db, complaint, "auto_closed", "Automatically closed after 7 days without citizen response.", now)
                    changed = True
                continue
            if complaint.deadline <= now:
                if complaint.escalation_level >= 3:
                    continue
                complaint.escalation_level = min(3, complaint.escalation_level + 1)
                extension_days = {"high": 1, "medium": 3, "low": 7}[complaint.urgency]
                complaint.deadline = now + timedelta(days=extension_days)
                _log(
                    db,
                    complaint,
                    "escalated",
                    f"Deadline exceeded; escalated to level {complaint.escalation_level}"
                    f"{' (commissioner)' if complaint.escalation_level == 3 else ''}.",
                    now,
                )
                changed = True
        if changed:
            db.commit()
    finally:
        db.close()


def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(process_deadlines, "interval", minutes=1, id="deadline-check", replace_existing=True)
        scheduler.start()
