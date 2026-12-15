# Payment & Earnings Tracker — ₹ (Next.js on Vercel)

Send money in INR, get it back with extra, track net profit per line, dashboard + growth graph.
Example: Send **₹1,00,000** → Receive **₹1,10,000** = Net **+₹10,000**

## How CSV works now (Vercel + Next.js)

Vercel's filesystem is ephemeral/read-only, so the app cannot write `data/payments.csv`
on disk there. Instead:

- Browser → `GET /api/payments` (Next.js API route) → reads `data/payments.csv` from this GitHub repo
- Browser → `PUT /api/payments` with the entries → API route rebuilds the CSV and commits it
  back to `data/payments.csv` in this repo via the GitHub Contents API
- The GitHub token lives **only** in a Vercel environment variable, never in the browser.
  No token field in the app anymore. Never paste the token in chat.

Entries also keep a browser (localStorage) copy as a fallback, and **Save to CSV** /
**Import CSV** still download/upload the file manually.

## Vercel setup (one time)

1. Import this repo in Vercel. Framework preset: **Next.js** (auto-detected from `package.json`).
2. Create a fine-grained GitHub token: only repo `fkart-delivery-mny`,
   Repository permissions → **Contents: Read and write**. Nothing else.
3. In Vercel → Project → Settings → Environment Variables, add:
   - `GITHUB_TOKEN` = that token (Production + Preview)
   - Optional: `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`, `CSV_PATH`
     (defaults: `jkakarlapudi`, `fkart-delivery-mny`, `main`, `data/payments.csv`)
4. Redeploy. Open the site — the status line should say
   "Loaded from server ✓" and, after adding an entry, "Saved to server ✓".

If you see a 403 in the status line, it now shows GitHub's exact message.
Almost always: token Contents permission is Read-only, the repo isn't selected
for that token, or the token expired.

## Files

- `app/page.js` — UI (dashboard, graph, + button, CSV download/import)
- `app/api/payments/route.js` — backend: GET/PUT CSV via GitHub API
- `lib/csv.js` — CSV build/parse shared by frontend and backend
- `data/payments.csv` — the saved values, committed in this repo
