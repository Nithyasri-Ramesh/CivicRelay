from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base


class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(80), unique=True, nullable=False, index=True)
    complaints = relationship("Complaint", back_populates="department_record")


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    tracking_id = Column(String(24), unique=True, nullable=False, index=True)
    text = Column(Text, nullable=False)
    language = Column(String(2), nullable=False, default="en")
    district = Column(String(80), nullable=False, index=True)
    category = Column(String(80), nullable=False)
    department = Column(String(80), ForeignKey("departments.name"), nullable=False, index=True)
    urgency = Column(String(12), nullable=False, default="medium", index=True)
    status = Column(String(32), nullable=False, default="open", index=True)
    created_at = Column(DateTime, nullable=False)
    deadline = Column(DateTime, nullable=False, index=True)
    escalation_level = Column(Integer, nullable=False, default=1)
    classification_reason = Column(String(300), nullable=False)
    resolved_at = Column(DateTime, nullable=True)
    citizen_response = Column(String(24), nullable=True)

    department_record = relationship("Department", back_populates="complaints")
    duplicate_links = relationship(
        "ComplaintLink",
        foreign_keys="ComplaintLink.complaint_id",
        back_populates="complaint",
        cascade="all, delete-orphan",
    )
    evidence = relationship("Evidence", back_populates="complaint", cascade="all, delete-orphan")


class ComplaintLink(Base):
    __tablename__ = "complaint_links"
    __table_args__ = (UniqueConstraint("complaint_id", "original_complaint_id"),)

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id"), nullable=False, index=True)
    original_complaint_id = Column(Integer, ForeignKey("complaints.id"), nullable=False, index=True)
    similarity = Column(Integer, nullable=False)
    created_at = Column(DateTime, nullable=False)
    complaint = relationship("Complaint", foreign_keys=[complaint_id], back_populates="duplicate_links")
    original_complaint = relationship("Complaint", foreign_keys=[original_complaint_id])


class AuditLog(Base):
    __tablename__ = "audit_log"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id"), nullable=False, index=True)
    event = Column(String(60), nullable=False)
    details = Column(Text, nullable=False, default="")
    created_at = Column(DateTime, nullable=False)


class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id"), nullable=False, index=True)
    file_name = Column(String(255), nullable=False)
    stored_path = Column(String(500), nullable=False)
    check_match = Column(String(16), nullable=False, default="unclear")
    check_reason = Column(String(500), nullable=False, default="AI check unavailable; human review required.")
    created_at = Column(DateTime, nullable=False)
    complaint = relationship("Complaint", back_populates="evidence")
