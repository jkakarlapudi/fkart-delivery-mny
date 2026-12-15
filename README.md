# Payment & Earnings Tracker — ₹ (Next.js on Vercel, CSV in Vercel Blob)

Send money in INR, get it back with extra, track net profit per line, dashboard + growth graph.
Example: Send **₹1,00,000** → Receive **₹1,10,000** = Net **+₹10,000**

## How CSV works now (Vercel Blob)

- Browser → `GET /api/payments` → Next.js API reads `data/payments.csv` from **Vercel Blob**
- Add / edit / delete → `PUT /api/payments` → API rebuilds the CSV and overwrites that Blob file
- No GitHub token, nothing to paste in the browser or in chat.
- Entries also keep a browser (localStorage) copy: if the server save ever fails,
  the entry is kept locally, merged back on reload, and the save is retried —
  it does not disappear.
- **Save to CSV** / **Import CSV** still download/upload the file manually.

## Vercel setup (one time)

1. Vercel → your project → **Storage** → **Create Database** → **Blob**
2. Choose **Private**, name it anything, **Create**, then **Connect** it to this project.
   Vercel automatically adds `BLOB_READ_WRITE_TOKEN` to Environment Variables.
3. **Redeploy** the latest commit.
4. Open the site — status should say "Loaded from server ✓ (Vercel Blob)",
   and after adding an entry, "Saved to server ✓".

Framework preset must be **Next.js** and Output Directory must not be `public`
(`vercel.json` already declares `"framework": "nextjs"`).

## Files

- `app/page.js` — UI (dashboard, graph, + button, CSV download/import)
- `app/api/payments/route.js` — backend: GET/PUT CSV in Vercel Blob
- `lib/csv.js` — CSV build/parse shared by frontend and backend
- `data/payments.csv` — the original CSV header/format (live data now lives in Blob)
