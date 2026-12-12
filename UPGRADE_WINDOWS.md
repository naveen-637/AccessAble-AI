# Upgrade your working Windows installation

Keep the Phase 3 folder intact. Extract the final ZIP into a separate folder. Use PowerShell and adjust the two paths so they point to the respective `AccessAble_AI` directories.

```powershell
$Old = "$env:USERPROFILE\Downloads\AccessAble_AI_Phase_3_Complete_Project\AccessAble_AI"
$New = "$env:USERPROFILE\Downloads\AccessAble_AI_Final_Project\AccessAble_AI"
if (!(Test-Path "$Old\backend\.env") -or !(Test-Path "$Old\frontend\.env") -or !(Test-Path "$New\compose.yaml")) { throw "Check the paths first." }
foreach ($part in @("backend", "frontend")) {
    if (!(Test-Path "$New\$part\.env")) {
        Copy-Item -LiteralPath "$Old\$part\.env" -Destination "$New\$part\.env"
    }
}
docker compose ls
Set-Location $New
docker compose --env-file backend/.env up --build -d
docker compose --env-file backend/.env ps
Invoke-RestMethod http://localhost:8000/health
docker compose --env-file backend/.env exec embeddings python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8001/ready').read().decode())"
```

If the old stack had a custom project name, reuse it with `docker compose -p YOUR_EXISTING_PROJECT --env-file backend/.env up --build -d` and use the same `-p` for subsequent commands. This keeps the existing Compose model-cache volume. If you prefer an isolated Compose project, stop the old project first to free port 8000. Do not run `docker compose down -v`. If `/ready` returns 503 during the first start, wait for the worker to load the model and retry. A fresh cache can require a model download.

Stop the old Vite server using Ctrl+C. In a separate PowerShell terminal run:

```powershell
$New = "$env:USERPROFILE\Downloads\AccessAble_AI_Final_Project\AccessAble_AI"
Set-Location "$New\frontend"
npm ci
npm run dev
```

Open `http://localhost:5173`. Use your existing account and open an existing document. Verify English/Tamil language selection, a translation, a prior conversation's citations and screenshot explanation. For Tamil audio, generate a short excerpt and use the player. The local Compose API synthesizes it with eSpeak NG with no cloud speech API.

No new Supabase migration is required for this upgrade. Local Compose still uses your existing PyTorch embedding model. Previous documents, vectors, accounts and history remain in the same Supabase project. To roll back, stop the new Vite server, return to the Phase 3 folder, and run the same `docker compose ... up --build -d` command with the existing project name, then restart Vite from that folder.
