# Development log

- Retain extracted text, history and vectors until user deletion or the retention deadline. Discard upload originals after processing.
- Apply database RLS using the actual caller JWT. Keep documents private to the owner.
- Use synchronous bounded processing for first release. The client reports progress while awaiting a single atomic database transaction.
- Keep admin telemetry aggregate-only and under a separate monitoring secret.
- Built extraction, Auth verification, owner-scoped DB access, transactional ingest, analysis endpoints and a separate embedding service in `backend/`, `embeddings/` and `supabase/migrations/`.
- Built the React workspace, speech tools and responsive design in `frontend/src/`.
- Exercised RLS and cosine retrieval in embedded PostgreSQL with pgvector. The test excludes only the cron statements and uses a simulated Supabase Auth UID context.
- Corrected Vitest's discovery scope so it skips Playwright specs. Replaced the unavailable system Chromium with a compatible test binary for local verification. CI installs Playwright's bundled browser.
- Added deployment manifests, CI and the verification reports. Live provider, account, and production verification remain pending.

## Phase 2

- Preserved the original application structure and added an incremental migration for bounded, authenticated ingest and summarization history.
- Patched vulnerable dependency versions, added model and embedding request limits, and stopped returning validation input values.
- Added a summarization action, language tags for extracted Tamil, keyboard skip focus, narrow-layout adjustments, and Vercel headers.
- Added live smoke scripts for configured accounts and a direct HTTP check for real multilingual embeddings. Expanded mocked browser coverage for session persistence, recovery redirect, Tamil rendering, screenshot interaction and reflow.

## Phase 3

- Preserved the pinned multilingual worker and measured local process memory before choosing a laptop-hosted worker for the zero-fee demo.
- Added deadlines and actionable provider quota/auth/timeout responses. Vision can degrade to an explicitly labeled real OCR result without using another cloud model.
- Added optional private Storage SQL with user folder and owner checks. App uploads still discard raw originals.
- Extended synthetic smoke checks to test real vision, Tamil output and cross-user access once credentials are present. Added exact local setup, environment and verification instructions.

## Final refinement

- Added safe GFM output, improved Tamil translation policy, scoped document language selection and explicit self-hosted Tamil audio.
- Improved progress and citations, image payload adaptation, landing, Auth and responsive workspace presentation.
- Kept local Compose and the Supabase schema. Added a separate hosted INT8 worker using the same checkpoint and a memory-mapped token table, with startup readiness and bounded warm-up retries.
- Documented Windows side-by-side upgrade, publication, evaluation of existing vectors and rollback.
