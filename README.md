# Command Center - Decision Support Dashboard (Desktop & Web)

A comprehensive Next.js web application designed to monitor and manage ground operations. It acts as the central command center, offering real-time decision intelligence and prescriptive actions. It includes Electron configurations for deployment as a standalone desktop application.

## Features

- **Decision Intelligence & Predictive Analytics:** AI-powered passenger volume forecasting across multiple time horizons (24 Hours, 1 Week, Quarters 1–4, 1 Year) with dynamic headroom and capacity breach monitoring.
- **Real-Time Sync:** Uses Supabase Realtime to instantly update when ground staff acknowledge or complete tasks via the mobile app.
- **Protocol Management:** Command center operators can review completed protocols and archive them, which automatically removes them from the active database and syncs with all ground staff apps.
- **Prescriptive Protocols & Recommended Actions:** Automatically maps station surge levels and active environmental/operational triggers to official APTA standards (`APTA-01` through `APTA-06`). Displays comprehensive APTA standard document scope descriptions and contextual trigger reasons (e.g. `[Weather Trigger]`, `[Academic Trigger]`) instead of generic labels, sourced directly from the database's `"APTA"` schema (`apta_protocols` and `apta_protocols_tactics`).
- **Data Visualization & Analytics:** Interactive multi-horizon charts integrated directly with Supabase `"Analytics"` views (`predictive_passenger_volume_forecast_1y`, `24h`, `1w`) featuring dynamic scale fitting and capacity benchmarking (Hourly, Daily, Monthly limits).

## Tech Stack
- **Framework:** Next.js (v16.2)
- **Desktop Wrapper:** Electron
- **Styling:** TailwindCSS (v4.1) & Emotion
- **UI Components:** Radix UI primitives, Material-UI (MUI), Recharts
- **Backend/Database:** Supabase (`"Analytics"` Schema Views)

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