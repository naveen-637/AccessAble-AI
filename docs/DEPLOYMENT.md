# Deployment documentation

Use the [Phase 2 deployment guide](../DEPLOYMENT_GUIDE.md) for Vercel, Render, Supabase and GitHub.

Cloudflare Pages remains an alternative. Set the frontend root to `frontend`, build command to `npm run build`, output to `dist`, and configure the same three public variables. Security headers are in `frontend/public/_headers`. Set the corresponding API CORS and Supabase recovery origins.
