---
name: pages-github-deploy
description: >-
  Use this skill when verifying WaveTree locally, publishing the repository to
  GitHub, and deploying static assets to wavetree.pages.dev on Cloudflare Pages.
---

# Local, GitHub, & Cloudflare Pages (`wavetree.pages.dev`) Deployment Skill

## 1. Local Verification
1. Start a local HTTP server in `/Users/wange/coding/html/wavetree`:
   `python3 -m http.server 8765`
2. Open `http://localhost:8765` in the browser (iPhone viewport dimensions e.g. `390x844`) and verify:
   - Zero console errors.
   - Quiet lake in far background, realistic tree in midground, clean foreground ground.
   - Bottom chooser icon pops out all 5 trees (Cherry pink, Peach white, Japanese Maple red, Willow green, Ginkgo yellow) and switches cleanly.
   - `Arm` vs `Leg` toggle (`Arm` = 50% force of `Leg`) and 5 amplitudes (`10%`, `20%`, `40%`, `60%`, `80%`) work.
   - Finger/mouse wave swings vibrate branches, shed leaves fast initially then slow down, and settle larger, clearly detailed color-matched leaves across the front ground.

## 2. GitHub Upload
1. Initialize git if needed (`git init -b main`), verify `.gitignore`, stage all files (including `.agents/skills/`), and commit.
2. Check `gh auth status` and publish via `gh repo create wavetree --public --source=. --remote=origin --push` (or push to existing `wavetree` repo if already present).

## 3. Cloudflare Pages Deployment (`wavetree.pages.dev`)
Use the authenticated `cloudflare_cloudflare` MCP server (`search` + `execute`) to deploy directly without needing Node/Wrangler:
1. Ensure Pages project `wavetree` exists:
   `POST /accounts/{account_id}/pages/projects` with `{ name: "wavetree", production_branch: "main" }` (or `GET` if already created).
2. Obtain Pages upload JWT:
   `GET /accounts/{account_id}/pages/projects/wavetree/upload-token`
3. Hash static files (base64 contents + hex hash manifest), upload missing assets with `{ Authorization: "Bearer <upload_jwt>" }` to `/accounts/{account_id}/pages/assets/upload` and `/accounts/{account_id}/pages/assets/upsert-hashes`.
4. Trigger deployment via `POST /accounts/{account_id}/pages/projects/wavetree/deployments` (multipart `manifest` JSON mapping `"/index.html"` etc. to asset hashes).
5. Verify live HTTP 200 response and rendering on `https://wavetree.pages.dev`.
