# Free deployment and publication

Local users should first follow [UPGRADE_WINDOWS.md](UPGRADE_WINDOWS.md). The hosted setup uses Vercel Hobby, Render Free for both the API and the lightweight worker, the existing Supabase project, and your Gemini free-tier key. It needs no always-on laptop or tunnel.

## Publish to GitHub

Create an empty private repository, then run from the final project folder. The existing .env files are ignored. Check the staged names before committing.

```powershell
git init -b main
git check-ignore backend/.env frontend/.env
git add .
git diff --cached --name-only
git commit -m "Release AccessAble AI"
git remote add origin https://github.com/YOUR_ACCOUNT/accessable-ai.git
git push -u origin main
```

For an existing Git checkout keep its history and remote. Never force-add environment files. You may keep your source repository private subject to your hosting account's integration support.

## Configure Render Free and Vercel Hobby

1. In Render create a Blueprint using `render.yaml`. Confirm both services use **Free** before applying. The worker builds on Linux x86-64 with AVX2 and downloads the frozen model artifacts during image build. It checks the model hashes and uses a memory-mapped token lookup at runtime. The worker's `/ready` endpoint reports 200 only after startup inference.
2. Generate a new shared embedding key locally with `python -c "import secrets; print(secrets.token_urlsafe(32))"`. Store the same value in the Render API and worker settings. Set API `EMBEDDING_URL` to the embedding service HTTPS URL plus `/embed`. Keep `EMBEDDING_MAX_CHUNKS=48` for the free demo. Leave the local value unset or 400.
3. Set the API's Supabase URL and publishable key, and your existing Gemini base URL, text model, vision model and secret API key in the Render dashboard. Keep paid billing disabled on your Gemini project. Use synthetic data when using a provider tier that may retain or use submitted prompts.
4. In Vercel import the repository, choose Vite and root directory `frontend`, set build command `npm run build`, output `dist`, and Node 22 or newer. Set `VITE_API_URL` to the Render API origin, and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` to the existing public Supabase configuration. Deploy. Set API `FRONTEND_ORIGIN` to the exact Vercel origin without a trailing slash. In Supabase add the Vercel origin and the slash-ended recovery redirect. Keep the local redirect allowlisted if you still use it.
5. Verify the worker's `/ready` and run `scripts/check_embeddings.py` with `EMBEDDING_URL` and the shared key available privately in your shell. Verify API `/health` and `/ready`. Test upload, Tamil output, chat against an existing document and a newly uploaded document, screenshot and Tamil audio. To ensure hosted memory stability, test consecutive synthetic uploads with Render Metrics open and compare to the local baseline in [TEST_REPORT.md](TEST_REPORT.md).

Both Render services share 750 Free instance hours per workspace per month and sleep after 15 minutes idle. Two continuously active services would exceed the shared allowance. Free compute supplies 0.1 CPU and 512 MB per service. The 48-chunk cap bounds demo request size. CPU throttling and cold starts can increase latency and upstream timeouts. This is a locally benchmarked Free-compatible deployment candidate. No Render deployment was performed during this phase. [Render free services](https://render.com/docs/free) · [Render compute limits](https://render.com/docs/compute-plans)

## Existing vector safety

The hosted worker uses the same pinned MiniLM checkpoint, tokenizer, attention-mask pooling and normalization as Phase 3, with INT8 approximation. It returns 384 values. The local old/new comparison measured cosine alignment of 0.9906–0.9972 across eight fixtures and kept the expected top result on four English/Tamil probes against old vectors. That sample does not guarantee retrieval quality for all documents.

No schema change or bulk re-index is applied. Before advertising the hosted URL, check questions against representative old documents. If retrieval materially regresses, leave local Compose and database intact. Restore the prior worker endpoint for the affected environment or pause public operation. For future alternate models, build a parallel vector index from saved pages, validate old/new retrieval, then switch reads atomically. Keep the prior index until validation passes. Avoid replacing existing vectors in place during a trial.
