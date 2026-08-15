import { useState, useEffect, useRef, useMemo } from 'react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Area, AreaChart, ReferenceLine,
} from 'recharts';
import { Calendar, TrendingUp, Maximize2, ZoomIn, ZoomOut, X, MapPin, Clock, Filter, RotateCcw } from 'lucide-react';
import { supabase } from '../../../backend/supabase';

import { generateDenseData, TimePoint } from './denseGenerator';

interface PredictiveTimelineProps {
  simulationTime?: string;
}

/* ── Soft Muted Slate Steel for Historical Average (Visual Hierarchy Principle) ── */
const HISTORICAL_COLOR = '#64748B';
const HISTORICAL_FILL  = '#94A3B8';

/* ── Slider marks ── */
const SLIDER_MARKS = ['24 Hours', '1 Week', 'Quarter 1', 'Quarter 2', 'Quarter 3', 'Quarter 4', '1 Year'];
const SLIDER_MARKS_SHORT = ['24h', '1W', 'Q1', 'Q2', 'Q3', 'Q4', '1Y'];
const MAX_MARK_INDEX = SLIDER_MARKS.length - 1;

/* ── 13 LRT-2 Stations with official capacity benchmarking ── */
export const LRT2_STATIONS = [
  { id: 'ALL', name: 'All Stations (Line Total)', capacityHour: 24000, capacityDay: 250000, capacityMonth: 7200000 },
  { id: 'Recto', name: 'Recto', capacityHour: 9000, capacityDay: 65000, capacityMonth: 1950000 },
  { id: 'Legarda', name: 'Legarda', capacityHour: 6200, capacityDay: 45000, capacityMonth: 1350000 },
  { id: 'Pureza', name: 'Pureza', capacityHour: 6200, capacityDay: 45000, capacityMonth: 1350000 },
  { id: 'V. Mapa', name: 'V. Mapa', capacityHour: 6200, capacityDay: 45000, capacityMonth: 1350000 },
  { id: 'J. Ruiz', name: 'J. Ruiz', capacityHour: 6200, capacityDay: 45000, capacityMonth: 1350000 },
  { id: 'Gilmore', name: 'Gilmore', capacityHour: 6200, capacityDay: 45000, capacityMonth: 1350000 },
  { id: 'Betty Go-Belmonte', name: 'Betty Go-Belmonte', capacityHour: 6200, capacityDay: 45000, capacityMonth: 1350000 },
  { id: 'Araneta Center Cubao', name: 'Araneta Center-Cubao', capacityHour: 11300, capacityDay: 80000, capacityMonth: 2400000 },
  { id: 'Anonas', name: 'Anonas', capacityHour: 6200, capacityDay: 45000, capacityMonth: 1350000 },
  { id: 'Katipunan', name: 'Katipunan', capacityHour: 9900, capacityDay: 70000, capacityMonth: 2100000 },
  { id: 'Santolan', name: 'Santolan', capacityHour: 7600, capacityDay: 55000, capacityMonth: 1650000 },
  { id: 'Marikina-Pasig', name: 'Marikina-Pasig', capacityHour: 7600, capacityDay: 55000, capacityMonth: 1650000 },
  { id: 'Antipolo', name: 'Antipolo', capacityHour: 10400, capacityDay: 75000, capacityMonth: 2250000 },
];

/* ── LRT-2 Operating Hours (05:00 to 22:00) ── */
export const LRT2_OPERATING_HOURS = [
  '05:00', '06:00', '07:00', '08:00', '09:00', '10:00',
  '11:00', '12:00', '13:00', '14:00', '15:00', '16:00',
  '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'
];

/* ── Granularity and sub-window definitions per horizon ── */
export const getGranularityOptions = (horizonIndex: number) => {
  switch (horizonIndex) {
    case 0: // 24 Hours
      return [
        { id: 'CUSTOM', label: 'Custom Operating Hours' },
      ];
    case 1: // 1 Week
      return [
        { id: 'ALL', label: 'Full Week (Mon – Sun Daily)' },
        { id: 'WEEKDAYS', label: 'Weekdays Only (Mon – Fri)' },
        { id: 'WEEKEND', label: 'Weekend Only (Sat – Sun)' },
        { id: 'DRILL_MON', label: 'Monday Hourly Drilldown' },
        { id: 'DRILL_TUE', label: 'Tuesday Hourly Drilldown' },
        { id: 'DRILL_WED', label: 'Wednesday Hourly Drilldown' },
        { id: 'DRILL_THU', label: 'Thursday Hourly Drilldown' },
        { id: 'DRILL_FRI', label: 'Friday Hourly Drilldown' },
        { id: 'DRILL_SAT', label: 'Saturday Hourly Drilldown' },
        { id: 'DRILL_SUN', label: 'Sunday Hourly Drilldown' },
      ];
    case 2: // Q1
      return [
        { id: 'ALL', label: 'Quarter 1 (3-Month Overview)' },
        { id: 'MONTH_1', label: 'January Daily Breakdown' },
        { id: 'MONTH_2', label: 'February Daily Breakdown' },
        { id: 'MONTH_3', label: 'March Daily Breakdown' },
      ];
    case 3: // Q2
      return [
        { id: 'ALL', label: 'Quarter 2 (3-Month Overview)' },
        { id: 'MONTH_1', label: 'April Daily Breakdown' },
        { id: 'MONTH_2', label: 'May Daily Breakdown' },
        { id: 'MONTH_3', label: 'June Daily Breakdown' },
      ];
    case 4: // Q3
      return [
        { id: 'ALL', label: 'Quarter 3 (3-Month Overview)' },
        { id: 'MONTH_1', label: 'July Daily Breakdown' },
        { id: 'MONTH_2', label: 'August Daily Breakdown' },
        { id: 'MONTH_3', label: 'September Daily Breakdown' },
      ];
    case 5: // Q4
      return [
        { id: 'ALL', label: 'Quarter 4 (3-Month Overview)' },
        { id: 'MONTH_1', label: 'October Daily Breakdown' },
        { id: 'MONTH_2', label: 'November Daily Breakdown' },
        { id: 'MONTH_3', label: 'December Daily Breakdown' },
      ];
    case 6: // 1 Year
      return [
        { id: 'ALL', label: 'Annual Overview (12 Months)' },
        { id: 'H1', label: 'First Half H1 (Jan – Jun)' },
        { id: 'H2', label: 'Second Half H2 (Jul – Dec)' },
      ];
    default:
      return [{ id: 'ALL', label: 'Full Horizon Overview' }];
  }
};

/* ── Dynamic Reference Capacity Resolver ── */
export const getDynamicRefCapacity = (horizon: number, stationId: string) => {
  const st = LRT2_STATIONS.find(s => s.id === stationId) || LRT2_STATIONS[0];
  if (stationId === 'ALL') {
    return REF_CAPACITIES[horizon];
  }
  if (horizon === 0) {
    return { value: st.capacityHour, label: `${st.name} Platform Limit (${st.capacityHour.toLocaleString()}/hr)` };
  } else if (horizon === 1) {
    return { value: st.capacityDay, label: `${st.name} Daily Limit (${st.capacityDay.toLocaleString()}/day)` };
  } else {
    return { value: st.capacityMonth, label: `${st.name} Monthly Limit (${(st.capacityMonth / 1000000).toFixed(1)}M/mo)` };
  }
};

/* ── Dataset per time horizon ── */
const CHART_DATASETS: { time: string; baseline: number; predicted: number }[][] = [
  // 0 — 24 Hours
  Array.from({ length: 24 }, (_, i) => ({ time: `${i.toString().padStart(2, '0')}:00`, baseline: 0, predicted: 0 })),
  // 1 — 1 Week
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(time => ({ time, baseline: 0, predicted: 0 })),
  // 2 — Quarter 1 (Jan-Mar)
  ['January', 'February', 'March'].map(time => ({ time, baseline: 0, predicted: 0 })),
  // 3 — Quarter 2 (Apr-Jun)
  ['April', 'May', 'June'].map(time => ({ time, baseline: 0, predicted: 0 })),
  // 4 — Quarter 3 (Jul-Sep)
  ['July', 'August', 'September'].map(time => ({ time, baseline: 0, predicted: 0 })),
  // 5 — Quarter 4 (Oct-Dec)
  ['October', 'November', 'December'].map(time => ({ time, baseline: 0, predicted: 0 })),
  // 6 — 1 Year (Jan–Dec, monthly)
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(time => ({ time, baseline: 0, predicted: 0 })),
];

