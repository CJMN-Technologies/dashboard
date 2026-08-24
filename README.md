# Command Center — Decision Support Dashboard (Desktop & Web)

A mission-critical Next.js decision intelligence and prescriptive crowd management dashboard built for LRT-2 transit control operations. The application bridges predictive passenger volume forecasting ($B_m$), real-time environmental friction anomalies (weather, civic, academic), automated APTA crowd-control protocols (`APTA-01` to `APTA-06`), and ground staff coordination. Configured for dual deployment as a responsive web platform and a packaged Electron desktop application.

---

## 1. System Architecture & Topology

```text
Command Center Dashboard/
├── electron/
│   ├── main.js                          # Electron lifecycle, window bounds, secure IPC handlers
│   └── preload.js                       # Sandboxed context bridge for desktop operations
├── src/
│   ├── backend/
│   │   └── supabase.ts                  # Supabase client factory (Analytics, external, iam, gcs schemas)
│   └── frontend/
│       └── app/
│           ├── components/
│           │   ├── PredictiveTimeline.tsx       # Multi-horizon forecasting chart & notable events timeline
│           │   ├── UrbanTriggerFeed.tsx         # Live environmental/incident feed with 3-tier severity badges
│           │   ├── SimulatorSandbox.tsx         # Interactive what-if simulation workspace & historical logs
│           │   ├── SimulationReportModal.tsx    # Executive PDF generation & diurnal forecast visualization
│           │   ├── CurrentWeatherWidget.tsx     # Corridor-wide live weather metrics & PAGASA warning tracker
│           │   ├── StationTopologicalMap.tsx    # Line-wide 13-station capacity & headway status map
│           │   ├── PrescriptiveActionsCard.tsx  # APTA tactical checklist & ground dispatch directives
│           │   ├── MetricCards.tsx              # Top-level headroom, line occupancy, and alert KPI cards
│           │   ├── denseGenerator.ts            # High-resolution synthetic timeline interpolation
│           │   └── pdfReportGenerator.ts        # Dynamic A4 executive simulation report builder (html2pdf/canvas)
│           ├── globals.css                      # Core styling, typography, and dark-theme tokens
│           ├── layout.tsx                       # Root layout wrapper with navigation & status headers
│           └── page.tsx                         # Main operations cockpit orchestrator
├── .env.local.example                   # Environment variable template
├── next.config.mjs                      # Next.js build config & IPC asset optimization
├── package.json                         # Node dependencies & Electron build scripts
└── README.md                            # Application Technical Documentation
```

---

## 2. Core Functional Modules

### 2a. Multi-Horizon Predictive Volume Analytics (`PredictiveTimeline.tsx`)
* **0ms Instant In-Memory Pre-Caching Architecture**:
  * Decouples macro horizon datasets (24h, 1W, Q1–Q4, 1Y) and all 12 monthly daily breakdown slices into client-side in-memory refs on initial boot.
  * Time period switches (24h, 1W, Q1–Q4, 1Y), station selections, and custom operating hour slices compute synchronously in memory in `< 2ms` with **zero network query storms** and zero race conditions.
  * Realtime multi-schema synchronization (`Analytics`, `external`, `gcs`) runs via a single standing channel on mount with debounced silent background refresh, referencing active filter refs to prevent stale closure snap-backs.
* **Multi-Horizon Zoom Capabilities**:
  * **24 Hours (Hourly)**: Rolling 24-hour hourly curve with Daypart filters (Morning Rush, Midday Off-Peak, Evening Surge, Night Taper).
  * **1 Week (Daily)**: 7-day volume projection with day-by-day drilldown selectors.
  * **Quarters 1–4 (Monthly Rollup)**: Full seasonal quarterly views with monthly slicing.
  * **1 Year (Yearly Trend)**: 12-month macroeconomic transit demand with H1/H2 zooms.
