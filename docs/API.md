# API reference

Browse `/docs` for OpenAPI schemas and interactive requests. Production clients send `Authorization: Bearer <Supabase access token>`. The browser uses Supabase directly for registration, sessions, recovery and logout. Send JSON for profile and actions, and multipart form data with a `file` field for uploads. Screenshot multipart also accepts `language=en|ta`. Write clients need a Content-Length header, which browsers and ordinary HTTP clients add automatically.

- `POST /documents` returns `201` and `{id,status:"ready"}` once indexing is committed.
- `GET /documents/{id}` returns metadata, numbered pages, saved AI history and the private access policy.
- `POST /documents/{id}/actions` accepts `mode`, including `summarize`, optional `language` (en or ta), `level` (very simple, beginner, normal, detailed), `selection` for translate/simplify, and `question` for chat. The response has `text` plus mode-specific `source`, `sources`, `question` or `report` fields. Chat sources carry database chunk IDs, page or section numbers and excerpts.
- `GET /activity` returns recent action metadata. Detailed outputs live on each document.
- `PATCH /documents/{id}` accepts `{name}`. `DELETE /documents/{id}` returns `204`.
- `GET /health` checks liveness. `GET /ready` checks the Supabase gateway. `GET /metrics` requires the separate monitoring token.

Expected error responses include 401 for invalid or missing authorization, 404 for unavailable documents, 413 for size limits, 415 for unsupported file types, 422 for unreadable files or invalid inputs, 429 for rate/busy limits, 502 for model failures, and 503 for missing configuration or unavailable account/database services.
