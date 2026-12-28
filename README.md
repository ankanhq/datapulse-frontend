<img src="logo.png" width="72" alt="Rowmira logo">

# Rowmira

**See what your spreadsheet is hiding.** Open a sheet and Rowmira shows what stands out, with the exact
rows that prove it. Free, and you can use it without an account.

**Open it:** https://rowmira.vercel.app

![Rowmira's front page: a sheet under water with one row lit up in yellow](docs/front.jpg)

This repo is the app people see (React). The [backend](https://github.com/ankanhq/rowmira-backend) is a separate
FastAPI and DuckDB service that reads the files and does the maths.

## What it does

Open an Excel or CSV file, paste rows, or link a Google Sheet. The first page shows the three things most
worth knowing.

![Overview: three findings from a café's sales sheet](docs/overview.jpg)

### Ask in plain words

Type a question such as "Which item sold the most in November?" You get the answer, a chart (bars or
round), how the question was read, and the rows it used. The same file and the same question always give
the same answer. If a word isn't in your file, Rowmira says so instead of guessing.

![Ask: which item sold the most in November](docs/ask.jpg)

### Evidence: every finding shows its rows

Busiest days, odd values, columns that move together, changes over time. **See the proof** opens the rows
and the numbers behind each one. Show it in plain words or with statistics.

![Evidence: eight odd values and the rows that prove them](docs/evidence.jpg)

### Compare

Put two periods, two groups or two files side by side and see where the difference comes from.

![Compare: two shops side by side](docs/compare.jpg)

### Fix it

Rowmira points out repeated rows, one name spelled two ways, blanks and numbers that look wrong. You
decide on each one and download a clean copy. Your original file never changes.

![Fix it: choosing what to clean up](docs/fix.jpg)

### Keep it and pass it on

- **Download PDF**: a report of the findings.
- **Share**: a read-only link you can turn off at any time. Rows are shown only if you choose to.
- **Monday email**: for a linked Google Sheet with dates, what changed last week.
- **Data**: the whole table, with sorting, filters and CSV export.

### On a phone, dark or light

![Rowmira on a phone, in dark and light](docs/phones.jpg)

![The same page in light](docs/light.jpg)

The pictures show the real app with a made-up café sheet.

## Your data

- Findings and answers are worked out with ordinary maths and rules. No AI service sees your file.
- An uploaded file's rows stay in the server's memory while you work, then they are dropped. The account
  keeps file names, column names, row counts, saved reports, and what you chose to share.
- Look around as a guest, or sign in with Google, GitHub or an email code to keep your list of files.
  There is no password.
- You can remove one file from your list, or delete the whole account in Settings.
- The limit is 25 MB per file.

## Run it yourself

```bash
npm install
cp .env.example .env    # then fill in the values below
npm run dev             # http://localhost:5173
```

You also need the [backend](https://github.com/ankanhq/rowmira-backend) running.

| Variable | What it is |
|----------|------------|
| `VITE_API_BASE` | Address of the backend, no slash at the end. Default `http://localhost:8000` |
| `VITE_SUPABASE_URL` | Your Supabase project's address |
| `VITE_SUPABASE_ANON_KEY` | Its public anon key, which is safe in a browser. Never put the service-role key here |

Sign-in runs on [Supabase](https://supabase.com). Turn on anonymous sign-ins there for guests, and Google,
GitHub or email for accounts. These values go into the app when it is built, so build again after a change.

```bash
npm test          # the tests
npm run build     # makes dist/
npm run preview   # serves dist/ on your computer
```

## Built with

React, Vite, Tailwind CSS, Chart.js, TanStack Query, jsPDF and Supabase Auth.

## Where things are

| File | What it does |
|------|--------------|
| `src/App.jsx` | Chooses between opening a file and the four pages |
| `src/api.js` | Every call to the backend |
| `src/components/Login.jsx`, `WaterFront.jsx` | The front page and sign-in |
| `src/components/UploadLanding.jsx` | Open a file, and the recent files list |
| `src/components/Overview.jsx`, `Ask.jsx` | First findings, and questions in plain words |
| `src/components/EvidenceMode.jsx` | Findings and the rows behind them |
| `src/components/CompareMode.jsx` | Periods, groups and files side by side |
| `src/components/FixIt.jsx` | Cleaning up a copy |
| `src/components/DataTable.jsx` | The table, filters and export |
| `src/lib/` | Small helpers for reports, charts and reading Excel in the browser |
| `test/`, `src/lib/*.test.js` | Tests |

Putting it online is covered in the backend's
[DEPLOY.md](https://github.com/ankanhq/rowmira-backend/blob/main/DEPLOY.md).

## The name

*Row* plus *mira*, Spanish for "look": look at the row. It used to be called DataPulse, so a
few settings still carry that name.

## License

[MIT](LICENSE)
