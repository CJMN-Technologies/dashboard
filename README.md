# Command Center - Decision Support Dashboard (Desktop & Web)

A comprehensive Next.js web application designed to monitor and manage ground operations. It acts as the central command center, offering real-time decision intelligence and prescriptive actions. It includes Electron configurations for deployment as a standalone desktop application.

## Features

- **Decision Intelligence & Predictive Analytics:** AI-powered passenger volume forecasting across multiple time horizons (24 Hours, 1 Week, Quarters 1–4, 1 Year) with dynamic headroom and capacity breach monitoring.
- **Predictive Scenario Simulator:** Interactive what-if simulation engine allowing operators to model urban triggers (Transport Strikes, LGU Class Suspensions, Campus Events, Weather Advisories), adjust headways/rider headcounts, and analyze peak occupancy impact.
- **Executive PDF Report Export:** Instant A4 printable executive simulation report generation formatted with Inter typography, complete with station headroom analysis, APTA crowd control directives, and ML validation metrics (`Accuracy`, `MAPE`, `RMSE`).
- **UAT Prescriptive Model Evaluation:** Real-time database audit tracking via `prescriptive_compliance_audit` (Symbolic Heuristic Compliance Rate - SCR against APTA standards) and `prescriptive_latency_summary` (Pipeline Latency SLA < 3.0s).
- **Real-Time Sync:** Uses Supabase Realtime to instantly update when ground staff acknowledge or complete tasks via the mobile app.
- **Prescriptive Protocols & Recommended Actions:** Automatically maps station surge levels and active environmental/operational triggers to official APTA standards (`APTA-01` through `APTA-06`). Displays comprehensive APTA standard document scope descriptions and contextual trigger reasons sourced directly from the database's `"APTA"` schema (`apta_protocols` and `apta_protocols_tactics`).
- **Data Visualization & Analytics:** Interactive multi-horizon charts integrated directly with Supabase `"Analytics"` views (`predictive_passenger_volume_forecast_1y`, `24h`, `1w`) featuring dynamic scale fitting and capacity benchmarking (Hourly, Daily, Monthly limits).
- **Synchronized Node Map & Action Panel:** Both `StationMap.tsx` and `ActionPanel.tsx` derive station status (`Critical`, `Warning`, `Normal`) exclusively from `predictive_topological_route_map` (`capacity_percentage` + `status_classification`), ensuring 100% status badge parity across panels.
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