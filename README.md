# AccessAble AI

Making Digital Information Accessible to Everyone.

A private document workspace providing OCR, English and Tamil AI tools, source-linked questions, browser speech, form guidance and screenshot explanation.

## Run locally

Prerequisites are Docker with Compose, Node.js 22+, a Supabase project (or a local Supabase CLI stack), and a text/vision API compatible with Chat Completions. Use disposable documents while validating your providers.

1. Apply both [SQL migrations](supabase/migrations) in order using the Supabase SQL editor. With a Supabase CLI setup (run `supabase init` first if required), run `supabase link --project-ref YOUR_PROJECT_REF` and `supabase db push` from this folder. For local Supabase, configure the API container to reach the local Supabase gateway from its Docker network.
2. Set Site URL to `http://localhost:5173` and allow `http://localhost:5173/` as an Auth redirect in Supabase. Enable email/password authentication.
3. Copy the examples and generate a shared embedding key.

```sh
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

4. Populate both env files. Use the Supabase publishable key for `SUPABASE_KEY` and `VITE_SUPABASE_KEY`. Set `AI_BASE_URL` to the provider's API root ending in `/v1` where applicable, and set `AI_API_KEY`, `AI_MODEL` and `VISION_MODEL`. Set the generated value as `EMBEDDING_KEY` in `backend/.env`. Provide the same key when starting Compose, without pasting it into shared logs.

```sh
docker compose --env-file backend/.env up --build
```

5. In a second terminal, launch the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The first embedding request loads and downloads the multilingual model. Wait for the download before retrying an upload. For manual local runs, use `uvicorn app.main:app --port 8000` from `backend/` after installing its requirements. Run the embedding service separately with `uvicorn main:app --port 8001` from `embeddings/` with its own requirements and shared key. Install Tesseract with both `eng` and `tam` language data on the API machine.

## Project documentation

- [Architecture, schema and API contract](docs/ARCHITECTURE.md)
- [API integration guide](docs/API.md)
- [Privacy and security](docs/SECURITY.md)
- [Deployment guide](DEPLOYMENT_GUIDE.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Test report](TEST_REPORT.md)
- [Project status](PROJECT_STATUS.md)
- [Development log](DEVELOPMENT_LOG.md)

## Phase 2 verification

See the [requirements checklist](docs/REQUIREMENTS_COMPARISON.md), [security report](SECURITY_REPORT.md) and [test report](TEST_REPORT.md). Run the backend tests with `python -m pytest -q` from `backend/` after installing `pytest`. Run `npm ci && npm run build && npm test` from `frontend/`. Install Chromium with `npx playwright install chromium`, then run `npm run e2e`. The [deployment guide](DEPLOYMENT_GUIDE.md) includes separately executed, opt-in real-service checks.

## Phase 3 integration

Begin with [Action required](ACTION_REQUIRED.md), [environment setup](ENVIRONMENT_SETUP.md) and the [₹0 cost report](FREE_TIER_COST_REPORT.md). The deployed-services checklist is in [project status](PROJECT_STATUS.md). Local inference and OCR are verified. Hosted Auth and generative providers require credentials.

## Final release

Use the [Windows upgrade guide](UPGRADE_WINDOWS.md) to preserve configuration and Supabase data. The [deployment guide](DEPLOYMENT_GUIDE.md) describes the lightweight hosted worker, publication steps and free-tier limits. See [status](PROJECT_STATUS.md) and [verification](TEST_REPORT.md) for the evidence and remaining checks.
