# AccessAble AI

**Making digital information accessible to everyone.**

AccessAble AI is a full-stack, AI-powered document accessibility platform that helps people read, understand and interact with digital information in English and Tamil. It brings optical character recognition (OCR), plain-language explanations, translation, document-grounded question answering and speech tools into one private, responsive workspace.

[![Live Demo](https://img.shields.io/badge/Live_Demo-AccessAble_AI-0d9488?style=for-the-badge)](https://access-able-ai-zeta.vercel.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=black)](https://supabase.com/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

## Live application

| Resource | Link |
| --- | --- |
| Web application | [access-able-ai-zeta.vercel.app](https://access-able-ai-zeta.vercel.app/) |
| Source code | [github.com/naveen-637/AccessAble-AI](https://github.com/naveen-637/AccessAble-AI) |
| Backend API | [accessable-ai-api-1800.onrender.com](https://accessable-ai-api-1800.onrender.com) |
| API health | [/health](https://accessable-ai-api-1800.onrender.com/health) |
| Embedding readiness | [/ready](https://accessable-ai-embeddings.onrender.com/ready) |

**Release status:** v1.0.0 — frontend and both backend services deployed. Full production feature testing and confirmation of the API production origin remain outstanding. Free hosting can cause cold starts and slower responses. Use synthetic or non-sensitive documents for the public demo.

## Problem statement

Complex documents, unfamiliar languages, dense instructions and inaccessible screen content can make everyday digital information difficult to understand. Existing tools often require users to switch between separate OCR, translation, summarization and speech applications.

AccessAble AI combines these capabilities in a single workflow, with particular attention to English and Tamil language support, readable outputs, keyboard interaction and source-linked answers.

## Key features

| Feature | Description |
| --- | --- |
| Secure user accounts | Supabase email/password authentication, session management and password recovery workflows. |
| Document workspace | Upload, open, rename and delete documents; review extracted text and saved AI results. |
| OCR and text extraction | Extract text from PDFs, DOCX files and PNG/JPEG images, including scanned English and Tamil content. |
| AI simplification | Convert complex text into more approachable explanations with selectable reading levels. |
| Summarization | Condense documents into key information. |
| Bilingual translation | Translate text into English or Tamil using a direct output-language selector; mixed-script checks support Tamil output quality. |
| Document Q&A (RAG) | Retrieve relevant document chunks and generate answers with clickable page or section references and supporting excerpts. |
| Text-to-speech | Browser speech playback, plus on-demand self-hosted Tamil WAV synthesis using eSpeak NG. |
| Voice input | Optional browser-based dictation, where supported, for document questions. |
| Screenshot companion | Explain screenshots using Gemini vision, with an OCR-only fallback when vision inference fails. |
| Form guidance | Explain form content and provide guidance without automatically submitting forms. |
| Accessibility report | AI-assisted suggestions for understanding document accessibility barriers; not a formal compliance audit. |
| Readable AI results | Safe Markdown rendering for headings, lists, tables, code and emphasis in responses and history. |
| Responsive interface | Landing page, authentication screens, dashboard, reader, settings and progress indicators designed for desktop and mobile. |

### Supported inputs

- Documents: PDF and DOCX
- Images: PNG, JPG and JPEG
- Default upload limit: 10 MiB, subject to additional extraction and indexing limits
- Input and output languages: English and Tamil; the application interface is English

PDF citations refer to extracted page numbers. DOCX citations refer to logical sections rather than rendered page numbers. The document reader displays extracted text, not the original file layout.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Lucide React |
| Markdown | react-markdown, remark-gfm |
| Backend | Python 3.12, FastAPI, Uvicorn, HTTPX, Pydantic |
| AI generation and vision | Google Gemini 3.5 Flash-Lite through a Chat Completions-compatible API |
| Document processing | PyMuPDF, python-docx, Pillow, Tesseract OCR (English and Tamil) |
| Embeddings | Multilingual MiniLM, 384-dimensional vectors; PyTorch locally, quantized ONNX Runtime for hosted deployment |
| Retrieval | PostgreSQL, pgvector, cosine similarity and source-grounded generation |
| Authentication and database | Supabase Auth, PostgreSQL, Row Level Security (RLS) |
| Speech | Browser Web Speech APIs, self-hosted eSpeak NG for Tamil audio |
| Testing | Pytest, Vitest, Playwright, axe-core, embedded PostgreSQL/pgvector fixtures |
| Infrastructure | Docker Compose, GitHub, Vercel, Render, Supabase |

## System architecture

```mermaid
flowchart LR
    U[User] --> UI[React / Vite frontend]
    UI --> AUTH[Supabase Auth]
    UI -->|Authenticated requests| API[FastAPI backend]
    API -->|Validate session| AUTH
    API --> EXT[Document extraction and OCR]
    EXT --> EMB[Multilingual embedding worker]
    EMB --> API
    API --> DB[(Supabase PostgreSQL + pgvector)]
    API -->|Retrieved excerpts / screenshots| AI[Gemini text and vision]
    AI --> API
    API --> TTS[eSpeak NG Tamil synthesis]
    API --> UI
    UI --> SP[Browser speech and dictation]
```

### How document question answering works

1. The user signs in and uploads a supported file.
2. The backend validates the upload and extracts text using native parsers or OCR.
3. Text is split into chunks and converted to normalized 384-dimensional multilingual embeddings.
4. Extracted pages and chunk vectors are stored in Supabase under the authenticated user's ownership.
5. A question is embedded and matched against relevant chunks using vector similarity.
6. Retrieved excerpts are provided to the configured AI model as context.
7. The generated answer is displayed with validated source references and excerpts.

The final hosted embedding worker uses an INT8 approximation of the original model and a memory-mapped embedding lookup. It preserves the existing 384-dimensional schema without a database migration. Compatibility has been tested on a small English/Tamil fixture set, not an entire production corpus.

## Database and security

The main database entities are `profiles`, `documents`, `document_pages`, `document_chunks` and `activity_logs`.

- Supabase Auth issues user sessions; FastAPI validates bearer tokens.
- Database operations use the caller's JWT and owner-specific RLS policies.
- Original uploads are temporary; extracted pages, vectors and AI history are retained in the document workspace.
- Deleting a document cascades to its associated records. A scheduled expiry job is configured for documents older than 30 days.
- Upload limits, format validation, restricted CORS and process-local rate limiting are implemented.
- AI output rendering suppresses raw HTML, remote images and model-generated links.
- Screenshot images are sent to the configured vision provider without database persistence.
- Gemini API keys and the shared embedding key remain server-side. Only the Supabase publishable key is used in the browser.

**Privacy:** The configured AI provider receives relevant text or screenshots. Browser dictation may use a browser vendor's service. The Gemini free tier may have different data-use and retention terms from paid tiers. Do not upload sensitive, confidential, medical or personal documents to the public demo. Self-hosted Tamil synthesis does not call an external speech API. No formal security or accessibility compliance certification is claimed.

## Repository structure

```text
AccessAble-AI/
├── frontend/
│   ├── src/                      # React UI, API client, speech and Markdown
│   ├── e2e/                      # Playwright browser tests
│   ├── .env.example
│   └── vercel.json               # Hosting configuration and security headers
├── backend/
│   ├── app/                      # FastAPI, OCR, AI, translation and Tamil audio
│   ├── tests/                    # Backend tests
│   ├── .env.example
│   └── Dockerfile
├── embeddings/                   # Local PyTorch and hosted INT8 ONNX workers
├── supabase/
│   ├── migrations/               # Database schema and access policies
│   └── optional_private_storage.sql
├── scripts/                      # Provider and live-service smoke checks
├── docs/                         # Architecture, API, security, troubleshooting
├── .github/workflows/verify.yml  # Verification workflow
├── compose.yaml                  # Local Docker services
├── render.yaml                   # Render Blueprint
├── DEPLOYMENT_GUIDE.md
├── UPGRADE_WINDOWS.md
├── TEST_REPORT.md
└── README.md
```

## Getting started locally (Windows)

### Prerequisites

- Git, Docker Desktop with Compose, Node.js 22 or newer
- Python 3 for generating the shared key and running optional local checks
- A Supabase project (or a local Supabase CLI stack)
- A compatible text/vision AI provider key

### 1. Clone the repository

```powershell
git clone https://github.com/naveen-637/AccessAble-AI.git
cd AccessAble-AI
```

### 2. Set up Supabase

For a **new** database, execute the two SQL migrations in [`supabase/migrations`](supabase/migrations) in filename order using the Supabase SQL Editor, or follow the CLI instructions in the [environment setup guide](ENVIRONMENT_SETUP.md). Enable email/password authentication and allow `http://localhost:5173/` as a redirect URL. Existing users upgrading from Phase 3 do not need to rerun the migrations; see the [upgrade guide](UPGRADE_WINDOWS.md).

### 3. Configure the environment

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Run the copy commands only for a fresh checkout; do not overwrite an existing working configuration. Use the generated shared secret for `EMBEDDING_KEY`.

**Backend — `backend/.env`** (example only):

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
FRONTEND_ORIGIN=http://localhost:5173
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_API_KEY=YOUR_GEMINI_API_KEY
AI_MODEL=gemini-3.5-flash-lite
VISION_MODEL=gemini-3.5-flash-lite
EMBEDDING_URL=http://localhost:8001/embed
EMBEDDING_KEY=YOUR_RANDOM_SHARED_KEY
MONITOR_TOKEN=
MAX_UPLOAD_BYTES=10485760
SIMILARITY_FLOOR=0.35
AI_TIMEOUT_SECONDS=55
EMBEDDING_TIMEOUT_SECONDS=90
EMBEDDING_MAX_CHUNKS=400
```

**Frontend — `frontend/.env`**:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
VITE_API_URL=http://localhost:8000
```

Never commit `.env` files or expose provider secrets. Do not use a Supabase secret or service-role key in frontend configuration. Docker Compose overrides the local embedding URL to the internal worker address.

### 4. Start the backend and embedding worker

```powershell
docker compose --env-file backend/.env up --build -d
docker compose --env-file backend/.env ps
```

Check [http://localhost:8000/health](http://localhost:8000/health). The first model initialization can require a download. Preserve the Docker model-cache volume when upgrading.

### 5. Start the frontend

In a separate terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), sign in and upload a synthetic test document.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Backend liveness |
| GET | `/ready` | Supabase gateway readiness |
| GET | `/metrics` | Token-protected aggregate counters |
| GET / PUT | `/profile` | User preferences and profile |
| GET | `/activity` | Recent activity |
| GET / POST | `/documents` | List and upload documents |
| GET / PATCH / DELETE | `/documents/{id}` | Read, rename or delete a document |
| POST | `/documents/{id}/actions` | AI simplification, summary, translation, Q&A, form guidance and accessibility report |
| POST | `/screen` | Screenshot explanation |

Private routes require a valid Supabase bearer access token. Consult the [API reference](docs/API.md) and local FastAPI [OpenAPI documentation](http://localhost:8000/docs) for schemas.

## Testing and validation

Final release verification reported on 12 December 2026:

| Test suite | Result |
| --- | ---: |
| Backend Pytest | 46 passed |
| Frontend Vitest | 4 passed |
| Playwright browser tests | 4 passed |
| **Total automated tests** | **54 passed** |
| TypeScript and Vite production build | Passed |
| Local real English/Tamil OCR | Passed |
| Local real Tamil WAV synthesis | Passed |
| Local quantized embedding HTTP inference | Passed |

The hosted embedding candidate measured approximately **421 MiB peak resident memory** in a local Linux 48-chunk HTTP test. Old/new vector cosine alignment measured 0.9906–0.9972 over eight sample texts. These are local fixture results, not a production performance guarantee. Browser integration tests use mocked Auth/AI/audio transport, and API tests use some provider doubles. See the [full test report](TEST_REPORT.md) for methodology and limitations.

Run tests locally:

```powershell
# From the repository root, in an environment with Python dependencies installed
cd backend
python -m pip install -r requirements.txt pytest
python -m pytest -q
```

```powershell
# From the repository root
cd frontend
npm ci
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Full backend OCR and audio tests require Tesseract English/Tamil data and eSpeak NG to be installed. The Docker API image includes the runtime packages. See the test report for optional real-service checks.

## Cloud deployment

The project is deployed using the following infrastructure:

| Service | Responsibility | Hosting tier |
| --- | --- | --- |
| GitHub | Source control | Free |
| Vercel | React frontend | Hobby |
| Render | FastAPI API | Free (dashboard confirmed) |
| Render | ONNX embedding worker | Free (Blueprint configuration) |
| Supabase | Auth, PostgreSQL and pgvector | Free |
| Gemini | Text and vision | Free-tier target |

The deployment targets **₹0 within applicable free-tier quotas**. This is not a guarantee of unlimited free usage. The Render services share the workspace's free instance-hour allocation and may sleep after inactivity. Cold starts, CPU restrictions, upload limits and AI provider rate limits can affect the public demo.

To reproduce this deployment:

1. Publish the source to GitHub without private environment files.
2. Deploy the two services using [`render.yaml`](render.yaml), keeping both instance plans Free.
3. Set the API's `EMBEDDING_URL` to the worker's actual HTTPS URL plus `/embed` and use an identical private `EMBEDDING_KEY` for both services.
4. Import the repository into Vercel using the `frontend` root directory and the Vite preset. Set the three `VITE_*` variables.
5. Set API `FRONTEND_ORIGIN` to the exact deployed frontend origin (no trailing slash).
6. Set the Supabase Site URL and allow the production redirect URL; keep localhost allowlisted for local development.
7. Verify readiness, authentication, document upload, citations, translation, speech and screenshot analysis on the deployed application.

See the [deployment guide](DEPLOYMENT_GUIDE.md) for detailed configuration, worker compatibility and smoke tests. Its historical verification sections describe the pre-deployment release; this README records the subsequent deployment status.

## Current limitations and future improvements

- Complete post-upgrade live smoke tests and verify hosted memory use and cold-start behavior.
- Review Tamil translation quality and real Windows/browser Tamil playback.
- Validate manual screen-reader interaction, native zoom and physical microphone support.
- Expand multilingual retrieval benchmarks and document-format coverage.
- Strengthen public-rollout abuse controls, observability and provider privacy controls.

AI answers can contain errors; citations aid review but do not guarantee correctness. The project is an academic demonstration and is not presented as a certified production accessibility solution.

## Documentation

| Document | Description |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Technical specification and data model |
| [API reference](docs/API.md) | Endpoints and response contracts |
| [Security and privacy](docs/SECURITY.md) | Authorization, retention and data handling |
| [Security report](SECURITY_REPORT.md) | Security verification scope |
| [Environment setup](ENVIRONMENT_SETUP.md) | Configuration instructions |
| [Deployment guide](DEPLOYMENT_GUIDE.md) | Free-tier cloud deployment |
| [Windows upgrade guide](UPGRADE_WINDOWS.md) | Safe upgrade of an existing installation |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | Common errors and remedies |
| [Test report](TEST_REPORT.md) | Test evidence and limitations |
| [Project status](PROJECT_STATUS.md) | Historical final-refinement status |
| [Development log](DEVELOPMENT_LOG.md) | Development milestones |
| [Free-tier cost report](FREE_TIER_COST_REPORT.md) | Cost assumptions and constraints |

## Developer

**Naveenkumar P** — academic AI accessibility project

- GitHub: [@naveen-637](https://github.com/naveen-637)
- Project: [AccessAble-AI](https://github.com/naveen-637/AccessAble-AI)
- Demo: [AccessAble AI](https://access-able-ai-zeta.vercel.app/)

## License

No license is currently specified in the repository. Public source visibility does not itself grant permission to redistribute or reuse the code. Third-party dependencies and models retain their respective licenses.

---

**AccessAble AI — Read. Understand. Communicate.**
