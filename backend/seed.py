from datetime import datetime, timedelta

from app.database import Base, SessionLocal, engine
from app.models import AuditLog, Complaint, ComplaintLink, Department
from app.services.llm import find_duplicate

DISTRICTS = ["Lucknow", "Kanpur", "Varanasi", "Agra", "Prayagraj", "Gorakhpur", "Meerut", "Noida"]
DEPARTMENTS = ["Water", "Electricity", "Roads", "Sanitation", "Health", "Police"]

SAMPLES = {
    "Roads": [
        ("The road has deep potholes near the market and needs repair.", "en"),
        ("बाजार के पास सड़क पर बड़े गड्ढे हैं, कृपया मरम्मत कराएं।", "hi"),
        ("A broken road surface is causing traffic and safety problems.", "en"),
    ],
    "Water": [
        ("There has been no water supply in our neighbourhood for two days.", "en"),
        ("हमारे मोहल्ले में दो दिन से पानी की आपूर्ति नहीं हो रही है।", "hi"),
        ("A leaking public water pipe is flooding the lane.", "en"),
    ],
    "Sanitation": [
        ("Garbage has not been collected and is piling up on the street.", "en"),
        ("गली में कई दिनों से कूड़ा जमा है, सफाई कराई जाए।", "hi"),
        ("The roadside drain is blocked and overflowing.", "en"),
    ],
    "Electricity": [
        ("The street lights are not working on our road.", "en"),
        ("हमारे क्षेत्र में बिजली के तार लटक रहे हैं, यह खतरनाक है।", "hi"),
        ("Frequent power cuts have affected the neighbourhood.", "en"),
    ],
    "Health": [
        ("The local clinic is short of essential medicines.", "en"),
        ("स्थानीय स्वास्थ्य केंद्र में डॉक्टर उपलब्ध नहीं हैं।", "hi"),
        ("Please repair the broken handwashing facilities at the clinic.", "en"),
    ],
    "Police": [
        ("There is a damaged streetlight near the public crossing causing a safety concern.", "en"),
        ("बाजार के पास रात में सुरक्षा गश्त बढ़ाने की जरूरत है।", "hi"),
        ("Please review repeated noise complaints near the public square.", "en"),
    ],
}

# Deliberate clusters make repeat-area analytics useful in a fresh install.
DISTRICT_DEPARTMENTS = {
    "Lucknow": ["Roads", "Roads", "Roads", "Water", "Sanitation"],
    "Kanpur": ["Water", "Water", "Water", "Electricity", "Health"],
    "Varanasi": ["Sanitation", "Sanitation", "Sanitation", "Roads", "Police"],
    "Agra": ["Electricity", "Roads", "Water", "Health", "Sanitation"],
    "Prayagraj": ["Water", "Police", "Roads", "Electricity", "Health"],
    "Gorakhpur": ["Health", "Sanitation", "Water", "Roads", "Police"],
    "Meerut": ["Electricity", "Police", "Water", "Sanitation", "Roads"],
    "Noida": ["Roads", "Electricity", "Health", "Water", "Sanitation"],
}


def seed_data():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        for name in DEPARTMENTS:
            if not db.query(Department).filter_by(name=name).first():
                db.add(Department(name=name))
        db.flush()
        if db.query(Complaint).count():
            db.commit()
            print("Seed skipped: complaints already exist.")
            return

        now = datetime.utcnow()
        complaints = []
        index = 0
        for district in DISTRICTS:
            for position, department in enumerate(DISTRICT_DEPARTMENTS[district]):
                sample_text, language = SAMPLES[department][position % len(SAMPLES[department])]
                # Repeated area complaints share a clear issue, but differ in wording.
                if district == "Lucknow" and department == "Roads":
                    text = [
                        "Deep potholes on the road near the market need repair.",
                        "There are deep potholes on the market road; please repair them.",
                        "बाजार वाली सड़क पर गहरे गड्ढे हैं, मरम्मत की जरूरत है।",
                    ][position]
                    language = "hi" if "सड़क" in text else "en"
                elif district == "Kanpur" and department == "Water":
                    text = [
                        "No water supply in our neighbourhood for two days.",
                        "Our neighbourhood has had no water supply for two days.",
                        "हमारे मोहल्ले में दो दिन से पानी की आपूर्ति बंद है।",
                    ][position]
                    language = "hi" if "मोहल्ले" in text else "en"
                elif district == "Varanasi" and department == "Sanitation":
                    text = [
                        "Garbage is piling up on the street and needs collection.",
                        "Uncollected garbage is piling up on the street.",
                        "सड़क पर कूड़ा जमा है और सफाई की जरूरत है।",
                    ][position]
                    language = "hi" if "कूड़ा" in text else "en"
                else:
                    text = sample_text.replace("our neighbourhood", f"our {district} neighbourhood")

                urgency = "high" if index % 11 == 0 else ("low" if index % 7 == 0 else "medium")
                statuses = ["open", "in_progress", "pending_verification", "closed", "reopened"]
                status = statuses[index % len(statuses)]
                created_at = now - timedelta(days=(index % 18) + 1, hours=index % 13)
                response = None
                resolved_at = None
                if status == "pending_verification":
                    resolved_at = now - timedelta(days=index % 6, hours=2)
                elif status == "closed":
                    resolved_at = created_at + timedelta(hours=5 + index % 48)
                    response = "fixed"
                elif status == "reopened":
                    response = "not_fixed"
                deadline = now - timedelta(hours=4 + index) if index % 6 == 0 else now + timedelta(days=2)
                complaint = Complaint(
                    tracking_id=f"CR-SEED{index + 1:04d}",
                    text=text,
                    language=language,
                    district=district,
                    category=department,
                    department=department,
                    urgency=urgency,
                    status=status,
                    created_at=created_at,
                    deadline=deadline,
                    escalation_level=2 if index % 9 == 0 else 1,
                    classification_reason=f"Synthetic seed record routed to {department}.",
                    resolved_at=resolved_at,
                    citizen_response=response,
                )
                db.add(complaint)
                db.flush()
                db.add(AuditLog(complaint_id=complaint.id, event="filed", details="Synthetic seed complaint filed.", created_at=created_at))
                db.add(
                    AuditLog(
                        complaint_id=complaint.id,
                        event="classified",
                        details=f"Assigned to {department}; synthetic seed classification.",
                        created_at=created_at + timedelta(seconds=1),
                    )
                )
                if status in {"in_progress", "pending_verification", "closed", "reopened"}:
                    db.add(
                        AuditLog(
                            complaint_id=complaint.id,
                            event="status_updated",
                            details=f"Synthetic status: {status}.",
                            created_at=resolved_at or created_at + timedelta(hours=2),
                        )
                    )
                complaints.append(complaint)
                index += 1

        # Add links for genuinely similar seeded complaints in the same district/department.
        db.flush()
        for current_index, complaint in enumerate(complaints):
            earlier = [
                (other.id, other.text)
                for other in complaints[:current_index]
                if other.district == complaint.district and other.department == complaint.department
            ]
            match = find_duplicate(complaint.text, earlier, threshold=0.32)
            if match:
                original_id, similarity = match
                db.add(
                    ComplaintLink(
                        complaint_id=complaint.id,
                        original_complaint_id=original_id,
                        similarity=similarity,
                        created_at=complaint.created_at,
                    )
                )
        db.commit()
        print(f"Seeded {len(complaints)} synthetic complaints across {len(DISTRICTS)} districts.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_data()
