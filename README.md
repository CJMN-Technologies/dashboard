# Command Center — Decision Support Dashboard (Desktop Application)

A mission-critical standalone **Desktop Application** engineered with Next.js and packaged via Electron for LRT-2 transit control center operators. The desktop dashboard integrates predictive passenger volume forecasting ($B_m$), real-time environmental friction anomalies (weather, civic, academic), automated APTA crowd-control protocols (`APTA-01` to `APTA-06`), and live ground staff coordination across the 13-station corridor.

---

## 1. System Architecture & Topology

```text
Command Center Dashboard/
├── electron/
│   ├── main.js                          # Electron lifecycle, window bounds (min-width: 960px), secure IPC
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

## 2. The 3 Dataset Typologies & 3 Analytics Tiers

The Decision Support Dashboard is powered by three dataset categories across three analytical layers:

### The 3 Datasets
1. **Internal Datasets:** Historical hourly turnstile actuals (`AFCS.ridership_2021`–`2025`), physical station platform capacities (`"Station Capacity".station_platform_capacity`), and field incidents (`gcs.incidents`).
2. **External Datasets:** Open-Meteo & PAGASA weather observations (`external.weather_current`), scraped university and LGU advisories (`external.events_consolidated`), and academic calendar events.
3. **Literature-Based Datasets:** 20 calibrated friction weights (`external.friction_weight`), demand elasticity multipliers ($\psi, \beta$), and APTA crowd-management standard protocols (`APTA-01` to `APTA-06`).

### The 3 Analytics Tiers in the Cockpit
- **Tier 1 (Descriptive):** Live Commuter Friction Index ($CFI$) gauge, station topological status map (Warning $P_{80}$ and Critical $P_{90}$ non-parametric percentile baselines), and corridor-wide weather telemetry.
- **Tier 2 (Predictive):** Multi-horizon passenger volume forecasting (`24h`, `1w`, `quarterly`, `1y`), dynamic external shock post-processing ($V_p$), and interactive what-if simulation sandbox.
- **Tier 3 (Prescriptive):** Interpretable Decision Trees, automated APTA tactical crowd management directives, and sub-second bidirectional task synchronization with Ground Control mobile.

---

## 3. Core Functional Modules

### 3a. Multi-Horizon Predictive Volume Analytics (`PredictiveTimeline.tsx`)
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
* **Notable Events Timeline Sync**: Synchronizes verified public non-working holidays, major transport strikes, and high-impact regional disruptions into unified timeline event pills with hover metadata.

### 3b. Predictive Scenario Simulator (`SimulatorSandbox.tsx` & `SimulationReportModal.tsx`)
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
  * Exports formatted A4 printable executive simulation reports featuring Inter typography, station headroom analysis, APTA crowd-control directives, dynamic diurnal forecast chart rendering, and ML validation metrics.

### 3c. Live Urban Trigger Feed & Severity Engine (`UrbanTriggerFeed.tsx`)
* **Real-Time Data Ingestion**: Consolidates live entries from `external.weather_current`, `external.events_consolidated`, and ground incident dispatches from `gcs.incidents`.
* **3-Tier Severity Calibration**:
  * 🔴 **CRITICAL** ($F_s \ge 0.80$): Red rainfall warnings ($>30.0$ mm/hr), Typhoon Signal No. 2+, confirmed full-day class suspensions, transport strikes (`MANIBELA`/`PISTON`), and critical ground emergencies.
  * 🟡 **WARNING** ($0.45 \le F_s < 0.80$): Orange/Yellow rainfall warnings ($7.5–30.0$ mm/hr), Typhoon Signal No. 1, arena concerts (Smart Araneta Coliseum), university graduations, and active concourse bottlenecks.
  * 🔵 **LOW / INFO** ($F_s < 0.45$): Routine academic milestones, late registrations, university exams, and fair weather baselines.
* **Source Origin vs Friction Domain Decoupling**:
  * Decouples the reporting entity origin (`source_type = 'lgu'` vs `'academic'`) from the academic friction variable ($A_{sw}$) in the literature formula.
  * When Local Government Units (e.g., *Quezon City Government*, *Manila Public Information Office*, *San Juan City PIO*, *Pasig City PIO*, *Marikina PIO*, *Antipolo City Government*, *Municipality of Cainta*) announce class suspensions, the notices affect student mobility ($A_{sw}$) while remaining strictly categorized as `source_type = 'lgu'` with blue civic badges (`LGU`) and full filter isolation on the dashboard.
  * Includes client-side defensive regex normalization ensuring reporting source names containing government/PIO keywords are never misrouted, while distinguishing schools containing city names (e.g. *St. Paul University Quezon City*, *World Citi Colleges Quezon City*).
* **Incident Lifecycle & Auto-Resolution**: Resolved or cancelled incidents immediately disappear from the dashboard feed; active incidents respect their assigned `duration_hours` before expiring.
* **Topological Status & Action Panel Synchronization**:
  * Both the station topological capacity map (`StationTopologicalMap.tsx`) and the action panel (`ActionPanel.tsx`) derive real-time status strictly from `"Analytics".predictive_topological_route_map` using continuous capacity percentages and unified $P_{80}$ Warning / $P_{90}$ Critical threshold classifications.
  * Both modules employ alphanumeric station key normalization (`replace(/[^a-z0-9]/g, '')`) to eliminate mismatch discrepancies across station identifiers.
* **Desktop Window Constraints & Layout Locking**:
  * Electron desktop window bounds enforce a hard `min-width: 960px` (`electron/main.js`) to guarantee multi-column grid stability, prevent telemetry clipping, and preserve cockpit readability across operational multi-monitor setups.

### 3d. Prescriptive Protocols & APTA Integration (`ActionPanel.tsx` & `PrescriptiveActionsCard.tsx`)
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

## 4. Tech Stack & Dependencies

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | `16.2.0` | React server/client rendering & optimization |
| **Desktop Runtime** | Electron | `^31.0.0` | Standalone desktop application packaging for Windows |
| **Styling** | TailwindCSS & Emotion | `^3.4.0` | Modern layout utility classes & dark-theme tokens |
| **Data Visualization**| Recharts & Lucide React| `^2.12.0` | High-performance interactive charting and icon sets |
| **PDF Generation** | html2pdf.js & jsPDF | `^0.10.1` | Client-side A4 executive report compilation |
| **Database/Realtime** | Supabase JS Client | `^2.43.0` | Schema-isolated PostgreSQL queries & WebSocket feeds |

---

## 5. Environment Configuration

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

# Desktop Configuration
NEXT_PUBLIC_APP_ENV=production
NEXT_PUBLIC_DASHBOARD_PORT=3002
```