/* ── Y-axis domain per horizon ── */
const Y_DOMAINS: [number, number][] = [
  [0, 6000],       // 24h
  [0, 45000],      // 1 week
  [0, 250000],     // Q1
  [0, 250000],     // Q2
  [0, 250000],     // Q3
  [0, 250000],     // Q4
  [0, 280000],     // 1 year
];

/* ── Max capacity reference per horizon (Line-wide fallback) ── */
const REF_CAPACITIES: { value: number; label: string }[] = [
  { value: 4800,    label: 'Hourly Capacity (4,800/hr)' },
  { value: 250000,  label: 'Daily Capacity (250,000)' },
  { value: 7200000, label: 'Monthly Capacity (7.2M)' },
  { value: 7200000, label: 'Monthly Capacity (7.2M)' },
  { value: 7200000, label: 'Monthly Capacity (7.2M)' },
  { value: 7200000, label: 'Monthly Capacity (7.2M)' },
  { value: 7200000, label: 'Monthly Capacity (7.2M)' },
];

/* ── Dynamic Target Date Label Generator ── */
const getHorizonDateLabel = (index: number) => {
  const now = new Date();
  
  const dayName = now.toLocaleDateString('en-US', { weekday: 'long' });
  const monthName = now.toLocaleDateString('en-US', { month: 'long' });
  const dayNum = now.getDate();
  const year = now.getFullYear();

  const endDate = new Date(now);
  endDate.setDate(now.getDate() + 6);
  const endMonthName = endDate.toLocaleDateString('en-US', { month: 'long' });
  const endDayNum = endDate.getDate();

  const weekRange = endMonthName === monthName 
    ? `${monthName} ${dayNum} – ${endDayNum}, ${year}`
    : `${monthName} ${dayNum} – ${endMonthName} ${endDayNum}, ${year}`;

  switch (index) {
    case 0:
      return `Forecast Date: ${dayName}, ${monthName} ${dayNum}, ${year}`;
    case 1:
      return `Forecast Period: ${weekRange}`;
    case 2:
      return `Forecast Period: Q1 ${year} (Jan 1 – Mar 31)`;
    case 3:
      return `Forecast Period: Q2 ${year} (Apr 1 – Jun 30)`;
    case 4:
      return `Forecast Period: Q3 ${year} (Jul 1 – Sep 30)`;
    case 5:
      return `Forecast Period: Q4 ${year} (Oct 1 – Dec 31)`;
    case 6:
      return `Forecast Period: Annual ${year} (Jan 1 – Dec 31)`;
    default:
      return `Forecast Date: ${monthName} ${dayNum}, ${year}`;
  }
};

/* ── Known events per horizon (Only official nationwide holidays for long horizons) ── */
const KNOWN_EVENTS: { time: string; event: string; source?: string }[][] = [
  // 0 — 24 Hours (Real DB events only, no static dummy events)
  [],
  // 1 — 1 Week (Real DB events only, no static dummy events)
  [],
  // 2 — Q1 (Jan - Mar)
  [
    { time: 'Jan', event: 'Feast of the Black Nazarene', source: 'Manila LGU / National Observance' },
    { time: 'Feb', event: 'Chinese New Year (Special Holiday)', source: 'National Holiday' },
    { time: 'Mar', event: 'Holy Week Observance (Regular Holiday)', source: 'National Holiday' },
  ],
  // 3 — Q2 (Apr - Jun)
  [
    { time: 'Apr', event: 'Araw ng Kagitingan (Regular Holiday)', source: 'National Holiday' },
    { time: 'May', event: 'Labor Day (Regular Holiday)', source: 'National Holiday' },
    { time: 'Jun', event: 'Independence Day (Regular Holiday)', source: 'National Holiday' },
  ],
  // 4 — Q3 (Jul - Sep)
  [
    { time: 'Aug', event: 'Ninoy Aquino Day & National Heroes Day', source: 'National Holiday' },
    { time: 'Sep', event: 'Metro-wide Transport Strike', source: 'Transport Sector Advisory' },
  ],
  // 5 — Q4 (Oct - Dec)
  [
    { time: 'Nov', event: 'Undas (All Saints / All Souls Day)', source: 'National Holiday' },
    { time: 'Nov', event: 'Bonifacio Day (Regular Holiday)', source: 'National Holiday' },
    { time: 'Dec', event: 'Christmas & Rizal Day Holidays', source: 'National Holiday' },
  ],
  // 6 — 1 Year
  [
    { time: 'Jan', event: 'Feast of the Black Nazarene', source: 'Manila LGU / National Observance' },
    { time: 'Feb', event: 'Chinese New Year', source: 'National Holiday' },
    { time: 'Mar/Apr', event: 'Holy Week', source: 'National Holiday' },
    { time: 'Apr', event: 'Araw ng Kagitingan', source: 'National Holiday' },
    { time: 'May', event: 'Labor Day', source: 'National Holiday' },
    { time: 'Jun', event: 'Independence Day', source: 'National Holiday' },
    { time: 'Aug', event: 'National Heroes Day', source: 'National Holiday' },
    { time: 'Nov', event: 'Undas & Bonifacio Day', source: 'National Holiday' },
    { time: 'Dec', event: 'Christmas & Rizal Day Holidays', source: 'National Holiday' },
  ],
];