* **Per-Station Filtering**: Line-wide aggregate view (`All Stations`) + 13 individual LRT-2 station drilldowns with zero line-sum discrepancy against platform limits.
* **Dynamic Platform Capacity Benchmarking**: Adaptive headroom thresholds scaling from line-wide 24,000 pax/hr to station-specific safety limits (`"Station Capacity".station_platform_capacity`).
* **Notable Events Timeline Sync**: Synchronizes verified public non-working holidays, major transport strikes, and high-impact regional disruptions into unified timeline event pills with hover metadata. Employs standing Supabase Realtime subscriptions (`external.events_consolidated` and `gcs.incidents`) with defensive frontend exclusion for routine student photoshoots, toga rentals, and administrative memos.

### 2b. Predictive Scenario Simulator (`SimulatorSandbox.tsx` & `SimulationReportModal.tsx`)
* **Interactive What-If Modeling Engine**: Enables transit controllers to simulate custom urban disruptions:
  * **Triggers Supported**: Transport Strikes, LGU Class Suspensions, Campus Surge Events, Severe Weather Advisories, and Headway Adjustments.
  * **Tunable Parameters**: Passenger surge/dampener multiplier, event duration (1h, 2h, 4h, 8h, 24h), incident start hour, and station target.
* **Station Diurnal Profile Engine (`getStationDiurnalBaseline`)**:
  * Eliminates artificial flatlines by applying authentic baseline transit curves:
    * **University Belt Archetype** (*Legarda, Pureza, Katipunan, V. Mapa*): Early morning student influx (07:00–08:30), midday class turnover, afternoon dismissal peak (16:30), and night taper.
    * **Intermodal Hub Archetype** (*Recto, Araneta Center-Cubao, Anonas*): Heavy dual commuter rushes (07:45 and 17:30–18:30) with steady retail volumes.
    * **Residential Terminus Archetype** (*Antipolo, Santolan, Marikina-Pasig*): High outbound morning boarding and evening return passenger flows.
* **Duration-Aware Gaussian Dispersion**:
  * Applies an active event envelope $E(h)$ that maintains sustained impacts across the exact duration window before applying smooth decay curves back to normal baselines.
* **Executive PDF Report Export (`pdfReportGenerator.ts`)**:
  * Exports formatted A4 printable executive simulation reports featuring Inter typography, station headroom analysis, APTA crowd-control directives, dynamic diurnal forecast chart rendering, and ML validation metrics (`Accuracy`, `MAPE`, `RMSE`).

### 2c. Live Urban Trigger Feed & Severity Engine (`UrbanTriggerFeed.tsx`)
* **Real-Time Data Ingestion**: Consolidates live entries from `external.weather_current`, `external.events_consolidated`, and ground incident dispatches from `gcs.incidents`.
* **3-Tier Severity Calibration**:
  * 🔴 **CRITICAL** ($F_s \ge 0.80$): Red rainfall warnings ($>30.0$ mm/hr), Typhoon Signal No. 2+, confirmed full-day class suspensions, transport strikes (`MANIBELA`/`PISTON`), and critical ground emergencies.
  * 🟡 **WARNING** ($0.45 \le F_s < 0.80$): Orange/Yellow rainfall warnings ($7.5–30.0$ mm/hr), Typhoon Signal No. 1, arena concerts (Smart Araneta Coliseum), university graduations, and active concourse bottlenecks.
  * 🔵 **LOW / INFO** ($F_s < 0.45$): Routine academic milestones, late registrations, university exams, and fair weather baselines.
* **Incident Lifecycle & Auto-Resolution**: Resolved or cancelled incidents immediately disappear from the dashboard feed; active incidents respect their assigned `duration_hours` before expiring.

### 2d. Prescriptive Protocols & APTA Integration (`ActionPanel.tsx` & `PrescriptiveActionsCard.tsx`)
* **Standardized Safety Mapping**: Maps active congestion levels and environmental disruptions directly to American Public Transportation Association standards (`APTA-01` through `APTA-06`):
  * `APTA-01`: Platform Edge Safety & Crowd Metering
  * `APTA-02`: Inflow Faregate Throttling & Concourse Queuing
  * `APTA-03`: Escalator & Stairwell Unidirectional Flow Control
  * `APTA-04`: Station Bypass & Train Headway Compression
  * `APTA-05`: Multi-Agency Bus Augmentation & Street Dispatch
  * `APTA-06`: Station Closure & Full Transit Evacuation
