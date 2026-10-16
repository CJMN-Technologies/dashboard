# Command Center: Decision Support Dashboard (Desktop Application)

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
  * **High-FPS Hover & Instant Tooltip Tracking**: Disables Recharts spring-physics interpolation (`isAnimationActive={false}`) and introduces $O(1)$ pre-indexed tick mapping (`tickLabelMap`), eliminating cursor lag and delivering instant 60 FPS hover inspection.
  * **Optimal Fitting Max Y-Value & Calibrated Viewport**: Dynamically scales the Y-axis upper domain to fit actual passenger volume curves with 15% headroom ($Y_{\text{ceiling}} = \text{max}(V) \times 1.15$), rounded to clean operational intervals (100, 250, 1,000, 5,000, 25,000). Reference lines enforce `ifOverflow="hidden"` to prevent Recharts from extending the domain up to astronomical line capacity limits (e.g. 24,000 pax/hr), ensuring curves fill ~85% of chart height in high visual fidelity without squashing. The default dashboard chart area is calibrated to a comfortable 400px viewport (`min-h-[380px] h-[400px]`) paired with a subtle bottom buffer (`pb-3`), striking a balance between tall, clear curve contours and comfortable bottom margin separation.
  * **Unified Height & Text-Adaptive Status Banners**: Header telemetry chips (Surge/Drop status indicator, Headroom badge, Expand View button, and Horizon tag) are standardized to a pixel-matched `h-7` (28px) height with dynamic horizontal width scaling (`w-auto`, `px-2.5`, `whitespace-nowrap`) that adapts perfectly to content length.
  * **Dedicated Expand View with React Portal Architecture**: The main card timeline is locked at standard 1.0x full-breadth view without cluttering sliders. Clicking **Expand View** launches a high-resolution modal rendered via `createPortal(..., document.body)` at `z-[100]`. This completely decouples the modal from Framer Motion's `motion.div` CSS transform containing blocks (`transform: scale(...)`) and Radix `TabsContent` overflow clipping.
  * **Precision Dynamic Y-Domain Zoom (1.0x to 2.0x)**: Inside the Expanded View modal, an interactive slider provides focused magnification (`min="1.0" max="2.0" step="0.1"`), narrowing the visible Y-domain ($\Delta Y = Y_{\text{ceiling}} / Z$) to allow precise inspection of inflection points and peak breaches while retaining full operational context. Native mouse-wheel scrolling smoothly navigates the visible window ($y_{\text{offset}}$) between upper peaks and baselines with real-time passenger volume badge feedback (e.g. `1.5x: 2.1k – 4.8k pax`).
  * **Dual-Axis Dynamic Wheel Navigation & Auto-Engage Scrubber Controls**: Placed directly beneath the expanded chart, a tactile **Horizontal Scroll Wheel Bar** empowers controllers to move the X-axis time window dynamically. Styled to match the refined executive module aesthetic (`bg-slate-50/80 border border-slate-200`, segmented control preset pill groups, 7px track, 18px thumb), it features **Auto-Engage Scrubbing**: dragging the slider, rolling the wheel, or clicking step chevrons (`◀`, `▶`) while on "Full" automatically transitions to a 12-point (~6-hour) focus window and pans smoothly across the operating day, while "Full" instantly restores the full 05:00 – 22:00 timeline.
  * **24 Hours (Hourly)**: Rolling 24-hour hourly curve with Daypart filters (Morning Rush, Midday Off-Peak, Evening Surge, Night Taper).
  * **1 Week (Daily)**: 7-day volume projection with day-by-day drilldown selectors.
  * **Quarters 1–4 (Monthly Rollup)**: Full seasonal quarterly views with monthly slicing.
  * **1 Year (Yearly Trend)**: 12-month macroeconomic transit demand with H1/H2 zooms.
* **Per-Station Filtering**: Line-wide aggregate view (`All Stations`) + 13 individual LRT-2 station drilldowns with zero line-sum discrepancy against platform limits.
* **Dynamic Platform Capacity Benchmarking**: Adaptive headroom thresholds scaling from line-wide 24,000 pax/hr to station-specific safety limits (`"Station Capacity".station_platform_capacity`).
* **Notable Events Timeline Sync**: Synchronizes verified public non-working holidays, major transport strikes, and high-impact regional disruptions into unified timeline event pills with hover metadata.

### 3b. Predictive Scenario Simulator (`SimulatorSandbox.tsx` & `SimulationReportModal.tsx`)
* **Interactive What-If Modeling Engine**: Enables transit controllers to simulate custom urban disruptions across any combination of station, time, date, operational constraints, and shock categories:
  * **Triggers Supported**: Public Transport Strikes, LGU Class Suspensions, University Campus Events, Severe Weather Advisories, Holiday / Long Weekend Surges, Reduced Fleet Deployments, and Partial Station Closures.
  * **Tunable Parameters**: Passenger surge/dampener multiplier, event duration (1h, 2h, 3h, 4h, 6h, 8h, 12h, 24h), incident start hour (05:00 to 22:00 including 30-minute intervals), multi-station / line-wide selection, crowd headcount (0 to 50,000 pax), and train headway (2 to 12 minutes).
