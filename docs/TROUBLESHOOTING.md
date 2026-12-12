# Troubleshooting

| Symptom | Check |
| --- | --- |
| Sign-in page says Auth is unconfigured | Add frontend variables, restart Vite or rebuild your Pages site. Publishable keys belong in this configuration. |
| Confirmation or recovery link is rejected | Match the configured site origin and Supabase redirect allowlist. Check email delivery settings. |
| API reports account or database failure | Confirm project status, matching project URL/key, migration application and Supabase gateway reachability. |
| Upload fails during OCR | Check `tesseract --list-langs` for eng and tam. Try fewer scanned pages, a clear image, or a smaller PDF. |
| Upload fails while indexing | Confirm the embedding endpoint, key and model download. The response must return one finite 384-dimensional vector per text. |
| AI tools fail | Verify the server URL, key and model ID. Confirm image support for the vision model and enough provider quota. |
| No relevant answer | Inspect extracted text and check if the answer appears verbatim or semantically. Calibrate SIMILARITY_FLOOR on representative English and Tamil examples. |
| Voice unavailable | Enable a matching OS voice, grant microphone permission when prompted, or use the typed question and readable text. |
| Render is slow after idle | Allow the service to wake, check /health and retry. |