---

## 6. Installation & Execution

### Development Mode (Next.js & Electron Desktop Concurrently)
```bash
# 1. Install dependencies
npm install

# 2. Run Next.js and Electron Desktop concurrently
npm run dev
```

### Desktop Packaging (Standalone Windows Executable)
```bash
# 1. Build the production static export
npm run build:next

# 2. Package into a standalone Windows installer / executable (.exe)
npm run build:electron
```

The compiled installer and standalone executable are generated in `dist/`.

### 6a. Authentication & Universal Superadmin Access
* **Supported Roles:** Authenticated access is granted to `Command Center Officer` (`CCOxxxx`) and Tier-0 `Superadmin` (`SAxxxx` / `PO-ADMIN`).
* **Superadmin Privileges:** Superadmin accounts bypass single-device concurrency limits to enable simultaneous monitoring, receive elevated UI status indicators in the profile dropdown, and hold unconditional operational access.
* **Login Interface Cleanliness:** The login screen is streamlined with minimal credentials input; strict password complexity policy notices (`Min 8 chars, uppercase, lowercase, numbers, symbols`) are rendered exclusively inside the authenticated **Change Password** modal in the header.

---

## 7. Real-Time Supabase Integration Endpoints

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

---

## 8. Applying Updates & Redeploying

Unlike a standard website, the Command Center Dashboard is distributed as a standalone `.exe` Desktop application. When changes are made to the codebase (such as updating UI, adding new API integrations, or fixing bugs), you cannot instantly push them over the web.

To apply updates:
1. Recompile the production Next.js bundle and package a new `.exe` using electron-builder:
   ```bash
   npm run build:next
   npm run build:electron
   ```
2. Navigate to the `dist/` or `dist/win-unpacked/` folder.
3. Take the newly generated `.exe` installer (e.g., `Command Center Decision Support Dashboard Setup 0.0.1.exe`) and distribute it to the Command Center operators. 
4. The operators simply run the installer to overwrite their old version with the new update. Their local cache and active sessions will be preserved.