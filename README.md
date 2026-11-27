# Payment & Earnings Tracker — ₹

Send money in INR, get it back with extra after a few days, and track your profit.

Example: Send **₹1,00,000** → Receive **₹1,10,000** = Net **+₹10,000**

## How it works

- Tap the green **+** button to add a new payment: who you sent it to, date sent, amount sent.
- Later, on the same line, add date received and amount received.
- **Net is calculated automatically for every line:** Received − Sent.
- Dashboard shows: Total Net Profit, Total Sent, Total Received, Still Pending, Cumulative Received.
- Graph shows cumulative profit growing after each repayment.

## Use it

Live site (GitHub Pages): https://jkakarlapudi.github.io/fkart-delivery-mny/

Open `index.html` — no install, no server. Your entries are saved in your browser (localStorage) on your device.

## Save to CSV

Tap **Save to CSV** in the app to download all your entries as `payment-earnings-YYYY-MM-DD.csv` — Person, Date Sent, Amount Sent, Date Received, Amount Received, Net, Status, Note, plus a TOTAL row. Open it in Excel / Google Sheets. Tap **Import CSV** to load a CSV file back into the app.

**Auto-save to GitHub (optional):** in the app, under GitHub save, paste a fine-grained GitHub token (only this repo, Contents: Read and write). The token stays only in that browser. Then every add / edit / delete also writes `data/payments.csv` in this repo. **Never paste your token in chat or share it — paste it only in the app on your own phone.**

## Files

- `index.html` — the full app (single file)
- `data/payments.csv` — CSV format / header for the saved values
