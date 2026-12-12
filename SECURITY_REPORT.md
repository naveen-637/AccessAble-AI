# Security report

## Fixed in Phase 2

- Upgraded API dependencies after package advisory checks identified vulnerable versions of multipart parsing, Pillow, Starlette and pydantic-settings.
- Database migration removes direct authenticated inserts into document tables. A narrowly scoped ingest RPC derives its owner from the real JWT context, applies quotas and inserts transactionally. The database continues enforcing owner RLS for reads, updates, retrieval and deletion.
- API limits cap ordinary authenticated requests at 45 per minute and model requests at eight per minute per account, with three concurrent model requests per process. Extraction is serialized to avoid concurrent calls to native PDF parsing. Worker auth is checked before request parsing; encoding is serialized and request sizes are bounded.
- Validation responses omit submitted input. Payload type, upload extension, decompression, file size, page count and image pixel boundaries remain in place. Browser deployment headers include CSP and frame protection. Source was checked for common API key and private-key patterns.

## Residual risk and scope

- A signed-in user can call Supabase RPCs directly within RLS and quota constraints. Use edge/global rate limits and spending controls before exposing a public service. Activity inserts remain owner-scoped with a per-result cap. Profiles and long-term aggregate storage abuse need project-level monitoring.
- Prompt separation and citation validation reduce document injection risk. They cannot prove source entailment, factual correctness, or faithful translation. Native file parsing warrants process isolation and resource monitoring at higher traffic.
- Logs avoid submitted content. External LLM, browser speech and backup retention remain provider-dependent. Free AI tiers can have distinct data-use terms.
- Hosted Supabase, browser assistive technology, live model reliability, and OS/container dependencies were outside the local security verification. Review the PyTorch CPU advisory coverage note in the test report.
