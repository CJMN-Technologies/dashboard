# Command Center - Decision Support Dashboard (Desktop & Web)

A comprehensive Next.js web application designed to monitor and manage ground operations. It acts as the central command center, offering real-time decision intelligence and prescriptive actions. It includes Electron configurations for deployment as a standalone desktop application.

## Features

- **Decision Intelligence:** Monitors station capacity and generates prescriptive action checklists (protocols) for ground staff based on surge conditions.
- **Real-Time Sync:** Uses Supabase Realtime to instantly update when ground staff acknowledge or complete tasks via the mobile app.
- **Protocol Management:** Command center operators can review completed protocols and archive them, which automatically removes them from the active database and syncs with all ground staff apps.
- **Data Visualization:** Real-time metrics and charts for system-wide capacity analysis.

## Tech Stack
- **Framework:** Next.js (v16.2)
- **Desktop Wrapper:** Electron
- **Styling:** TailwindCSS (v4.1) & Emotion
- **UI Components:** Radix UI primitives, Material-UI (MUI)
- **Backend/Realtime:** Supabase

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