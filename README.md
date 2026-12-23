<img src="logo.png" width="72" alt="Rowmira logo">

# Rowmira — Frontend

Upload or paste a spreadsheet and get instant analytics in the browser.
**Why the new name?** This app was called DataPulse. Many other data companies already use that name,
so it now has its own: *row* + *mira* (Spanish for "look"), or "look at the row". That is what the app
does: every finding points at the rows that prove it. The logo is spreadsheet rows that spell an R,
with one row lifting out as a bubble. The repo and web address keep the old name for now.

**Live:** https://datapulse-frontend.vercel.app

![Rowmira](screenshot.png)

This is the React app. The [backend](https://github.com/ankanhq/datapulse) is a
separate FastAPI + DuckDB service.

## What's new
- **Evidence Mode** — turn any spreadsheet into a plain-English story with the proof attached.
- **Compare Mode** — compare two slices of your data and see exactly what changed and why.

## What it does

Open a CSV or Excel file, paste rows, or link a published Google Sheet. Four views
then work on the same data:

- **Overview**: a chart, the findings that stand out, and a profile of every column.
- **Evidence**: each finding with the numbers and the exact rows behind it.
- **Compare**: two periods, two groups or two files side by side.
- **Data**: a sortable, filterable table with CSV export.

You can look around as a guest, or sign in to keep your list of files and saved
reports. Rows are held in the backend's memory while you work and then dropped (25 MB
per file). The account keeps file names, column names, row counts and saved reports.
The app opens dark; a light theme is one click away.

### Evidence Mode
Turns your spreadsheet into a set of plain-English insights — with the proof
attached. Every card is computed straight from your rows (real statistics, no
LLM): an executive summary, the most notable findings ranked, category
concentration, outliers, missing-data checks, correlations, and what changed most
over time. Each insight carries a confidence score and a trust score, and a
**Show evidence** button opens the exact rows and the calculation behind the
claim. Use **Explain for** (Student / Analyst / Founder / Manager / Researcher) to
reword the story, and **Save report** to keep a
read-only copy. A saved report opens only for the account that made it.

![Evidence Mode](evidence.png)

### Compare Mode
Compare two slices of your data — two date ranges, two filter sets, or a second
uploaded file — and get the delta, % change, top movers, and a plain-English
reason the metric moved.

## Tech stack

- **React + Vite** — app and build tooling
- **Tailwind CSS** — styling
- **Chart.js** (via react-chartjs-2) — charts
- **TanStack Query** — data fetching and caching

## Setup

```bash
npm install
npm run dev      # http://localhost:5173
```

The app reads the backend URL from `VITE_API_BASE`, defaulting to
`http://localhost:8000`. Point it elsewhere with an env var:

```bash
VITE_API_BASE=http://localhost:9000 npm run dev
```

For production builds (e.g. on Vercel), set `VITE_API_BASE` to the deployed
backend URL — it's baked into the bundle at build time. See `.env.example`.

```bash
npm run build    # outputs to dist/
npm run preview  # serve the production build locally
```

### Accounts (Supabase)

The whole app is gated behind sign-in. Set these build-time env vars (Supabase
project → Settings → API); the anon key is public and safe in the browser, so no
secrets are committed:

```bash
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Signed-out visitors see only a login screen that uses **email OTP** (enter email
→ receive a 6-digit code → verify). Once signed in, the existing app renders and
the header shows the account email with a **Sign out** button. Every backend
request carries the Supabase access token as `Authorization: Bearer <token>`, so
each user only ever sees their own datasets and reports.

## Project structure

| File | Purpose |
|------|---------|
| `src/api.js` | Backend client: load, query, chart, compare, insights, export |
| `src/App.jsx` | Open-a-file page, or the four views for the open dataset |
| `src/theme.js`, `src/index.css` | Light/dark theme tokens and chart colours |
| `src/components/BubbleStory.jsx` | The sign-in page: sample rows as bubbles that sort into findings |
| `src/components/Overview.jsx` | Standout findings, chart, column profiles |
| `src/components/EvidenceMode.jsx` | Finding cards and the evidence drawer |
| `src/components/CompareMode.jsx` | Period, group and file comparison |
| `src/components/DataTable.jsx` | Table, filters, CSV export |
| `public/theme.js` | Sets the theme before first paint |

## Deployment

The backend repo's [DEPLOY.md](https://github.com/ankanhq/datapulse/blob/main/DEPLOY.md)
covers deploying this frontend to Vercel alongside the backend on Render.


## License

[MIT](LICENSE)
