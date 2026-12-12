# Environment setup

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Start the backend from `backend/` so it reads the right file. Vite reads from `frontend/`. On Windows PowerShell, use `Copy-Item backend/.env.example backend/.env` and `Copy-Item frontend/.env.example frontend/.env`. The root example is a reference for shell variables used by smoke tests. Populate secrets only in ignored local files or the target service's secret settings.

| Variable | Where it belongs | Required | Sensitive | Purpose and source |
| --- | --- | --- | --- | --- |
| `SUPABASE_URL` | API and live smoke | Yes | No | Supabase project URL from Connect or Project Settings. |
| `SUPABASE_KEY` | API and live smoke | Yes | No | Project API Keys → Publishable key. A legacy anon key can also be used. |
| `VITE_SUPABASE_URL` | Vite/Vercel | Yes | No | Same public project URL. |
| `VITE_SUPABASE_KEY` | Vite/Vercel | Yes | No | Same public publishable key. RLS controls access. |
| `VITE_API_URL` | Vite/Vercel | Yes for hosted | No | Local `http://localhost:8000` or eventual Render HTTPS origin. |
| `FRONTEND_ORIGIN` | API/Render | Yes for hosted | No | Exact frontend origin without trailing slash. Default `http://localhost:5173`. |
| `AI_BASE_URL` | API/Render | For generation | No | `https://generativelanguage.googleapis.com/v1beta/openai` for Gemini. |
| `AI_API_KEY` | API/Render | For generation | **Yes** | Google AI Studio → API Keys, from an eligible Free project with billing disabled. |
| `AI_MODEL`, `VISION_MODEL` | API/Render | For respective operations | No | Start with `gemini-3.5-flash-lite` after verifying both capabilities in the project. |
| `AI_TIMEOUT_SECONDS` | API/Render | Optional | No | Per outbound model request, default 55 seconds. Supported range 5–60. |
| `EMBEDDING_URL` | API/Render and worker smoke | Yes | No | Compose supplies `http://embeddings:8001/embed`. Native local worker uses `http://localhost:8001/embed`. Hosted API needs HTTPS reachable by Render. |
| `EMBEDDING_KEY` | API and worker | Yes | **Yes** | Generate a random shared value with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Use the same value at both ends. |
| `EMBEDDING_TIMEOUT_SECONDS` | API/Render | Optional | No | Per outbound embedding request, default 90 seconds. Supported range 5–120. |
| `MONITOR_TOKEN` | API/Render | Optional | **Yes** | Separate randomly generated key for protected metrics. Render Blueprint can generate it. |
| `PORT` | API or worker host | Optional | No | Assigned by Render or selected locally by the host. Docker defaults to API 8000 and worker 8001. |
| `MAX_UPLOAD_BYTES` | API | Optional | No | Defaults to 10 MiB. Lower for constrained demos. UI and optional bucket default to 10 MiB. |
| `SIMILARITY_FLOOR` | API | Optional | No | Default 0.35 for the pinned embeddings. Recalibrate using a real corpus before changing it. |
| `LIVE_API_URL` | Smoke shell only | For live smoke | No | URL of the API under test, local or hosted. |
| `LIVE_USER_EMAIL`, `LIVE_OTHER_EMAIL` | Smoke shell only | For live smoke | Private | Two disposable, confirmed accounts created in Supabase Auth. |
| `LIVE_USER_PASSWORD`, `LIVE_OTHER_PASSWORD` | Smoke shell only | For live smoke | **Yes** | The corresponding disposable account passwords. |

SMTP settings live in Supabase Auth. If required, configure SMTP host, port, user, password and verified sender from your chosen email provider. SMTP passwords stay in that dashboard. Never put Supabase secret/service-role keys, provider keys, SMTP credentials, or passwords in `VITE_*`, commits, or shared archives.

Phase 4 adds optional API `EMBEDDING_MAX_CHUNKS` (non-secret, default 400, recommended 48 on the Render Blueprint). The hosted worker image sets `EMBEDDING_ENGINE=onnx` automatically. `ONNX_MODEL_DIR` is optional for local worker experiments and defaults to `/opt/accessable-model`. The supported local Compose path needs no environment changes.
