# AccessAble AI Phase 2 test report

Run on 12 December 2026 with Python 3.12, Node 24 and headless Chromium.

| Suite | Latest result | Real dependencies and test scope |
| --- | --- | --- |
| Backend Pytest | 31 passed, 0 failed, 0 skipped | Real PyMuPDF/python-docx extraction and Tesseract OCR in English and Tamil. Auth/LLM and much API database coverage use doubles. Includes malformed files, payload limits, quota rejection, private routes, summarization and grounded citation validation. |
| Vitest | 3 passed, 0 failed | Speech helper behavior and real embedded PostgreSQL plus pgvector. Both migrations ran with only hosted pg_cron statements excluded, using a synthetic Supabase Auth context. Tests cover owner access, direct-insert denial, bounded ingest, tenant isolation, cosine lookup and cascade deletion. |
| Playwright | 3 passed, 0 failed | Real browser. Supabase Auth and API traffic intercepted. Covers registration and recovery request, login, persisted session after reload, logout, upload, simplified response, Tamil output, linked chat source, screenshot UI, deletion, settings and voice fallback. |
| Reflow and axe | PASS in covered states | Auth and reader checked at 1440, 1152, 960, 768, 720, 375 and 320 CSS pixels. For a 1440px starting viewport, 1440/1152/960/720 approximate the reflow at 100%/125%/150%/200%. No horizontal overflow in those checks. Axe found zero violations in the tested overview and reader states. Native browser zoom, visual glyph correctness on other platforms and assistive technology require manual checks. |
| Embedding worker | PASS | Actual local HTTP inference from model weights using synthetic texts. Authorization rejection and normalized 384-dimensional vectors verified. The English/Tamil deadline match scored 0.734 against 0.015 for a distractor. A related English question scored 0.604 against -0.017. This measures a small fixture, not corpus-level accuracy. |
| Installation and builds | PASS | Installed the API dependencies in a fresh virtual environment, `pip check` passed, and `npm ci` plus TypeScript/Vite production build passed. Worker dependencies resolved and the worker was tested separately. Docker image build was not run. |
| Dependency advisories | PASS, scanner scope | npm audit and final Python advisory scans reported no known vulnerabilities for covered packages. The CPU-specific PyTorch wheel was skipped because the scanner could not match that build on PyPI. OS dependencies and provider SDK/server behavior were outside this scan. |

The backend test harness reports a Starlette deprecation warning for its existing httpx TestClient integration. During worker testing, the updated Hugging Face client failed to initialize behind the execution environment's SOCKS proxy without SOCKS extras. The worker passed with its cached model in offline mode and inherited proxy variables removed.

## Blocked or not tested

- Live Supabase/PostgREST migration and cron execution, email recovery completion, expired-token refresh, and real cross-account isolation.
- Real AI simplification, summarization, English/Tamil translation, answer quality, screenshot inference and form analysis. Provider mocks verify the request and response handling only.
- Live hosting, load/cold-start measurements, WCAG manual checks, physical microphones, and installed voice support. The app uses an English interface and supports Tamil document and output text. Document preview is extracted text.

## Phase 3 rerun

| Suite | Result |
| --- | --- |
| Backend Pytest | 41 passed, 0 failed, 0 skipped. Includes actual English/Tamil OCR and actual OCR-only fallback for a simulated vision quota error. Provider response mapping tests use HTTP mocks. |
| Vitest | 4 passed, 0 failed. Includes optional private Storage policies applied twice against an embedded PostgreSQL test schema, and previous vector and owner-isolation tests. The Storage test schema simulates the Supabase Storage tables and folder helper. |
| Playwright | 3 passed, 0 failed. Prior browser Auth, keyboard, reflow and axe tests rerun. Browser Auth and API responses are intercepted. |
| Frontend production build | Passed. |
| Worker HTTP | Passed with real cached model, normalized 384-dimensional vectors and rejection of an unauthenticated request. Match 0.734 vs distractor 0.015 for English/Tamil. Related English question 0.604 vs -0.017. |

Local Linux OCR measurements with one thread and synthetic 1300×270 images were 0.21 s English and 0.19 s Tamil. Peak process RSS was approximately 80 MiB for Python and 80 MiB for the OCR child, measured separately. The live local worker reported 1,152,428 kB RSS (~1.10 GiB) after the sample batch. These do not measure hosted latency or highest allowed upload memory. Local API tests still emit the existing Starlette TestClient deprecation warning.

A headless Chromium probe on a secure localhost origin found microphone permission in prompt state, no enumerated audio inputs, a recognition constructor, and zero English and Tamil synthesis voices. Actual speech recognition, synthesis, native zoom and screen-reader behavior were not exercised.

The real AI and full project smoke scripts stopped at missing-configuration checks. No matching Supabase project was discovered through the connector. Hosted DB, Auth, Storage, cron, LLM and vision remain blocked. No public service was deployed.

## Final refinement verification

| Suite | Final result |
| --- | --- |
| API Pytest | 46 passed, 0 skipped, 0 failed after fresh dependency install. Includes real Tamil WAV via eSpeak NG, OCR, screenshot JPEG/PNG adaptation, warm-up retry, mixed-script translation retry and earlier auth/provider/error tests. A pre-existing Starlette TestClient deprecation warning remains. |
| Vitest | 4 passed, 0 failed. Embedded pgvector, private storage and speech helpers. |
| Playwright | 4 passed, 0 failed. Covers landing, registration and recovery request, session persistence, responsive reader, safe Markdown in results and history, direct Tamil output, citation links, document rename/delete, explicit Tamil audio controls and screenshot UI. Auth/AI/audio browser transport uses fixtures. |
| Production build | TypeScript and Vite passed. GFM is lazy-loaded on result views. |
| ONNX runtime HTTP | Real INT8 model verified. Auth rejection and startup readiness exercised. Returned 384 values, with English/Tamil cosine 0.709 vs 0.028 distractor and English question 0.595 vs -0.013 distractor. |
| ONNX memory | The lightweight process peaked at 431,000 kB (~421 MiB) and 411,936 kB (~402 MiB) resident after a 48-long-chunk authenticated batch on local Linux x86-64. Batch wall time ~2.98 s at local CPU speed. Render's slower CPU, its actual worker image and other workloads must be measured after deployment. |
| Embedding compatibility | Ran the real original PyTorch and INT8 checkpoint over eight English/Tamil strings. Paired cosine 0.9906–0.9972. Four relevant mixed old/new retrieval probes kept the same first peer and remained above the 0.35 cutoff. This evidence is a small fixture rather than a representative production corpus. |
| Supabase and Gemini | Phase 3 behavior was verified by the user before this upgrade. No live account tests or deployments were performed in this phase. |

The first unsplit INT8 experiment was close to or above the 512 MiB target under load. The final image externalizes the large embedding lookup to a memory-mapped file and this split graph is the one measured above. The worker's exact original model/tokenizer hashes are checked during its image build. Local Compose still uses PyTorch. The Windows device's playback, real translation quality, native browser zoom and screen readers remain manual checks.
