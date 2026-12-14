"""Provider-isolated LLM calls and deterministic fallbacks."""

import base64
import json
import os
from typing import Dict, List, Optional, Tuple

import httpx
from dotenv import load_dotenv
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

load_dotenv()

DEPARTMENTS = ["Water", "Electricity", "Roads", "Sanitation", "Health", "Police"]
_KEYWORDS = {
    "Water": ["water", "पानी", "pipeline", "पाइपलाइन", "नल", "टंकी", "leak", "लीक"],
    "Electricity": ["electric", "बिजली", "power cut", "transformer", "ट्रांसफार्मर", "खंभा", "खंभे", "तार", "streetlight", "कटौती"],
    "Roads": ["road", "सड़क", "pothole", "गड्ढा", "गड्ढे", "bridge", "पुल"],
    "Sanitation": ["garbage", "कूड़ा", "कचरा", "सफाई", "drain", "नाली", "नाला", "sewer"],
    "Health": ["hospital", "अस्पताल", "clinic", "दवा", "डॉक्टर", "स्वास्थ्य"],
    "Police": ["police", "पुलिस", "theft", "चोरी", "crime", "गश्त"],
}


def _client_config() -> Optional[Tuple[str, str, str]]:
    key = os.getenv("LLM_API_KEY", "").strip()
    if not key:
        return None
    provider = os.getenv("LLM_PROVIDER", "openai").strip().lower()
    if provider not in {"openai", "openai-compatible"}:
        raise RuntimeError(f"Unsupported LLM_PROVIDER: {provider}")
    return (
        key,
        os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/"),
        os.getenv("LLM_MODEL", "gpt-4o-mini"),
    )


def _chat(messages: List[Dict], *, json_mode: bool = True) -> Dict:
    config = _client_config()
    if config is None:
        raise RuntimeError("LLM_API_KEY is not configured")
    key, base_url, model = config
    payload = {"model": model, "messages": messages, "temperature": 0}
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    response = httpx.post(
        f"{base_url}/chat/completions",
        headers={"Authorization": f"Bearer {key}"},
        json=payload,
        timeout=30,
    )
    response.raise_for_status()
    return response.json()


def _extract_json(response: Dict) -> Dict:
    return json.loads(response["choices"][0]["message"]["content"])


def classify_complaint(text: str) -> Dict[str, str]:
    try:
        result = _extract_json(_chat([
            {
                "role": "system",
                "content": (
                    "Classify an Indian public grievance. Return strict JSON with exactly "
                    'department (one of Water, Electricity, Roads, Sanitation, Health, Police), '
                    'urgency (low, medium, high), and a concise one-line reason.'
                ),
            },
            {"role": "user", "content": text},
        ]))
        department = result.get("department")
        urgency = result.get("urgency")
        reason = str(result.get("reason", "")).strip()
        if department not in DEPARTMENTS or urgency not in {"low", "medium", "high"} or not reason:
            raise ValueError("Invalid classification response")
        return {"department": department, "urgency": urgency, "reason": reason[:300]}
    except (httpx.HTTPError, RuntimeError, ValueError, KeyError, TypeError, json.JSONDecodeError):
        lowered = text.lower()
        scores = {
            name: sum(len(keyword) for keyword in words if keyword.lower() in lowered)
            for name, words in _KEYWORDS.items()
        }
        department = max(DEPARTMENTS, key=lambda name: scores[name]) if any(scores.values()) else "Sanitation"
        urgency_terms = ["urgent", "emergency", "danger", "immediately", "आपात", "तत्काल", "खतरा"]
        urgency = "high" if any(word in lowered for word in urgency_terms) else "medium"
        reason = (
            f"Matched {department.lower()} service keywords."
            if scores[department]
            else "No clear service keyword found; routed for department review."
        )
        return {"department": department, "urgency": urgency, "reason": reason}


def find_duplicate(text: str, candidates: List[Tuple[int, str]], threshold: float = 0.42):
    """Return (existing complaint id, similarity) for the strongest TF-IDF match."""
    if not candidates:
        return None
    corpus = [text] + [candidate_text for _, candidate_text in candidates]
    try:
        matrix = TfidfVectorizer(analyzer="char", ngram_range=(2, 4), min_df=1).fit_transform(corpus)
        scores = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
    except ValueError:
        return None
    best_index = int(scores.argmax())
    score = float(scores[best_index])
    if score < threshold:
        return None
    return candidates[best_index][0], round(score * 100)


def check_evidence(complaint_text: str, image_bytes: bytes, content_type: str) -> Dict[str, str]:
    try:
        media_type = content_type if content_type.startswith("image/") else "image/jpeg"
        encoded = base64.b64encode(image_bytes).decode("ascii")
        response = _chat(
            [
                {
                    "role": "system",
                    "content": (
                        "Assess whether the supplied proof photo appears relevant to the public "
                        "grievance. Return JSON with match exactly likely, unlikely, or unclear, "
                        "and a one-line reason. This is only a human-review flag."
                    ),
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": complaint_text},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:{media_type};base64,{encoded}"},
                        },
                    ],
                },
            ]
        )
        result = _extract_json(response)
        match = result.get("match")
        reason = str(result.get("reason", "")).strip()
        if match not in {"likely", "unlikely", "unclear"} or not reason:
            raise ValueError("Invalid evidence response")
        return {"match": match, "reason": reason[:500]}
    except (httpx.HTTPError, RuntimeError, ValueError, KeyError, TypeError, json.JSONDecodeError):
        return {"match": "unclear", "reason": "AI check unavailable; human review required."}
