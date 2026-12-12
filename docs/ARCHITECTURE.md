# Technical specification

AccessAble AI gives signed-in users a private document workspace. English and Tamil are first-class input and output languages. Auth sessions are managed by Supabase Auth. FastAPI validates the bearer token against Auth and forwards it to PostgREST, where database policies independently enforce ownership.

```mermaid
flowchart LR
  UI["React workspace"] --> Auth["Supabase Auth"]
  UI --> API["FastAPI"]
  API --> DB["Postgres with RLS"]
  API --> Extract["Document extraction and OCR"]
  Extract --> Embed["Multilingual embeddings"]
  Embed --> DB
  DB --> API
  API --> LLM["Text and vision provider"]
```

## Data model

Profiles store names and user preferences. Documents own pages, vector chunks and activity history through foreign keys. A single database transaction publishes extracted pages and their embeddings. Original uploads are temporary. Document previews are extracted text views. DOCX page numbers are logical sections because pagination depends on rendering. Chat is stateless across questions and its results are saved in document history.

## API contract

| Method and path | Input and result |
| --- | --- |
| GET /activity | Recent action metadata |
| GET /health | Process liveness |
| GET /ready | Database and Auth gateway reachability |
| GET /metrics | Monitoring token. Aggregate process counters |
| GET, PUT /profile | Profile and preferences |
| GET, POST /documents | List metadata or process multipart upload |
| GET, PATCH, DELETE /documents/{id} | Pages and history, rename or cascade delete |
| POST /documents/{id}/actions | Simplify, translate, chat, form or accessibility report |
| POST /screen | Multipart image and response language |

FastAPI publishes the detailed schema at /docs locally.

## Layout and milestones

1. backend/app and supabase/migrations for extraction, authorization, persistence and AI.
2. frontend/src for Auth, dashboard, document reader, preferences and screen companion.
3. backend/tests and frontend/e2e for verification. docs and deployment manifests for delivery.