* **Ground Staff Task Dispatch & Bidirectional Sync**:
  * Automatically propagates prescriptive crowd-management tasks to station platform staff via `Analytics.prescriptive_active_checklists`.
  * **Realtime Task Sync Engine**: Employs Supabase Realtime WebSocket channels on `Analytics.protocol_task_status` combined with a dedicated **"Sync Ground Tasks"** manual refresh button, enabling sub-second progress reflection on the dashboard when station officers complete tasks on mobile.

---

## 3. Tech Stack & Dependencies

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | `16.2.0` | React server/client rendering & optimization |
| **Desktop Runtime** | Electron | `^31.0.0` | Cross-platform standalone desktop distribution |
| **Styling** | TailwindCSS & Emotion | `^3.4.0` | Modern layout utility classes & theme tokens |
| **Data Visualization**| Recharts & Lucide React| `^2.12.0` | High-performance interactive charting and icon sets |
| **PDF Generation** | html2pdf.js & jsPDF | `^0.10.1` | Instant client-side A4 executive report compilation |
| **Database/Realtime** | Supabase JS Client | `^2.43.0` | Schema-isolated PostgreSQL queries & WebSocket feeds |

---

## 4. Environment Configuration

Create a `.env.local` file in the root directory:

```ini
# Supabase Connectivity
NEXT_PUBLIC_SUPABASE_URL=https://<your-supabase-project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>

# Forgot Password / SMTP Configuration
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=<your-email>
SMTP_PASS=<your-app-password>
SMTP_FROM="Sender Name <sender@example.com>"

# Optional Desktop / Telemetry Config
NEXT_PUBLIC_APP_ENV=production
NEXT_PUBLIC_DASHBOARD_PORT=3002
```

---

## 5. Installation & Execution

### Development Mode (Web + Electron Concurrently)
```bash
# 1. Install dependencies
npm install

# 2. Run Next.js and Electron concurrently
npm run dev
```

### Web-Only Development Mode
```bash
# Run web client on http://localhost:3002
npm run dev:next
```

### Desktop Packaging (Standalone Executable)
```bash
# 1. Build the production static export
npx next build

# 2. Package into a Windows .exe installer
npx electron-builder --win nsis
```

---

## 6. Real-Time Supabase Integration Endpoints

The dashboard interacts with the following database views and tables:

| Schema | Resource | Type | Purpose |
|---|---|:---:|---|
| `"Analytics"` | `descriptive_live_event_feed` | `VIEW` | Real-time consolidated weather, academic, and civic notices |
| `"Analytics"` | `predictive_passenger_volume_forecast_24h` | `VIEW` | Rolling 24-hour predictive passenger flow |
| `"Analytics"` | `predictive_passenger_volume_forecast_1w` | `VIEW` | 7-day horizon daily volume projections |
| `"Analytics"` | `predictive_passenger_volume_forecast_quarterly`| `VIEW`| Quarterly seasonal volume distributions |
| `"Analytics"` | `predictive_passenger_volume_forecast_1y` | `TABLE` | 1-year macro forecasting trend (High-speed indexed store) |
| `"Analytics"` | `predictive_passenger_volume_forecast_daily` | `VIEW` | High-resolution monthly daily volume breakdown |
| `"Analytics"` | `prescriptive_active_checklists` | `VIEW` | Active prescriptive tactical checklists auto-dispatched to ground staff |
| `"Analytics"` | `predictive_topological_route_map` | `VIEW` | Real-time 13-station capacity percentages ($P_{90}$ Critical, $P_{80}$ Warning) and node status |
| `"Analytics"` | `hourly_threshold_baselines` | `TABLE` | Hourly operational baselines, warning ($P_{80}$), and critical ($P_{90}$) thresholds |
| `"Analytics"` | `predictive_known_events` | `VIEW` | Verified national holidays and metro-wide disruptions |
| `"Analytics"` | `simulation_history` | `TABLE`| Persistent log of operator what-if simulation runs |
| `"gcs"` | `incidents` | `TABLE`| Live mobile incident reports dispatched by station staff |
| `"APTA"` | `apta_protocols` & `apta_protocols_tactics` | `TABLE`| Official crowd-control tactical standard definitions |