* **Multi-Combination Matrix Evaluation**:
  * Evaluates multi-dimensional parameter combinations against verified transit literature:
    * **Modal Shift Surges (Transport Strikes)**: Simulates road-to-rail diversion during PUV/jeepney strikes, generating positive passenger influx surges (+20% to +35%) on trunk rail stations.
    * **Academic Demand Dampening (Class Suspensions)**: Compresses academic corridor demand in accordance with the verified 0.85 student commute friction index (-12% to -15%).
    * **Platform Dwell Queue Compounding (Degraded Headway & Fleet Cuts)**: Each minute of headway delay above the 4-minute standard compounds platform crowd accumulation (+5% per minute), elevating threat levels towards Warning and Critical.
    * **Campus Event & Headcount Injection**: Scales university entrance exams and arena events dynamically based on reported attendance volumes.
* **Dynamic Historical Baseline Date Mapping**:
  * Benchmarks every simulation against authentic non-parametric $P_{50}$ median baselines from `"Analytics".hourly_threshold_baselines` (derived from the stable 2023–2025 post-pandemic operational window).
  * **Day-of-Week Dynamic**: Queries the exact day-of-week profile (Monday through Sunday) corresponding to the chosen Scenario Date (defaulting to the current date with timezone-safe `T00:00:00` parsing).
  * **Time-of-Day Dynamic**: Linearly interpolates half-hour timestamps (`:30`) between whole-hour baselines, eliminating static flatline fallbacks.
* **Official Platform Capacity Alignment**:
  * Benchmarks utilization directly against official safe platform capacities from `"Analytics".prescriptive_station_capacities` (Recto: 3,000 pax; Cubao: 2,500 pax; Antipolo: 2,200 pax; Katipunan: 2,000 pax; Pureza, V. Mapa, Santolan, Marikina-Pasig: 1,800 pax; Legarda, Anonas, Gilmore: 1,500 pax; J. Ruiz, Betty Go-Belmonte: 1,200 pax), unlocking full dynamic scale and eliminating artificial 100% capacity clipping.
* **Duration-Aware Gaussian Dispersion**:
  * Applies an active event envelope $E(h)$ that models realistic crowd influx and progressive dispersal without flat horizontal plateaus, transitioning smoothly back to normal station diurnal curves.
* **Executive PDF Report Export (`SimulationReportModal.tsx`)**:
  * Exports formatted A4 printable executive simulation reports featuring Inter typography, station headroom analysis, APTA crowd-control directives, dynamic diurnal forecast chart rendering, and ML validation metrics.
  * **Clean Standard Modal Baseline with Decoupled Expanded Zoom & Passenger Volume Area Chart**: The Simulation Report pop-up modal permanently renders at a locked 1.0x fit view (`overflow: hidden`, 100% container height) with zero layout shifting, and the redundant `1.0x` badge has been removed from the header for a clean, minimal aesthetic. Furthermore, the forecast timeline chart replicates the visual styling of the Predictive Passenger Volume chart, replacing percentage-based Y-axes with absolute passenger volume values (`pax`) across both standard and expanded views. Charts feature dual-gradient area fills (`#simPredictedGrad` in `#4B0082` purple and `#simStdBaselineGrad` in `#64748B` slate), dynamic +15% headroom Y-ceilings eliminating line cutoffs at the 100% boundary, an orange dashed 80% Threshold reference line (`ifOverflow="hidden"`), red trigger lines, and comprehensive tooltip telemetry. Expanded view headers across both `PredictiveTimeline` and `SimulationReportModal` incorporate enhanced vertical typography breathing room (`mt-2`) separating titles and badges from descriptive subtitles. Crucially, zooming preserves the baseline floor anchored at `0` (`domain: [0, fullCeiling / zoom]`), ensuring that full-day curves from `05:00` to `22:00` never plunge below the floor or get cut off, while accentuating the peaks and contours of the curve vertically. Launching the full-screen "Expand View" operates on an independent zoom state defaulting to 1.0x, providing dynamic Y-scale domain magnification, native mouse-wheel value panning between upper peaks ($P_{80}$ line) and baselines without altering or deforming the initial pop-up modal view, and a high-visibility timeline scrubber bar featuring a 10px purple-bordered track, 22px tactile thumb, bold white-pill `05:00` and `22:00` badges, and reinforced 32px step chevrons.
  * **Simulation Report Acknowledgment Lifecycle**: Clicking the **Acknowledge** button in the Simulation Report Modal triggers an immediate operations record confirmation toast (`'Report Acknowledged - Logged to operations record.'`) and cleanly dismisses the modal via `setActiveReport(null)`, returning the transit controller to the Scenario Simulator workbench. Because the Scenario Simulator is an offline predictive sandbox for stress-testing what-if scenarios, acknowledgment records operator review without executing irreversible dispatches against live ground operational checklists in `gcs.incidents`.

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