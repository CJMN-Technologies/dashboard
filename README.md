# Command Center - Decision Support Dashboard (Desktop & Web)

A comprehensive Next.js web application designed to monitor and manage ground operations. It acts as the central command center, offering real-time decision intelligence and prescriptive actions. It includes Electron configurations for deployment as a standalone desktop application.

## Features

- **Decision Intelligence & Predictive Analytics:** AI-powered passenger volume forecasting across multiple time horizons (24 Hours, 1 Week, Quarters 1–4, 1 Year) with dynamic headroom and capacity breach monitoring.
- **Predictive Scenario Simulator:** Interactive what-if simulation engine allowing operators to model urban triggers (Transport Strikes, LGU Class Suspensions, Campus Events, Weather Advisories), adjust headways/rider headcounts, and analyze peak occupancy impact.
- **Executive PDF Report Export:** Instant A4 printable executive simulation report generation formatted with Inter typography, complete with station headroom analysis, APTA crowd control directives, and ML validation metrics (`Accuracy`, `MAPE`, `RMSE`).
- **UAT Prescriptive Model Evaluation:** Real-time database audit tracking via `prescriptive_compliance_audit` (Symbolic Heuristic Compliance Rate - SCR against APTA standards) and `prescriptive_latency_summary` (Pipeline Latency SLA < 3.0s).
- **Real-Time Sync:** Uses Supabase Realtime to instantly update when ground staff acknowledge or complete tasks via the mobile app.
- **Prescriptive Protocols & Recommended Actions:** Automatically maps station surge levels and active environmental/operational triggers to official APTA standards (`APTA-01` through `APTA-06`). Displays comprehensive APTA standard document scope descriptions and contextual trigger reasons sourced directly from the database's `"APTA"` schema (`apta_protocols` and `apta_protocols_tactics`).
- **Data Visualization & Analytics:** Interactive multi-horizon charts integrated directly with Supabase `"Analytics"` views (`predictive_passenger_volume_forecast_1y`, `24h`, `1w`) featuring dynamic scale fitting, **Per-Station Filtering** (`All Stations` aggregate + 13 individual LRT-2 stations with 0.0% line-sum discrepancy), **Dynamic Platform Capacity Benchmarking** (adapting from line-wide 24,000 pax/hr to station-specific platform limits), and **Hierarchical Granularity Selectors** (Peak/Off-Peak dayparts in 24h, Day Drilldowns in 1W, Month slices in Quarters, and H1/H2/Quarter zooms in 1Y).
- **Live Event Feed & Incident Lifecycle:** Real-time event monitoring with automatic resolution filtering and **3-tier literature-backed severity calibration** (Critical 🔴 for $F_s \ge 0.80$, Warning 🟡 for $0.45 \le F_s < 0.80$, and Informational 🔵 for $F_s < 0.45$). Incidents marked as `resolved` or cancelled disappear immediately from the dashboard feed, while active non-resolved incidents run out their active `duration_hours` before expiring.
- **Dynamic Notable Events Sync & Source Consolidation:** Live events dynamically sync into the **Notable Events** section for 24-hour and 1-week forecast timelines (strictly restricted to **Warning and Critical threshold events** with $F_s \ge 0.45$, excluding routine/informational baseline notices, routine weather feeds, and omitting time prefixes for 24-hour events). For Quarters 1–4 and 1-Year horizons, Notable Events are strictly filtered to **Nationwide Events & Holidays** (Official Regular & Special Non-Working Holidays, major national/religious feasts like Black Nazarene and Holy Week, and metro-wide transport strikes). Multiple source announcements for the same event are consolidated into a single pill with a merged hover tooltip.
- **Categorized Source Icon Badging:** Distinct Lucide icons and color-coded badges for **Mobile App** (indigo), **LGU** (blue), **Weather** (sky-blue), and **Academic** (purple) sources across feed headers and cards.
- **Layout & String Normalization:** Locked minimum layout bounds (`min-width: 960px`) and normalized station string matching (`replace(/[^a-z0-9]/g, '')`) to eliminate UI line wraps and misalignments across screen resolutions.

## Tech Stack
- **Framework:** Next.js (v16.2)
- **Desktop Wrapper:** Electron
- **Styling:** TailwindCSS & Emotion
- **UI Components:** Radix UI primitives, Material-UI (MUI), Recharts, Lucide Icons
- **Backend/Database:** Supabase (`"Analytics"`, `"external"`, and `"iam"` Schemas with Row-Level Security)

## Installation & Execution

1. Navigate to the dashboard directory:
   ```bash
   cd dashboard
   ```

2. Environment Variables:
   Create a `.env.local` file in the root of the directory with your Supabase credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
   ```

3. Install the dependencies:
   ```bash
   npm install
   ```

4. Run the development server (runs both Next.js and Electron concurrently):
   ```bash
   npm run dev
   ```
   *Note: If you only want to run the web version, use `npm run dev:next`.*