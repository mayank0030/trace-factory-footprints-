# Trace — Setup & Deployment Guide

## Prerequisites
- Node.js 18+
- VS Code (or any editor)
- Supabase account (free at supabase.com)

## Quick Start (Local)

```bash
# 1. Install dependencies
npm install

# 2. Create .env file with your Supabase keys
#    (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY)

# 3. Start dev server
npm run dev
```

Open http://localhost:5173

## Supabase Setup (one-time, 5 min)

1. Go to [supabase.com](https://supabase.com) → New project
2. In **SQL Editor**, run the 5 CREATE TABLE queries from `SETUP.md` (see below)
3. In **Settings → API**, copy your Project URL and anon key
4. Paste them into `.env` file at project root:
   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
   ```
5. Open the app → go to `/judges` → click **"Seed Demo Data"** button

## Deploy to Vercel (2 clicks)

1. Push code to GitHub
2. Go to [vercel.com](https://vercel.com) → Import repo
3. Set:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Output directory: `dist`
   - Install command: `npm install`
4. Add Environment Variables:
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon key
5. Deploy

## Database Tables (run in Supabase SQL Editor)

```sql
CREATE TABLE factories (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  product_category TEXT
);

CREATE TABLE batches (
  id BIGSERIAL PRIMARY KEY,
  factory_id BIGINT DEFAULT 1 REFERENCES factories(id),
  batch_id TEXT NOT NULL,
  product_type TEXT NOT NULL,
  units INTEGER NOT NULL,
  start_date DATE NOT NULL,
  primary_raw_material TEXT,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE water_entries (
  id BIGSERIAL PRIMARY KEY,
  batch_id BIGINT REFERENCES batches(id),
  litres REAL NOT NULL,
  source TEXT NOT NULL,
  tanker_cost_per_litre REAL,
  date DATE NOT NULL,
  notes TEXT
);

CREATE TABLE electricity_entries (
  id BIGSERIAL PRIMARY KEY,
  batch_id BIGINT REFERENCES batches(id),
  kwh REAL NOT NULL,
  solar_kwh REAL DEFAULT 0,
  date DATE NOT NULL,
  notes TEXT
);

CREATE TABLE fuel_entries (
  id BIGSERIAL PRIMARY KEY,
  batch_id BIGINT REFERENCES batches(id),
  amount REAL NOT NULL,
  fuel_type TEXT NOT NULL,
  date DATE NOT NULL,
  notes TEXT
);

CREATE TABLE waste_entries (
  id BIGSERIAL PRIMARY KEY,
  batch_id BIGINT REFERENCES batches(id),
  kg REAL NOT NULL,
  waste_type TEXT NOT NULL,
  disposal_method TEXT NOT NULL,
  date DATE NOT NULL,
  notes TEXT
);
```

## Project Structure
```
trace/
├── .env                 # Supabase keys (you fill in)
├── index.html
├── vite.config.js
├── tailwind.config.js
├── src/
│   ├── main.jsx         # React entry
│   ├── App.jsx          # Routes
│   ├── index.css        # Tailwind + custom styles
│   ├── pages/           # Landing, Dashboard, BatchNew, BatchDetail, ReportCard, Judges
│   ├── components/      # Layout, Header, BottomNav, BottomSheet, ScoreGauge, StatCard
│   ├── i18n/            # English + Hindi translations
│   └── lib/
│       ├── supabase.js  # Supabase client init
│       ├── api.js       # All Supabase queries
│       ├── report.js    # Score calculation formula
│       └── pdf.js       # Client-side PDF export (jsPDF + html2canvas)
├── VALIDATION.md
├── DEMO_SCRIPT.md
├── TESTING_SCRIPT.md
└── SETUP.md
```

## Batch Scoring Workflow
1. Create batch → 2. Log resources (tabs) → 3. Mark complete → 4. Report Card with score → 5. Export PDF

## Pages
- `/` — Landing page with "Try Demo Factory" button
- `/dashboard` — Stats, trend chart, top/bottom batches
- `/batches` — All batches list
- `/batches/new` — Create batch form
- `/batches/:id` — Batch detail + resource log (tabbed)
- `/report/:id` — Report card with score + PDF export
- `/judges` — Feature checklist, score verification, seed button

## PWA to Play Store
1. Build: `npm run build`
2. Use [PWABuilder](https://pwabuilder.com) to package `dist/` as Android app
3. Upload AAB to Google Play Console (₹1,500 one-time fee)
