# CivicRelay - AI-Powered Public Grievance & Accountability System

CivicRelay helps residents of Uttar Pradesh report public-service problems, routes each grievance to a likely department, and gives citizens and officers a shared way to follow progress through resolution. It combines traceable timelines, deadline escalation, citizen verification, public analytics, and optional AI assistance while keeping every automated classification and evidence check reviewable by people.

## Features

- Submit grievances in Hindi or English and receive a tracking ID, suggested department, urgency, and target deadline.
- Track the full audit timeline and confirm whether a reported fix worked.
- Detect likely duplicates within the same district and department using TF-IDF text similarity.
- Officer work queue with filters, overdue highlighting, status updates, photo evidence, and a non-binding AI evidence flag.
- Deadline escalation to level 3 (commissioner), plus auto-close after seven days without a citizen response.
- Public dashboard with district and department statistics and 30-day repeat-problem areas.
- Hindi/English responsive UI, SQLite persistence, and an optional OpenAI-compatible LLM provider.

## Tech stack

- **Backend:** Python 3.11, FastAPI, SQLAlchemy, SQLite, APScheduler, scikit-learn
- **Frontend:** React 18, Vite, React Router, Recharts, Lucide
- **AI:** provider-isolated classification and vision calls in `backend/app/services/llm.py`; keyword/unclear fallbacks keep the app usable without credentials

## Screenshots

_Screenshots placeholder — add product screenshots here._

## Local setup (Windows PowerShell)

Prerequisites: Python 3.11 and Node.js 18 or newer.

### Backend

```powershell
cd backend
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python seed.py
uvicorn app.main:app --reload
```

The API is available at `http://localhost:8000`; interactive API documentation is at `http://localhost:8000/docs`. The SQLite database is created as `backend/civicrelay.db` when running from the backend folder.

### Frontend

Open a second PowerShell window:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

### Seed data

Run `python seed.py` from `backend/` after installing the backend dependencies. It inserts six departments and 40 synthetic complaints across eight UP districts, including repeat-problem clusters, duplicate links, varied statuses, and overdue examples. Seeding is skipped when complaints already exist; to start fresh, stop the API and remove the local SQLite database file.

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./civicrelay.db` | SQLAlchemy database URL |
| `LLM_PROVIDER` | `openai` | `openai` or `openai-compatible` |
| `LLM_API_KEY` | empty | Optional API key; without it classification uses keyword matching and evidence is marked unclear |
| `LLM_MODEL` | `gpt-4o-mini` | Chat/vision-capable model name |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | OpenAI-compatible API base URL |
| `FRONTEND_ORIGINS` | `http://localhost:5173` | Comma-separated CORS origins |
| `UPLOAD_DIR` | `uploads` | Local evidence-photo storage directory |
| `OFFICER_PASSCODE` | `9876543` | Required `X-Officer-Key` credential for officer status updates; replace the demo value before deployment |

### Frontend (`frontend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:8000` | Base URL for the FastAPI service |

Never commit `.env` files or API keys. LLM requests are optional. Uploaded evidence photos are stored locally; configure persistent storage or object storage before using an ephemeral production filesystem.

## Deployment

### Backend on Render

1. Create a Render **Web Service** from this repository. Render ignores the `Procfile`, so set the build command to `pip install -r backend/requirements.txt` and the start command manually to `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
2. Set the `PYTHON_VERSION` environment variable to `3.11.9` and configure the backend environment variables above. Set `FRONTEND_ORIGINS` to the deployed Vercel origin, and replace the demo `OFFICER_PASSCODE`.
3. Configure a persistent disk and a durable `DATABASE_URL` for production; the default SQLite file and local evidence directory are suitable for development, not horizontally scaled production.
4. Run `python seed.py` from `backend/` only if you want the synthetic demo data in that deployment.

### Frontend on Vercel

1. Import the repository and set the project root to `frontend/`.
2. Use `npm run build` as the build command and `dist` as the output directory.
3. Add `VITE_API_URL` with the deployed Render API URL, then redeploy.

## Data and license

All included seed records are synthetic and contain no real personal information. CivicRelay is an open-source project under the MIT License; see [LICENSE](./LICENSE).