/* ── Custom tooltip ── */
function CustomTooltip({ active, payload, label, maxCapacity }: any) {
  if (!active || !payload || !payload.length) return null;
  
  const baselineValue = payload.find((p: any) => p.dataKey === 'baseline')?.value || 0;
  const predictedValue = payload.find((p: any) => p.dataKey === 'predicted')?.value || 0;
  const surgeShift = predictedValue - baselineValue;
  const surgePct = baselineValue > 0 ? ((surgeShift / baselineValue) * 100).toFixed(1) : '0.0';
  const headroom = maxCapacity - predictedValue;
  const isBreach = headroom < 0;

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        fontSize: '12px',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.12)',
        padding: '10px 14px',
        minWidth: '210px',
      }}
    >
      <p style={{ color: '#374051', fontWeight: 700, marginBottom: 6 }}>{label}</p>
      
      <p style={{ color: '#887388', margin: '3px 0', fontWeight: 500 }}>
        Historical Baseline:{' '}
        <span style={{ fontWeight: 700, color: '#4b5563' }}>
          {Number(baselineValue).toLocaleString()} pax
        </span>
      </p>
      
      <p style={{ color: '#4B0082', margin: '3px 0', fontWeight: 500 }}>
        Predicted Forecast:{' '}
        <span style={{ fontWeight: 700 }}>
          {Number(predictedValue).toLocaleString()} pax
        </span>
      </p>

      {/* Surge Shift Row */}
      <div className="mt-1.5 pt-1.5 border-t border-gray-100 flex items-center justify-between">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">Surge Variance</span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
          surgeShift > 0 ? 'bg-amber-50 text-amber-700' :
          surgeShift < 0 ? 'bg-blue-50 text-blue-700' :
          'bg-gray-100 text-gray-600'
        }`}>
          {surgeShift > 0 ? `+${surgeShift.toLocaleString()} pax (+${surgePct}%)` :
           surgeShift < 0 ? `${surgeShift.toLocaleString()} pax (${surgePct}%)` :
           '0% Baseline Shift'}
        </span>
      </div>
      
      {/* Headroom Row */}
      <div className="mt-1 pt-1 flex items-center justify-between">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">Headroom</span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isBreach ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
          {isBreach ? '-' : '+'} {Math.abs(headroom).toLocaleString()} {isBreach ? 'Breach' : 'Available'}
        </span>
      </div>
    </div>
  );
}

/* ── Custom legend renderer ── */
function CustomLegend({ payload }: any) {
  if (!payload) return null;
  return (
    <div style={{ display: 'flex', gap: 20, justifyContent: 'center', paddingTop: 10 }}>
      {payload.map((entry: any, i: number) => (
        <span
          key={i}
          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151' }}
        >
          <span
            style={{
              display: 'inline-block',
              width: 10,
              height: 10,
              borderRadius: '50%',
              backgroundColor: entry.color,
              flexShrink: 0,
            }}
          />
          {entry.value}
        </span>
      ))}
    </div>
  );
}

export function PredictiveTimeline({ simulationTime }: PredictiveTimelineProps) {
  const [sliderIndex, setSliderIndex] = useState<number>(0);
  const [zoomFactor, setZoomFactor] = useState<number>(3.5);
  const [isExpandedModalOpen, setIsExpandedModalOpen] = useState<boolean>(false);
  const [dbEventsMap, setDbEventsMap] = useState<Record<number, { time?: string; event: string; sources: string[] }[]>>({});
  const [selectedStation, setSelectedStation] = useState<string>('ALL');
  const [timeFilter, setTimeFilter] = useState<string>('ALL');
  const [startHour, setStartHour] = useState<string>('05:00');
  const [endHour, setEndHour] = useState<string>('22:00');

  // Cache raw database rows per horizon for 0ms instantaneous station & granularity filtering
  const rawDbRowsRef = useRef<Record<number, any[]>>({});
  const dayHourlyDataRef = useRef<Record<number, any[]>>({});
  const monthDailyDataRef = useRef<Record<number, any[]>>({});

  useEffect(() => {
    const fetchDbEvents = async () => {
      try {
        const [knownRes, liveFeedRes, incidentsRes] = await Promise.all([
          supabase.schema('Analytics').from('predictive_known_events').select('*'),
          supabase.schema('Analytics').from('descriptive_live_event_feed').select('*').order('time', { ascending: false }).limit(50),
          supabase.schema('gcs').from('incidents').select('*').order('created_at', { ascending: false }).limit(50)
        ]);

        const grouped: Record<number, { time?: string; event: string; sources: string[] }[]> = {
          0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: []
        };

        const rawDbEvents = (knownRes.data && knownRes.data.length > 0) ? knownRes.data : [];

        // Helper map to consolidate sources per horizon and event title
        const horizonEventMaps: Record<number, Map<string, { time?: string; event: string; sources: Set<string> }>> = {
          0: new Map(), 1: new Map(), 2: new Map(), 3: new Map(), 4: new Map(), 5: new Map(), 6: new Map()
        };

        // Generic category names that should NEVER be shown as an event's name
        const isGenericCategoryName = (name: string) => {
          if (!name) return true;
          const t = name.trim().toLowerCase();
          return (
            t === 'class suspension / holiday' ||
            t === 'class suspension' ||
            t === 'school break' ||
            t === 'holiday' ||
            t === 'advisory' ||
            t === 'major arena event' ||
            t === 'university exam week' ||
            t === 'transport strike' ||
            t === 'weather advisory' ||
            t === 'regular class day' ||
            t === 'rain advisory' ||
            t.startsWith('[fallback]')
          );
        };

        // Strict nationwide events & specific holidays filter for Quarters (2..5) and 1 Year (6)
        const isNationwideHolidayEvent = (evtName: string) => {
          if (!evtName || isGenericCategoryName(evtName)) {
            return false;
          }

          const lower = evtName.toLowerCase();
          // Exclude campus-specific / academic milestones
          if (
            lower.includes("president's day") ||
            lower.includes('presidents day') ||
            lower.includes('academic break') ||
            lower.includes('midterm') ||
            lower.includes('exam') ||
            lower.includes('enrollment') ||
            lower.includes('graduation')
          ) {
            return false;
          }

          const specificHolidays = [
            'new year', 'bagong taon',
            'black nazarene', 'traslacion',
            'chinese new year',
            'edsa', 'people power',
            'holy week', 'maundy thursday', 'good friday', 'black saturday', 'easter',
            'araw ng kagitingan', 'day of valor',
            'labor day',
            'independence day', 'araw ng kalayaan',
            'ninoy aquino', 'national heroes',
            'transport strike', 'tigil pasada',
            'undas', 'all saints', 'all souls',
            'bonifacio day', 'bonifacio',
            'immaculate conception',
            'christmas', 'pasko', 'xmas', 'yuletide',
            'rizal day',
            'eid al-fitr', 'eid al-adha', "eid'l fitr", "eid'l adha", 'eid'
          ];

          return specificHolidays.some(h => lower.includes(h));
        };

        // Helper check to filter out weather events from Notable Events (24h and 1w requirement: ONLY LGU or Academic)
        const isWeatherEvent = (item: any) => {
          const src = (item.source || item.source_name || '').toLowerCase();
          const srcType = (item.source_type || item.category || item.event_category || item.trigger_category || '').toLowerCase();
          const msg = (item.message || item.event || '').toLowerCase();
          return srcType === 'weather' || srcType === 'pagasa' || 
                 src.includes('weather') || src.includes('open-meteo') || src.includes('pagasa') || 
                 msg.includes('temp:') || msg.includes('rain:') || msg.includes('rainfall') || 
                 msg.includes('weather') || msg.includes('pagasa');
        };

        if (rawDbEvents.length > 0) {
          rawDbEvents.forEach((row: any) => {
            const h = Number(row.horizon_index);
            if (h >= 0 && h <= 6) {
              const eventTitle = row.event;
              // Reject generic category names across all horizons
              if (isGenericCategoryName(eventTitle)) {
                return;
              }
              // 24 Hours (h=0) and 1 Week (h=1) must NOT show weather events
              if ((h === 0 || h === 1) && isWeatherEvent(row)) {
                return;
              }
              // For Quarters (2..5) and 1Y (6), filter ONLY specific nationwide events & holidays
              if (h >= 2 && h <= 6 && !isNationwideHolidayEvent(eventTitle)) {
                return;
              }
              const map = horizonEventMaps[h];
              // 24 Hours (h=0) must NOT have a time prefix
              const timeStr = h === 0 ? '' : (row.time || '');
              const src = row.source_name || 'Scraped Event Source';

              if (!map.has(eventTitle)) {
                map.set(eventTitle, { time: timeStr, event: eventTitle, sources: new Set([src]) });
              } else {
                map.get(eventTitle)!.sources.add(src);
              }
            }
          });
        } else {
          // Fallback to static KNOWN_EVENTS array
          KNOWN_EVENTS.forEach((list, h) => {
            const map = horizonEventMaps[h];
            list.forEach(row => {
              const eventTitle = row.event;
              if (isGenericCategoryName(eventTitle)) {
                return;
              }
              if ((h === 0 || h === 1) && isWeatherEvent(row)) {
                return;
              }
              if (h >= 2 && h <= 6 && !isNationwideHolidayEvent(eventTitle)) {
                return;
              }
              const timeStr = h === 0 ? '' : row.time;
              const src = row.source || 'Scraped Event Source';
              if (!map.has(eventTitle)) {
                map.set(eventTitle, { time: timeStr, event: eventTitle, sources: new Set([src]) });
              } else {
                map.get(eventTitle)!.sources.add(src);
              }
            });
          });
        }

        // 2. Sync active live event feed into Horizon 0 (24h) and Horizon 1 (1w) - ONLY Warning & Critical events
        let liveEvents: { event: string; source: string; source_type?: string }[] = [];

        if (liveFeedRes.data) {
          liveFeedRes.data
            .filter((item: any) => {
              if (item.source === 'Ground Control System' || item.is_cancelled) return false;
              const urg = item.urgency?.toLowerCase();
              if (urg === 'resolved') return false;
              // Requirement: ONLY Warning or Critical threshold events in Notable Events (exclude low/informational)
              return urg === 'critical' || urg === 'warning';
            })
            .forEach((item: any) => {
              let cleanMsg = item.message || '';
              if (cleanMsg.startsWith('Station: ')) {
                const idx = cleanMsg.indexOf(' - ');
                if (idx !== -1) cleanMsg = cleanMsg.substring(idx + 3).trim();
              }
              liveEvents.push({
                event: cleanMsg,
                source: item.source || 'Urban Advisory',
                source_type: item.source_type || item.category || ''
              });
            });
        }

        if (incidentsRes.data) {
          const now = Date.now();
          incidentsRes.data
            .filter((incident: any) => {
              if (incident.status?.toLowerCase() === 'resolved' || incident.resolved_at !== null) return false;
              const sev = (incident.severity || '').toLowerCase();
              // Only Warning and Critical incidents
              if (sev !== 'critical' && sev !== 'warning' && sev !== 'high' && sev !== 'medium') return false;
              if (incident.duration_hours) {
                const createdTime = new Date(incident.created_at).getTime();
                return now <= createdTime + (incident.duration_hours * 3600000);
              }
              return true;
            })
            .forEach((incident: any) => {
              liveEvents.push({
                event: `Station: ${incident.station_name} - ${incident.incident_type}`,
                source: `Mobile App (${incident.reporter_username})`,
                source_type: 'mobile-app'
              });
            });
        }

        // Add live events to 24h (h=0, no time string) and 1w (h=1)
        liveEvents.forEach(le => {
          [0, 1].forEach(h => {
            // Requirement: Horizon 0 (24h) and Horizon 1 (1w) must NOT include Weather events!
            if ((h === 0 || h === 1) && isWeatherEvent(le)) {
              return;
            }

            const map = horizonEventMaps[h];
            const eventTitle = le.event;
            const timeStr = h === 0 ? '' : 'Today';
            if (!map.has(eventTitle)) {
              map.set(eventTitle, { time: timeStr, event: eventTitle, sources: new Set([le.source]) });
            } else {
              map.get(eventTitle)!.sources.add(le.source);
            }
          });
        });

        // Convert Map entries to dbEventsMap state object
        for (let h = 0; h <= 6; h++) {
          grouped[h] = Array.from(horizonEventMaps[h].values()).map(item => ({
            time: item.time,
            event: item.event,
            sources: Array.from(item.sources)
          }));
        }

        setDbEventsMap(grouped);
      } catch (err) {
        console.error('Error fetching database events in PredictiveTimeline:', err);
      }
    };

    fetchDbEvents();
    const interval = setInterval(fetchDbEvents, 10000);
    return () => clearInterval(interval);
  }, []);

  // Compute dense active dataset applying station and time window filter
  const computeActiveDataset = (
    rawRows: any[],
    horizon: number,
    station: string,
    filterVal: string,
    sHour: string = startHour,
    eHour: string = endHour
  ) => {
    // ── 0. 24 Hours: Slice from startHour to endHour ──
    if (horizon === 0) {
      const rows = (rawRows && rawRows.length > 0) ? rawRows : CHART_DATASETS[0];
      let stationFiltered = rows;
      if (station !== 'ALL') {
        const targetNorm = station.toLowerCase().replace(/[^a-z0-9]/g, '');
        stationFiltered = rows.filter((r: any) => {
          const nameNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return nameNorm === targetNorm;
        });
      }

      // Aggregate by hour_period (time)
      const grouped = stationFiltered.reduce((acc: any, curr: any) => {
        const t = String(curr.time || curr.hour_period);
        if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0 };
        acc[t].baseline += Number(curr.baseline || 0);
        acc[t].predicted += Number(curr.predicted || 0);
        return acc;
      }, {});

      // Filter between startHour and endHour
      const startH = parseInt(sHour.split(':')[0], 10);
      const endH   = parseInt(eHour.split(':')[0], 10);
      const minH   = Math.min(startH, endH);
      const maxH   = Math.max(startH, endH);

      let sparseData = Object.values(grouped)
        .map((d: any) => {
          const h = parseInt(d.time.split(':')[0], 10);
          return { ...d, hNum: h };
        })
        .filter((d: any) => d.hNum >= minH && d.hNum <= maxH)
        .sort((a: any, b: any) => a.hNum - b.hNum) as TimePoint[];

      if (sparseData.length === 0) {
        sparseData = Object.values(grouped);
      }

      return generateDenseData(sparseData, 0);
    }

    // ── 1. 1 Week: Full Week, Weekdays, Weekend, or Day Hourly Drilldowns ──
    if (horizon === 1) {
      // If a single day hourly drilldown is selected (DRILL_MON .. DRILL_SUN)
      if (filterVal.startsWith('DRILL_')) {
        const dayMap: Record<string, number> = {
          'DRILL_MON': 1, 'DRILL_TUE': 2, 'DRILL_WED': 3,
          'DRILL_THU': 4, 'DRILL_FRI': 5, 'DRILL_SAT': 6, 'DRILL_SUN': 7
        };
        const targetDow = dayMap[filterVal] || 1;
        const dayRows = dayHourlyDataRef.current[targetDow] || [];
        
        let filteredDayRows = dayRows;
        if (station !== 'ALL') {
          const targetNorm = station.toLowerCase().replace(/[^a-z0-9]/g, '');
          filteredDayRows = dayRows.filter((r: any) => {
            const nameNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return nameNorm === targetNorm;
          });
        }

        const grouped = filteredDayRows.reduce((acc: any, curr: any) => {
          const t = String(curr.hour_period || curr.time);
          if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0 };
          acc[t].baseline += Number(curr.baseline || curr.median_volume || 0);
          acc[t].predicted += Number(curr.predicted || curr.warning_threshold || curr.baseline || 0);
          return acc;
        }, {});

        const sparseData = Object.values(grouped).sort((a: any, b: any) => {
          const hA = parseInt(a.time.split(':')[0], 10);
          const hB = parseInt(b.time.split(':')[0], 10);
          return hA - hB;
        }) as TimePoint[];

        return generateDenseData(sparseData.length > 0 ? sparseData : CHART_DATASETS[0], 0);
      }

      // Multi-day aggregation (Full Week, Weekdays, Weekend)
      const rows = (rawRows && rawRows.length > 0) ? rawRows : CHART_DATASETS[1];
      let stationFiltered = rows;
      if (station !== 'ALL') {
        const targetNorm = station.toLowerCase().replace(/[^a-z0-9]/g, '');
        stationFiltered = rows.filter((r: any) => {
          const nameNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return nameNorm === targetNorm;
        });
      }

      const grouped = stationFiltered.reduce((acc: any, curr: any) => {
        const t = String(curr.time);
        if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0 };
        acc[t].baseline += Number(curr.baseline || 0);
        acc[t].predicted += Number(curr.predicted || 0);
        return acc;
      }, {});

      const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      let sparseData = Object.values(grouped).sort((a: any, b: any) => {
        return dayOrder.indexOf(a.time) - dayOrder.indexOf(b.time);
      }) as TimePoint[];

      if (filterVal === 'WEEKDAYS') {
        sparseData = sparseData.filter(d => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].includes(d.time));
      } else if (filterVal === 'WEEKEND') {
        sparseData = sparseData.filter(d => ['Saturday', 'Sunday'].includes(d.time));
      }

      return generateDenseData(sparseData, 1);
    }

    // ── 2. Quarters 1–4 ($h=2..5): 3-Month Overview or 30-Day Daily Breakdown ──
    if (horizon >= 2 && horizon <= 5) {
      if (filterVal.startsWith('MONTH_')) {
        const quarterMonthsMap: Record<number, number[]> = {
          2: [1, 2, 3],
          3: [4, 5, 6],
          4: [7, 8, 9],
          5: [10, 11, 12]
        };
        const mIdx = parseInt(filterVal.replace('MONTH_', ''), 10) - 1;
        const targetMonthNum = quarterMonthsMap[horizon]?.[mIdx] || 1;
        const dailyRows = monthDailyDataRef.current[targetMonthNum] || [];

        let filteredDaily = dailyRows;
        if (station !== 'ALL') {
          const targetNorm = station.toLowerCase().replace(/[^a-z0-9]/g, '');
          filteredDaily = dailyRows.filter((r: any) => {
            const nameNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return nameNorm === targetNorm;
          });
        }

        const grouped = filteredDaily.reduce((acc: any, curr: any) => {
          const t = String(curr.time || curr.date);
          if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0 };
          acc[t].baseline += Number(curr.baseline || 0);
          acc[t].predicted += Number(curr.predicted || 0);
          return acc;
        }, {});

        const sparseData = Object.values(grouped).sort((a: any, b: any) => {
          return a.time.localeCompare(b.time);
        }) as TimePoint[];

        if (sparseData.length > 0) {
          return generateDenseData(sparseData, 2);
        }
      }

      // Quarter 3-Month Rollup
      const rows = (rawRows && rawRows.length > 0) ? rawRows : CHART_DATASETS[horizon];
      let stationFiltered = rows;
      if (station !== 'ALL') {
        const targetNorm = station.toLowerCase().replace(/[^a-z0-9]/g, '');
        stationFiltered = rows.filter((r: any) => {
          const nameNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return nameNorm === targetNorm;
        });
      }

      const grouped = stationFiltered.reduce((acc: any, curr: any) => {
        const t = String(curr.time);
        if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0 };
        acc[t].baseline += Number(curr.baseline || 0);
        acc[t].predicted += Number(curr.predicted || 0);
        return acc;
      }, {});

      const monthOrder = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const sparseData = Object.values(grouped).sort((a: any, b: any) => {
        return monthOrder.indexOf(a.time) - monthOrder.indexOf(b.time);
      }) as TimePoint[];

      return generateDenseData(sparseData, horizon);
    }

    // ── 3. 1 Year ($h=6): 12-Month, H1, or H2 ──
    if (horizon === 6) {
      const rows = (rawRows && rawRows.length > 0) ? rawRows : CHART_DATASETS[6];
      let stationFiltered = rows;
      if (station !== 'ALL') {
        const targetNorm = station.toLowerCase().replace(/[^a-z0-9]/g, '');
        stationFiltered = rows.filter((r: any) => {
          const nameNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          return nameNorm === targetNorm;
        });
      }

      const grouped = stationFiltered.reduce((acc: any, curr: any) => {
        const t = String(curr.time);
        if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0 };
        acc[t].baseline += Number(curr.baseline || 0);
        acc[t].predicted += Number(curr.predicted || 0);
        return acc;
      }, {});

      const monthOrder = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      let sparseData = Object.values(grouped).sort((a: any, b: any) => {
        return monthOrder.indexOf(a.time) - monthOrder.indexOf(b.time);
      }) as TimePoint[];

      if (filterVal === 'H1') {
        sparseData = sparseData.filter(d => ['January', 'February', 'March', 'April', 'May', 'June'].includes(d.time));
      } else if (filterVal === 'H2') {
        sparseData = sparseData.filter(d => ['July', 'August', 'September', 'October', 'November', 'December'].includes(d.time));
      }

      return generateDenseData(sparseData, 6);
    }

    return generateDenseData(CHART_DATASETS[horizon] || CHART_DATASETS[0], horizon);
  };

  // Instant Pre-Cache Initialization for 0ms Zero-Lag Slider Switching
  const cacheRef = useRef<Record<number, any[]>>({});

  // Ensure cache is populated on first mount
  if (Object.keys(cacheRef.current).length === 0) {
    for (let i = 0; i <= MAX_MARK_INDEX; i++) {
      cacheRef.current[i] = generateDenseData(CHART_DATASETS[i], i);
    }
  }

  const [activeData, setActiveData] = useState<any[]>(() => cacheRef.current[0] || generateDenseData(CHART_DATASETS[0], 0));

  // Recompute dataset whenever station, time window, hours, or sliderIndex changes
  useEffect(() => {
    if (rawDbRowsRef.current[sliderIndex] && rawDbRowsRef.current[sliderIndex].length > 0) {
      const processed = computeActiveDataset(
        rawDbRowsRef.current[sliderIndex],
        sliderIndex,
        selectedStation,
        timeFilter,
        startHour,
        endHour
      );
      setActiveData(processed);
    }
  }, [selectedStation, timeFilter, startHour, endHour, sliderIndex]);

  useEffect(() => {
    // Set auto-cropped zoom scale (3.5x baseline) for immediate curve divergence visibility
    setZoomFactor(3.5);

    const fetchData = async () => {
      let viewName = 'predictive_passenger_volume_forecast_24h';
      if (sliderIndex === 1) viewName = 'predictive_passenger_volume_forecast_1w';
      else if (sliderIndex >= 2 && sliderIndex <= 6) viewName = 'predictive_passenger_volume_forecast_1y';

      let query = supabase.schema('Analytics').from(viewName).select('*');

      const quarterMonthsMap: Record<number, number[]> = {
        2: [1, 2, 3],     // Q1: Jan, Feb, Mar
        3: [4, 5, 6],     // Q2: Apr, May, Jun
        4: [7, 8, 9],     // Q3: Jul, Aug, Sep
        5: [10, 11, 12],  // Q4: Oct, Nov, Dec
      };

      if (sliderIndex >= 2 && sliderIndex <= 5) {
        query = query.in('month_num', quarterMonthsMap[sliderIndex]);
      }

      // Simultaneously preload day-hourly baselines for 1W day drilldowns and monthly daily views
      const [mainRes, hourlyRes, monthDailyRes] = await Promise.all([
        query,
        supabase.schema('Analytics').from('hourly_threshold_baselines').select('*').eq('flow_type', 'entry'),
        supabase.schema('Analytics').from('predictive_passenger_volume_forecast_1m').select('*')
      ]);

      if (hourlyRes.data && hourlyRes.data.length > 0) {
        const dMap: Record<number, any[]> = {};
        hourlyRes.data.forEach((r: any) => {
          const dow = r.day_of_week;
          if (!dMap[dow]) dMap[dow] = [];
          dMap[dow].push(r);
        });
        dayHourlyDataRef.current = dMap;
      }

      if (monthDailyRes.data && monthDailyRes.data.length > 0) {
        const mMap: Record<number, any[]> = {};
        monthDailyRes.data.forEach((r: any) => {
          const dObj = new Date(r.date || r.time);
          const mNum = !isNaN(dObj.getMonth()) ? dObj.getMonth() + 1 : 1;
          if (!mMap[mNum]) mMap[mNum] = [];
          mMap[mNum].push(r);
        });
        monthDailyDataRef.current = mMap;
      }

      if (!mainRes.error && mainRes.data && mainRes.data.length > 0) {
        rawDbRowsRef.current[sliderIndex] = mainRes.data;
        const processed = computeActiveDataset(
          mainRes.data,
          sliderIndex,
          selectedStation,
          timeFilter,
          startHour,
          endHour
        );
        cacheRef.current[sliderIndex] = processed;
        setActiveData(processed);
      } else {
        const rawData = CHART_DATASETS[sliderIndex];
        const processed = generateDenseData(rawData, sliderIndex);
        cacheRef.current[sliderIndex] = processed;
        setActiveData(processed);
      }
    };

    fetchData();

    // Supabase Realtime subscription for automatic instant UI updates when database changes
    const channel = supabase
      .channel(`predictive-timeline-${sliderIndex}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'Analytics' },
        () => {
          fetchData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sliderIndex]);

  const activeTicks    = activeData.filter(d => d.tickLabel).map(d => d.time);
  const [yMin, yMax]   = Y_DOMAINS[sliderIndex];
  const refCap         = getDynamicRefCapacity(sliderIndex, selectedStation);
  // Horizons 0 (24h) and 1 (1w) strictly use REAL database/live-feed events only (never fallback to dummy arrays)
  const activeEvents   = (sliderIndex === 0 || sliderIndex === 1)
    ? (dbEventsMap[sliderIndex] || [])
    : (dbEventsMap[sliderIndex] && dbEventsMap[sliderIndex].length > 0)
      ? dbEventsMap[sliderIndex]
      : (KNOWN_EVENTS[sliderIndex] || []);

  /* ── Calculate Dynamic Y Domain based on Continuous Zoom Factor (1.0x - 10.0x) ── */
  const getYDomain = (): [number, number] => {
    if (activeData.length === 0) return [yMin, yMax];
    const allValues = activeData.flatMap(d => [d.baseline || 0, d.predicted || 0]).filter(v => v > 0);
    if (allValues.length === 0) return [yMin, yMax];

    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const delta  = Math.max(50, maxVal - minVal);

    if (zoomFactor <= 1.0) {
      return [0, Math.ceil(maxVal * 1.05)];
    }

    const zoomRatio = Math.min(1.0, (zoomFactor - 1.0) / 9.0);
    const tightMin  = Math.max(0, minVal - delta * 0.08);
    const tightMax  = Math.ceil(maxVal + delta * 0.08);

    const currentMin = Math.floor(tightMin * zoomRatio);
    const fullMax    = Math.ceil(maxVal * 1.05);
    const currentMax = Math.ceil(fullMax - (fullMax - tightMax) * zoomRatio);

    return [currentMin, currentMax];
  };

  /* ── Calculate Peak Headroom & Surge Metrics for Header ── */
  const peakPredicted = activeData.length > 0 ? Math.max(...activeData.map(d => d.predicted || 0)) : 0;
  const peakBaseline  = activeData.length > 0 ? Math.max(...activeData.map(d => d.baseline || 0)) : 0;
  const peakHeadroom  = refCap.value - peakPredicted;
  const isPeakBreach  = peakHeadroom < 0;

  const totalSurgeShift = peakPredicted - peakBaseline;
  const surgePercentShift = peakBaseline > 0 ? ((totalSurgeShift / peakBaseline) * 100).toFixed(1) : '0.0';
  const isSurgeActive = totalSurgeShift > 0;
  const isReductionActive = totalSurgeShift < 0;

  return (
    <div className="h-full bg-white rounded-lg border border-[#F2F2F2] p-6 flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.06)] predictive-dashboard-content passenger-volume-forecast-card">

      {/* ── Header ── */}
      <div className="mb-4 shrink-0">
        <div className="flex items-center gap-3 mb-2 flex-wrap">
          <TrendingUp className="w-5 h-5 text-black shrink-0" />
          <h2 className="text-[14px] text-[#4B0082] tracking-widest uppercase font-normal shrink-0">
            Passenger Volume Forecast
          </h2>

          {/* Dynamic Target Date Badge */}
          <div className="flex items-center gap-1.5 bg-purple-50/90 border border-purple-200/90 text-[#4B0082] px-2.5 py-1 rounded-md shadow-sm shrink-0">
            <Calendar className="w-3.5 h-3.5 text-[#4B0082] shrink-0" />
            <span className="text-[10px] font-bold tracking-tight">
              {getHorizonDateLabel(sliderIndex)}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2 flex-wrap">
            {/* Surge Condition Status Chip */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border shadow-sm ${
              isSurgeActive ? 'bg-amber-50 border-amber-200 text-amber-800' :
              isReductionActive ? 'bg-blue-50 border-blue-200 text-blue-800' :
              'bg-slate-50 border-slate-200 text-slate-600'
            }`}>
              <span className="w-1.5 h-1.5 rounded-full shrink-0 block" style={{
                backgroundColor: isSurgeActive ? '#F59E0B' : isReductionActive ? '#3B82F6' : '#94A3B8'
              }} />
              <span className="text-[10px] font-bold tracking-tight">
                {isSurgeActive ? `Surge Forecast (+${surgePercentShift}%)` :
                 isReductionActive ? `Volume Drop (${surgePercentShift}%)` :
                 'Normal Baseline (0% Shift)'}
              </span>
            </div>

            {/* Peak Headroom Chip */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border shadow-sm ${isPeakBreach ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
              <span className="text-[9px] font-bold text-gray-500 uppercase tracking-tighter">Peak Headroom:</span>
              <span className={`text-[10px] font-black ${isPeakBreach ? 'text-red-700' : 'text-green-700'}`}>
                {isPeakBreach ? '-' : '+'} {Math.abs(peakHeadroom).toLocaleString()} {isPeakBreach ? 'Breach' : 'Available'}
              </span>
            </div>

            {/* Continuous Y-Axis Focus Zoom Slider */}
            <div className="flex items-center gap-2 bg-purple-50/60 border border-purple-200/80 px-2.5 py-1 rounded-md shadow-sm">
              <ZoomIn className="w-3.5 h-3.5 text-[#4B0082] shrink-0" />
              <span className="text-[10px] font-bold text-[#4B0082] whitespace-nowrap">Y-Zoom:</span>
              <input
                type="range"
                min="1.0"
                max="10.0"
                step="0.5"
                value={zoomFactor}
                onChange={(e) => setZoomFactor(parseFloat(e.target.value))}
                className="w-20 accent-[#4B0082] cursor-pointer h-1.5 bg-purple-200 rounded-lg"
                title="Drag to zoom into volume curve deltas"
              />
              <span className="text-[10px] font-mono font-bold text-[#4B0082] min-w-[28px]">
                {zoomFactor.toFixed(1)}x
              </span>
            </div>

            {/* Expand View Button */}
            <button
              onClick={() => setIsExpandedModalOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold bg-[#4B0082] text-white hover:bg-[#3b0066] transition-colors shadow-sm cursor-pointer"
              title="Open Fullscreen Expanded View"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Expand View</span>
            </button>

            <span className="text-[10px] text-[#4B0082] bg-purple-50 border border-purple-200 rounded px-2 py-1 uppercase tracking-widest font-bold">
              {SLIDER_MARKS[sliderIndex]}
            </span>
          </div>
        </div>
        <p className="text-sm text-slate-600 ml-8">
          AI-powered predictions of passenger volume across multiple time horizons to anticipate capacity constraints.
        </p>
      </div>

      {/* ── Station & Granularity / Custom Range Control Bar ── */}
      <div className="mb-3 px-3 py-2 bg-gradient-to-r from-purple-50/70 via-slate-50 to-white border border-purple-100 rounded-lg flex items-center justify-between gap-3 flex-wrap shadow-xs">
        <div className="flex items-center gap-4 flex-wrap">
          {/* Station Filter Dropdown */}
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#4B0082] shrink-0" />
            <span className="text-[11px] font-bold text-slate-700">Station:</span>
            <select
              value={selectedStation}
              onChange={(e) => setSelectedStation(e.target.value)}
              className="bg-white border border-purple-200 hover:border-[#4B0082] rounded px-2 py-1 text-[11px] font-bold text-[#4B0082] focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer transition-colors"
            >
              {LRT2_STATIONS.map(st => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
          </div>

          <div className="h-4 w-px bg-purple-200/80 hidden sm:block" />

          {/* 24 Hours: Custom Start & End Hour Selectors + Presets */}
          {sliderIndex === 0 ? (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#4B0082] shrink-0" />
                <span className="text-[11px] font-bold text-slate-700">Hours:</span>
                <div className="flex items-center gap-1">
                  <select
                    value={startHour}
                    onChange={(e) => {
                      const newStart = e.target.value;
                      setStartHour(newStart);
                      if (parseInt(newStart.split(':')[0], 10) > parseInt(endHour.split(':')[0], 10)) {
                        setEndHour(newStart);
                      }
                    }}
                    className="bg-white border border-slate-300 hover:border-[#4B0082] rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer"
                  >
                    {LRT2_OPERATING_HOURS.map(h => (
                      <option key={`start-${h}`} value={h}>{h}</option>
                    ))}
                  </select>
                  <span className="text-[11px] font-bold text-slate-500">to</span>
                  <select
                    value={endHour}
                    onChange={(e) => {
                      const newEnd = e.target.value;
                      setEndHour(newEnd);
                      if (parseInt(newEnd.split(':')[0], 10) < parseInt(startHour.split(':')[0], 10)) {
                        setStartHour(newEnd);
                      }
                    }}
                    className="bg-white border border-slate-300 hover:border-[#4B0082] rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer"
                  >
                    {LRT2_OPERATING_HOURS.map(h => (
                      <option key={`end-${h}`} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center gap-1 ml-1">
                {[
                  { label: 'Full Day', start: '05:00', end: '22:00' },
                  { label: 'AM Peak', start: '06:00', end: '09:00' },
                  { label: 'Midday', start: '10:00', end: '15:00' },
                  { label: 'PM Peak', start: '16:00', end: '20:00' },
                  { label: 'Evening', start: '18:00', end: '22:00' },
                ].map(p => {
                  const isActive = startHour === p.start && endHour === p.end;
                  return (
                    <button
                      key={p.label}
                      onClick={() => { setStartHour(p.start); setEndHour(p.end); }}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#4B0082] text-white shadow-xs'
                          : 'bg-white border border-purple-200 text-[#4B0082] hover:bg-purple-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Multi-Horizon Granularity / Time Sub-window Focus Dropdown */
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#4B0082] shrink-0" />
              <span className="text-[11px] font-bold text-slate-700">Granularity / Focus:</span>
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value)}
                className="bg-white border border-slate-300 hover:border-slate-400 rounded px-2 py-1 text-[11px] font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer transition-colors"
              >
                {getGranularityOptions(sliderIndex).map(opt => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Dynamic Context Badge & Quick Reset */}
        <div className="flex items-center gap-2">
          {selectedStation !== 'ALL' && (
            <div className="flex items-center gap-1 bg-[#4B0082]/10 border border-[#4B0082]/20 text-[#4B0082] px-2 py-0.5 rounded-md text-[10.5px] font-bold">
              <span>Station: {LRT2_STATIONS.find(s => s.id === selectedStation)?.name}</span>
              <button
                onClick={() => setSelectedStation('ALL')}
                className="hover:text-red-600 font-black text-xs ml-1 cursor-pointer transition-colors"
                title="Reset to All Stations"
              >
                ×
              </button>
            </div>
          )}

          {sliderIndex === 0 && (startHour !== '05:00' || endHour !== '22:00') && (
            <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 px-2 py-0.5 rounded-md text-[10.5px] font-bold">
              <span>Window: {startHour} – {endHour}</span>
              <button
                onClick={() => { setStartHour('05:00'); setEndHour('22:00'); }}
                className="hover:text-red-600 font-black text-xs ml-1 cursor-pointer transition-colors"
                title="Reset to Full Day"
              >
                ×
              </button>
            </div>
          )}

          {sliderIndex > 0 && timeFilter !== 'ALL' && (
            <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 px-2 py-0.5 rounded-md text-[10.5px] font-bold">
              <span>Focus: {getGranularityOptions(sliderIndex).find(o => o.id === timeFilter)?.label}</span>
              <button
                onClick={() => setTimeFilter('ALL')}
                className="hover:text-red-600 font-black text-xs ml-1 cursor-pointer transition-colors"
                title="Reset to Full Horizon"
              >
                ×
              </button>
            </div>
          )}

          {(selectedStation !== 'ALL' || (sliderIndex === 0 && (startHour !== '05:00' || endHour !== '22:00')) || (sliderIndex > 0 && timeFilter !== 'ALL')) && (
            <button
              onClick={() => {
                setSelectedStation('ALL');
                setTimeFilter('ALL');
                setStartHour('05:00');
                setEndHour('22:00');
              }}
              className="flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-[#4B0082] px-1.5 py-0.5 rounded hover:bg-purple-50 transition-colors cursor-pointer"
              title="Reset all filters"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Chart area ── */}
      <div className="relative w-full" style={{ height: '280px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            key={`chart-${sliderIndex}-${zoomFactor}`}
            data={activeData}
            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
          >
            <defs key="defs">
              <linearGradient id="baselineGradient-unique" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={HISTORICAL_FILL} stopOpacity={0.25} />
                <stop offset="95%" stopColor={HISTORICAL_FILL} stopOpacity={0}    />
              </linearGradient>
              <linearGradient id="predictedGradient-unique" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#4B0082" stopOpacity={0.32} />
                <stop offset="95%" stopColor="#4B0082" stopOpacity={0}    />
              </linearGradient>
            </defs>

            <CartesianGrid key="grid" strokeDasharray="3 3" stroke="#e5e7eb" />

            <XAxis
              key="x-axis"
              dataKey="time"
              stroke="#6b7280"
              style={{ fontSize: '12px', fontFamily: 'system-ui, -apple-system, sans-serif' }}
              ticks={activeTicks}
              tickFormatter={(val: string) => {
                 const d = activeData.find(dt => dt.time === val);
                 return d?.tickLabel || val;
              }}
              interval="preserveStartEnd"
            />

            <YAxis
              key={`y-axis-${sliderIndex}-${zoomFactor}`}
              stroke="#6b7280"
              style={{ fontSize: '12px', fontFamily: 'system-ui, -apple-system, sans-serif' }}
              domain={getYDomain()}
              allowDataOverflow={true}
              tickCount={8}
              tickFormatter={(v: number) =>
                v >= 1_000_000
                  ? `${(v / 1_000_000).toFixed(2)}M`
                  : v >= 1_000
                  ? `${(v / 1_000).toFixed(0)}k`
                  : String(v)
              }
            />

            <Tooltip 
              key="tooltip" 
              content={<CustomTooltip maxCapacity={refCap.value} />} 
              cursor={{ stroke: '#4B0082', strokeWidth: 1.5, strokeDasharray: '4 4' }} 
            />

            <Legend 
              key="legend" 
              content={<CustomLegend />} 
              payload={[
                { value: 'Predicted Volume', color: '#4B0082' },
                { value: 'Historical Average', color: HISTORICAL_COLOR },
                { value: `Capacity Ref: ${refCap.label}`, color: '#ef4444' }
              ]}
            />

            {/* Capacity Reference Line */}
            {REF_CAPACITIES[sliderIndex] && (
              <ReferenceLine
                key={`ref-cap-${sliderIndex}`}
                y={REF_CAPACITIES[sliderIndex].value}
                stroke="#ef4444"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                ifOverflow="extendDomain"
              />
            )}

            {/* Historical Average — soft muted slate (dashed) */}
            <Area
              key="area-baseline"
              type="monotone"
              dataKey="baseline"
              stroke={HISTORICAL_COLOR}
              strokeWidth={2}
              strokeDasharray="5 4"
              fill="url(#baselineGradient-unique)"
              name="Historical Average"
              isAnimationActive={false}
            />

            {/* Predicted Volume — deep purple */}
            <Area
              key="area-predicted"
              type="monotone"
              dataKey="predicted"
              stroke="#4B0082"
              strokeWidth={3}
              fill="url(#predictedGradient-unique)"
              name="Predicted Volume"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>

        {/* Simulation marker overlay */}
        {simulationTime && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-none">
            <div className="flex flex-col items-center">
              <div className="h-8 w-px bg-[#4B0082] border-dashed border-l-2 border-[#4B0082]" />
              <span className="text-xs text-[#4B0082] font-medium bg-white/90 px-2 py-1 rounded border border-purple-200 shadow-sm mt-1">
                Simulated Event
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Notable Events ── */}
      <div className="mt-3 shrink-0 notable-events-container">
        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2">
          Notable Events:
        </p>
        <div className="flex flex-wrap gap-2 items-center">
          {activeEvents.length > 0 ? (
            activeEvents.map((item: any, index: number) => {
              // 24 Hours (sliderIndex === 0) must NEVER display a time prefix
              const displayTime = sliderIndex !== 0 && item.time && item.time.trim().length > 0;
              const sourceList = Array.isArray(item.sources) && item.sources.length > 0 
                ? item.sources.join(' / ') 
                : item.source || 'Scraped Event Source';
              const isMultiSource = Array.isArray(item.sources) && item.sources.length > 1;

              return (
                <div
                  key={`event-${sliderIndex}-${index}`}
                  title={`Sources: ${sourceList}`}
                  className="bg-[#EAE4F2] border border-[#D5C7E8] hover:border-[#4B0082] rounded-md px-2.5 py-1 flex items-center gap-1.5 shadow-sm transition-all cursor-help group relative"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#4B0082] shrink-0" />
                  <span className="text-[11px] text-[#4B0082] font-semibold tracking-tight">
                    {displayTime ? `${item.time}: ${item.event}` : item.event}
                  </span>

                  {/* Styled Hover Popover displaying Consolidated Sources with full multi-line readability */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex flex-col items-center z-40 pointer-events-none">
                    <div className="bg-slate-900/95 backdrop-blur-md text-white text-[11px] p-3 rounded-lg shadow-xl border border-slate-700/80 w-64 sm:w-72">
                      <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800">
                        <span className="text-purple-300 font-bold text-[10px] uppercase tracking-wider">
                          Reporting Source{isMultiSource ? 's' : ''} ({(Array.isArray(item.sources) ? item.sources : [sourceList]).length}):
                        </span>
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto hide-scrollbar">
                        {(Array.isArray(item.sources) && item.sources.length > 0 ? item.sources : [sourceList]).map((src: string, sIdx: number) => (
                          <div key={sIdx} className="flex items-start gap-1.5 text-slate-200 text-[10.5px] leading-tight">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-400 shrink-0 mt-1" />
                            <span className="font-medium break-words">{src}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="w-2.5 h-2.5 bg-slate-900/95 rotate-45 -mt-1 border-r border-b border-slate-700"></div>
                  </div>
                </div>
              );
            })
          ) : (
            <span className="text-xs text-slate-400 italic">No high-impact events recorded for this period.</span>
          )}
        </div>
      </div>

      {/* ── Timeline Toggle ── */}
      <div className="mt-5 pt-4 border-t border-[#F2F2F2] shrink-0">
        <div className="relative pt-2 pb-2">
          {/* Track background */}
          <div className="absolute top-4 left-[2%] right-[2%] h-px bg-gray-200" />
          
                    <div 
            className="relative w-full h-14 cursor-pointer select-none touch-none px-[2%] group"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              const startX = rect.left + (rect.width * 0.02);
              const width = rect.width * 0.96;
              const x = Math.max(0, Math.min(e.clientX - startX, width));
              const nextIndex = Math.round((x / width) * (SLIDER_MARKS.length - 1));
              if (nextIndex !== sliderIndex) {
                setTimeFilter('ALL');
                setSliderIndex(nextIndex);
              }
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 && e.currentTarget.hasPointerCapture(e.pointerId)) {
                const rect = e.currentTarget.getBoundingClientRect();
                const startX = rect.left + (rect.width * 0.02);
                const width = rect.width * 0.96;
                const x = Math.max(0, Math.min(e.clientX - startX, width));
                const nextIndex = Math.round((x / width) * (SLIDER_MARKS.length - 1));
                if (nextIndex !== sliderIndex) {
                  setTimeFilter('ALL');
                  setSliderIndex(nextIndex);
                }
              }
            }}
          >
            <div className="relative w-full h-full">
              {/* Animated Active Track Fill */}
              <div 
                className="absolute top-[8px] left-0 h-[1.5px] bg-[#4B0082] transition-all duration-300 ease-out z-0 -translate-y-1/2"
                style={{ width: `${sliderIndex * (100 / (SLIDER_MARKS.length - 1))}%` }}
              />

              {/* Marks and Labels */}
              {SLIDER_MARKS.map((mark, i) => {
                const isActive = i === sliderIndex;
                const percent = i * (100 / (SLIDER_MARKS.length - 1));
                return (
                  <div 
                    key={`${mark}-${i}`}
                    className="absolute top-0 flex flex-col items-center justify-start w-20 -ml-10"
                    style={{ left: `${percent}%` }}
                  >
                    <div className="h-4 flex items-center justify-center relative w-full">
                      {/* The tick mark */}
                      <div className={`w-[1.5px] h-2 transition-colors z-0 ${i <= sliderIndex ? 'bg-[#4B0082]' : 'bg-gray-300 group-hover:bg-gray-400'}`} />
                      
                      {/* The draggable handle overlay */}
                      <div 
                        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out z-10 ${isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0 pointer-events-none'}`}
                      >
                        <div className="w-4 h-4 rounded-full border-2 border-[#4B0082] flex items-center justify-center bg-white shadow-md cursor-grab active:cursor-grabbing">
                          <div className="w-1.5 h-1.5 bg-[#4B0082] rounded-full" />
                        </div>
                      </div>
                    </div>
                    
                    <span
                      className={`text-[10px] font-bold tracking-wide mt-1 px-1.5 py-0.5 rounded-md transition-colors cursor-pointer select-none ${
                        isActive 
                          ? 'text-[#4B0082] bg-purple-50/50' 
                          : i < sliderIndex 
                            ? 'text-gray-500 hover:text-gray-700' 
                            : 'text-gray-400 hover:text-gray-600'
                      }`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setTimeFilter('ALL');
                        setSliderIndex(i);
                      }}
                    >
                      <span className="hidden xl:inline">{mark}</span>
                      <span className="xl:hidden">{SLIDER_MARKS_SHORT[i]}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── Expanded Fullscreen Modal ── */}
      {isExpandedModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-6 font-['Inter']">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-6xl max-h-[90vh] flex flex-col p-6 shadow-2xl overflow-hidden relative">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-4 shrink-0">
              <div className="flex items-center gap-3">
                <TrendingUp className="w-6 h-6 text-[#4B0082]" />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-gray-900">Expanded Passenger Volume Forecast</h3>
                    <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200 text-[#4B0082] px-2.5 py-0.5 rounded-md shadow-sm">
                      <Calendar className="w-3.5 h-3.5 text-[#4B0082]" />
                      <span className="text-xs font-bold">{getHorizonDateLabel(sliderIndex)}</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">High-resolution baseline vs. predicted volume inspection ({SLIDER_MARKS[sliderIndex]})</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 px-3 py-1.5 rounded-lg shadow-sm">
                  <ZoomIn className="w-4 h-4 text-[#4B0082]" />
                  <span className="text-xs font-bold text-[#4B0082]">Y-Zoom Scale:</span>
                  <input
                    type="range"
                    min="1.0"
                    max="10.0"
                    step="0.5"
                    value={zoomFactor}
                    onChange={(e) => setZoomFactor(parseFloat(e.target.value))}
                    className="w-28 accent-[#4B0082] cursor-pointer h-1.5 bg-purple-200 rounded-lg"
                    title="Drag to zoom into volume curve deltas"
                  />
                  <span className="text-xs font-mono font-bold text-[#4B0082] min-w-[32px]">
                    {zoomFactor.toFixed(1)}x
                  </span>
                </div>

                <button
                  onClick={() => setIsExpandedModalOpen(false)}
                  className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors cursor-pointer"
                  title="Close Expanded View"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Control Bar */}
            <div className="mb-3 px-3 py-2 bg-gradient-to-r from-purple-50/80 via-slate-50 to-white border border-purple-100 rounded-lg flex items-center justify-between gap-3 flex-wrap shrink-0">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#4B0082]" />
                  <span className="text-xs font-bold text-slate-700">Station:</span>
                  <select
                    value={selectedStation}
                    onChange={(e) => setSelectedStation(e.target.value)}
                    className="bg-white border border-purple-200 hover:border-[#4B0082] rounded px-2 py-1 text-xs font-bold text-[#4B0082] focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer"
                  >
                    {LRT2_STATIONS.map(st => (
                      <option key={st.id} value={st.id}>{st.name}</option>
                    ))}
                  </select>
                </div>

                <div className="h-4 w-px bg-purple-200 hidden sm:block" />

                {sliderIndex === 0 ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#4B0082]" />
                      <span className="text-xs font-bold text-slate-700">Hours:</span>
                      <div className="flex items-center gap-1">
                        <select
                          value={startHour}
                          onChange={(e) => {
                            const newStart = e.target.value;
                            setStartHour(newStart);
                            if (parseInt(newStart.split(':')[0], 10) > parseInt(endHour.split(':')[0], 10)) {
                              setEndHour(newStart);
                            }
                          }}
                          className="bg-white border border-slate-300 hover:border-[#4B0082] rounded px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer"
                        >
                          {LRT2_OPERATING_HOURS.map(h => (
                            <option key={`modal-start-${h}`} value={h}>{h}</option>
                          ))}
                        </select>
                        <span className="text-xs font-bold text-slate-500">to</span>
                        <select
                          value={endHour}
                          onChange={(e) => {
                            const newEnd = e.target.value;
                            setEndHour(newEnd);
                            if (parseInt(newEnd.split(':')[0], 10) < parseInt(startHour.split(':')[0], 10)) {
                              setStartHour(newEnd);
                            }
                          }}
                          className="bg-white border border-slate-300 hover:border-[#4B0082] rounded px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer"
                        >
                          {LRT2_OPERATING_HOURS.map(h => (
                            <option key={`modal-end-${h}`} value={h}>{h}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 ml-1">
                      {[
                        { label: 'Full Day', start: '05:00', end: '22:00' },
                        { label: 'AM Peak', start: '06:00', end: '09:00' },
                        { label: 'Midday', start: '10:00', end: '15:00' },
                        { label: 'PM Peak', start: '16:00', end: '20:00' },
                        { label: 'Evening', start: '18:00', end: '22:00' },
                      ].map(p => {
                        const isActive = startHour === p.start && endHour === p.end;
                        return (
                          <button
                            key={`modal-${p.label}`}
                            onClick={() => { setStartHour(p.start); setEndHour(p.end); }}
                            className={`px-2 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                              isActive
                                ? 'bg-[#4B0082] text-white shadow-xs'
                                : 'bg-white border border-purple-200 text-[#4B0082] hover:bg-purple-50'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#4B0082]" />
                    <span className="text-xs font-bold text-slate-700">Granularity / Focus:</span>
                    <select
                      value={timeFilter}
                      onChange={(e) => setTimeFilter(e.target.value)}
                      className="bg-white border border-slate-300 hover:border-slate-400 rounded px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] shadow-xs cursor-pointer"
                    >
                      {getGranularityOptions(sliderIndex).map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Dynamic Capacity Reference Tag */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                  {refCap.label}
                </span>
              </div>
            </div>

            {/* Modal High-Resolution Chart */}
            <div className="flex-1 min-h-0 w-full relative">
              <ResponsiveContainer width="100%" height={450}>
                <AreaChart
                  key={`chart-expanded-${sliderIndex}-${zoomFactor}`}
                  data={activeData}
                  margin={{ top: 20, right: 30, left: 10, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="baselineGradient-modal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor={HISTORICAL_FILL} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={HISTORICAL_FILL} stopOpacity={0}   />
                    </linearGradient>
                    <linearGradient id="predictedGradient-modal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#4B0082" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4B0082" stopOpacity={0}    />
                    </linearGradient>
                  </defs>

                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />

                  <XAxis
                    dataKey="time"
                    stroke="#6b7280"
                    style={{ fontSize: '12px' }}
                    ticks={activeTicks}
                    tickFormatter={(val: string) => {
                       const d = activeData.find(dt => dt.time === val);
                       return d?.tickLabel || val;
                    }}
                    interval="preserveStartEnd"
                  />

                  <YAxis
                    key={`y-axis-modal-${sliderIndex}-${zoomFactor}`}
                    stroke="#6b7280"
                    style={{ fontSize: '12px' }}
                    domain={getYDomain()}
                    allowDataOverflow={true}
                    tickCount={10}
                    tickFormatter={(v: number) =>
                      v >= 1_000_000
                        ? `${(v / 1_000_000).toFixed(2)}M`
                        : v >= 1_000
                        ? `${(v / 1_000).toFixed(0)}k`
                        : String(v)
                    }
                  />

                  <Tooltip content={<CustomTooltip maxCapacity={refCap.value} />} cursor={{ stroke: '#4B0082', strokeWidth: 1.5, strokeDasharray: '4 4' }} />

                  <Legend
                    content={<CustomLegend />}
                    payload={[
                      { value: 'Predicted Volume', color: '#4B0082' },
                      { value: 'Historical Average', color: HISTORICAL_COLOR },
                      { value: `Capacity Ref: ${refCap.label}`, color: '#ef4444' }
                    ]}
                  />

                  {REF_CAPACITIES[sliderIndex] && (
                    <ReferenceLine
                      y={REF_CAPACITIES[sliderIndex].value}
                      stroke="#ef4444"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      ifOverflow="extendDomain"
                    />
                  )}

                  <Area
                    type="monotone"
                    dataKey="baseline"
                    stroke={HISTORICAL_COLOR}
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    fill="url(#baselineGradient-modal)"
                    name="Historical Average"
                    isAnimationActive={false}
                  />

                  <Area
                    type="monotone"
                    dataKey="predicted"
                    stroke="#4B0082"
                    strokeWidth={3}
                    fill="url(#predictedGradient-modal)"
                    name="Predicted Volume"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}