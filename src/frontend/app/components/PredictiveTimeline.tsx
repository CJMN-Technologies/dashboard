import { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import { createPortal } from 'react-dom';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Area, AreaChart, ReferenceLine,
} from 'recharts';
import { Calendar, TrendingUp, Maximize2, ZoomIn, ZoomOut, X, MapPin, Clock, Filter, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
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
export const getDynamicRefCapacity = (horizon: number, stationId: string, filterVal: string = 'ALL') => {
  const isHourly = horizon === 0 || (horizon === 1 && filterVal.startsWith('DRILL_'));
  const isDaily = (horizon === 1 && !filterVal.startsWith('DRILL_')) || filterVal.startsWith('MONTH_');
  const st = LRT2_STATIONS.find(s => s.id === stationId) || LRT2_STATIONS[0];

  if (isHourly) {
    return stationId === 'ALL'
      ? { value: 24000, label: 'Hourly Capacity (24,000/hr)' }
      : { value: st.capacityHour, label: `${st.name} Platform Limit (${st.capacityHour.toLocaleString()}/hr)` };
  }
  if (isDaily) {
    return stationId === 'ALL'
      ? { value: 250000, label: 'Daily Capacity (250,000/day)' }
      : { value: st.capacityDay, label: `${st.name} Daily Limit (${st.capacityDay.toLocaleString()}/day)` };
  }
  return stationId === 'ALL'
    ? { value: 7200000, label: 'Monthly Capacity (7.2M/mo)' }
    : { value: st.capacityMonth, label: `${st.name} Monthly Limit (${(st.capacityMonth / 1000000).toFixed(1)}M/mo)` };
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



/* ── Custom tooltip (Memoized for high-FPS hover performance) ── */
const CustomTooltip = memo(function CustomTooltip({ active, payload, label, maxCapacity }: any) {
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
        pointerEvents: 'none',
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
});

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
  const [expandedZoomFactor, setExpandedZoomFactor] = useState<number>(1.0);
  const [expandedYOffset, setExpandedYOffset] = useState<number>(0);
  const [isExpandedModalOpen, setIsExpandedModalOpen] = useState<boolean>(false);
  const [modalMounted, setModalMounted] = useState<boolean>(false);
  const [dbEventsMap, setDbEventsMap] = useState<Record<number, { time?: string; event: string; sources: string[] }[]>>({});
  const [selectedStation, setSelectedStation] = useState<string>('ALL');
  const [timeFilter, setTimeFilter] = useState<string>('ALL');
  const [startHour, setStartHour] = useState<string>('05:00');
  const [endHour, setEndHour] = useState<string>('22:00');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const mainChartRef = useRef<HTMLDivElement>(null);
  const modalChartRef = useRef<HTMLDivElement>(null);

  // Cache raw database rows per horizon for 0ms instantaneous station & granularity filtering
  const rawDbRowsRef = useRef<Record<number, any[]>>({});
  const dayHourlyDataRef = useRef<Record<number, any[]>>({});
  const monthDailyDataRef = useRef<Record<number, any[]>>({});

  const fetchDbEvents = useCallback(async () => {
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

        // Generic category names and low notices that should NEVER be shown as an event's name
        const isGenericCategoryName = (name: string) => {
          if (!name) return true;
          const t = name.trim().toLowerCase();
          return (
            t === 'class suspension / holiday' ||
            t === 'regular class day' ||
            t === 'advisory notice' ||
            t === 'event notice' ||
            t.includes('advisory notice') ||
            t.startsWith('[fallback]') ||
            t.includes('photoshoot') ||
            t.includes('pictorial') ||
            t.includes('tor photo') ||
            t.includes('toga fitting') ||
            t.includes('yearbook') ||
            t.includes('relans')
          );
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
              // Reject generic category names and placeholders
              if (isGenericCategoryName(eventTitle)) {
                return;
              }
              // 24 Hours (h=0) and 1 Week (h=1) must NOT show weather events
              if ((h === 0 || h === 1) && isWeatherEvent(row)) {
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
        }

        // 2. Sync active live event feed into Horizon 0 (24h) and Horizon 1 (1w) - ONLY Warning & Critical events
        let liveEvents: { event: string; source: string; source_type?: string }[] = [];

        if (liveFeedRes.data) {
          liveFeedRes.data
            .filter((item: any) => {
              if (item.source === 'Ground Control System' || item.is_cancelled) return false;
              const urg = item.urgency?.toLowerCase();
              if (urg === 'resolved') return false;
              if (isGenericCategoryName(item.message)) return false;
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
    }, []);

  useEffect(() => {
    fetchDbEvents();

    // Standing Realtime subscription for external events and GCS incidents
    const channel = supabase
      .channel('predictive_timeline_events_sync')
      .on('postgres_changes', { event: '*', schema: 'external', table: 'events_consolidated' }, () => {
        fetchDbEvents();
      })
      .on('postgres_changes', { event: '*', schema: 'gcs', table: 'incidents' }, () => {
        fetchDbEvents();
      })
      .subscribe();

    const interval = setInterval(fetchDbEvents, 15000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [fetchDbEvents]);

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

      // Ensure terminal 22:00 operational hour is present if selected in window
      if (maxH >= 22 && !grouped['22:00']) {
        const b21 = grouped['21:00']?.baseline || 0;
        const p21 = grouped['21:00']?.predicted || 0;
        grouped['22:00'] = {
          time: '22:00',
          baseline: Math.round(b21 * 0.45),
          predicted: Math.round(p21 * 0.45)
        };
      }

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

        // For hourly_threshold_baselines rows: median_volume = historical average (baseline),
        // there is no 'predicted' column — use median_volume × 1.05 as a conservative forward estimate
        const grouped = filteredDayRows.reduce((acc: any, curr: any) => {
          const t = String(curr.hour_period || curr.time);
          if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0 };
          const medVol = Number(curr.median_volume || curr.baseline || 0);
          acc[t].baseline += medVol;
          // Use actual predicted if available, else project as 105% of median baseline
          const predVal = (curr.predicted !== undefined && curr.predicted !== null && !isNaN(Number(curr.predicted)))
            ? Number(curr.predicted)
            : Math.round(medVol * 1.05);
          acc[t].predicted += predVal;
          return acc;
        }, {});

        // Ensure 22:00 is present if it falls in the operating window
        if (!grouped['22:00']) {
          const v21 = (grouped['21:00'] as any);
          if (v21) {
            grouped['22:00'] = {
              time: '22:00',
              baseline: Math.round(v21.baseline * 0.45),
              predicted: Math.round(v21.predicted * 0.45),
            };
          }
        }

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

    // ── 2. Quarters 1–4 ($h=2..5): 3-Month Overview or Specific Month Daily Breakdown ──
    if (horizon >= 2 && horizon <= 5) {
      if (filterVal.startsWith('MONTH_')) {
        const quarterMonthsMap: Record<number, number[]> = {
          2: [1, 2, 3],     // Q1: Jan, Feb, Mar
          3: [4, 5, 6],     // Q2: Apr, May, Jun
          4: [7, 8, 9],     // Q3: Jul, Aug, Sep
          5: [10, 11, 12]   // Q4: Oct, Nov, Dec
        };
        const mIdx = parseInt(filterVal.replace('MONTH_', ''), 10) - 1;
        const targetMonthNum = quarterMonthsMap[horizon]?.[mIdx] || (horizon - 2) * 3 + 1;
        const dailyRows = monthDailyDataRef.current[targetMonthNum] || [];

        let filteredDaily = dailyRows;
        if (station !== 'ALL') {
          const targetNorm = station.toLowerCase().replace(/[^a-z0-9]/g, '');
          filteredDaily = dailyRows.filter((r: any) => {
            const nameNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return nameNorm === targetNorm;
          });
        }

        // Group by day of month / date (time_label e.g. "Jan 01", "Jan 02", etc.)
        const monthShortNames = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const mName = monthShortNames[targetMonthNum] || '';

        const grouped = filteredDaily.reduce((acc: any, curr: any) => {
          const dayInt = Number(curr.day);
          const dayNum = String(dayInt).padStart(2, '0');
          const t = `${mName} ${dayNum}`;

          if (!acc[t]) acc[t] = { time: t, baseline: 0, predicted: 0, dayInt };
          acc[t].baseline += Number(curr.baseline || 0);
          acc[t].predicted += Number(curr.predicted || 0);
          return acc;
        }, {});

        const sparseData = Object.values(grouped).sort((a: any, b: any) => {
          return (a.dayInt || 0) - (b.dayInt || 0);
        }) as TimePoint[];

        if (sparseData.length > 0) {
          return generateDenseData(sparseData, horizon);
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

  // Ref tracking latest UI filters to prevent stale closure race conditions during background sync
  const activeFiltersRef = useRef({
    sliderIndex,
    selectedStation,
    timeFilter,
    startHour,
    endHour,
  });

  useEffect(() => {
    activeFiltersRef.current = {
      sliderIndex,
      selectedStation,
      timeFilter,
      startHour,
      endHour,
    };
  }, [sliderIndex, selectedStation, timeFilter, startHour, endHour]);

  // Instantaneous 0ms In-Memory Recomputation on any filter change (Zero Network Latency)
  useEffect(() => {
    const horizonData = rawDbRowsRef.current[sliderIndex] || CHART_DATASETS[sliderIndex];
    const processed = computeActiveDataset(
      horizonData,
      sliderIndex,
      selectedStation,
      timeFilter,
      startHour,
      endHour
    );
    setActiveData(processed);
  }, [selectedStation, timeFilter, startHour, endHour, sliderIndex]);

  useEffect(() => {
    setExpandedZoomFactor(1.0);
    setExpandedYOffset(0);
  }, [sliderIndex, selectedStation, timeFilter]);

  // Stable preloader / background synchronization routine (Decoupled from UI filter re-renders)
  const fetchAllForecastData = useCallback(async () => {
    try {
      // Stage 1: Load Macro Horizons (24h, 1w, 1y) and 7-day Hourly Baselines in parallel
      const dowPromises = [1, 2, 3, 4, 5, 6, 7].map(dow =>
        supabase.schema('Analytics').from('hourly_threshold_baselines')
          .select('*')
          .eq('day_of_week', dow)
      );

      const [h24Settled, h1wSettled, h1ySettled, ...dowSettledList] = await Promise.allSettled([
        supabase.schema('Analytics').from('predictive_passenger_volume_forecast_24h').select('*').limit(5000),
        supabase.schema('Analytics').from('predictive_passenger_volume_forecast_1w').select('*').limit(5000),
        supabase.schema('Analytics').from('predictive_passenger_volume_forecast_1y').select('*').limit(5000),
        ...dowPromises
      ]);

      if (h24Settled.status === 'fulfilled' && h24Settled.value.data && h24Settled.value.data.length > 0) {
        rawDbRowsRef.current[0] = h24Settled.value.data;
      }
      if (h1wSettled.status === 'fulfilled' && h1wSettled.value.data && h1wSettled.value.data.length > 0) {
        rawDbRowsRef.current[1] = h1wSettled.value.data;
      }
      if (h1ySettled.status === 'fulfilled' && h1ySettled.value.data && h1ySettled.value.data.length > 0) {
        const h1yData = h1ySettled.value.data;
        rawDbRowsRef.current[2] = h1yData.filter((r: any) => [1, 2, 3].includes(Number(r.month_num)));
        rawDbRowsRef.current[3] = h1yData.filter((r: any) => [4, 5, 6].includes(Number(r.month_num)));
        rawDbRowsRef.current[4] = h1yData.filter((r: any) => [7, 8, 9].includes(Number(r.month_num)));
        rawDbRowsRef.current[5] = h1yData.filter((r: any) => [10, 11, 12].includes(Number(r.month_num)));
        rawDbRowsRef.current[6] = h1yData;
      }

      // Populate dayHourlyDataRef for all 7 days without PostgREST 1000-row truncation
      const dMap: Record<number, any[]> = {};
      dowSettledList.forEach((settledRes, idx) => {
        const dow = idx + 1;
        if (settledRes.status === 'fulfilled' && settledRes.value.data && settledRes.value.data.length > 0) {
          dMap[dow] = settledRes.value.data;
        }
      });
      dayHourlyDataRef.current = dMap;

      // Read current filter state from ref to avoid stale closure race conditions
      const {
        sliderIndex: curHorizon,
        selectedStation: curStation,
        timeFilter: curFilter,
        startHour: curStart,
        endHour: curEnd,
      } = activeFiltersRef.current;

      const currentData = rawDbRowsRef.current[curHorizon] || CHART_DATASETS[curHorizon];
      const processed = computeActiveDataset(
        currentData,
        curHorizon,
        curStation,
        curFilter,
        curStart,
        curEnd
      );
      setActiveData(processed);

      // Stage 2: Load Monthly Daily Breakdowns in parallel (Months 1..12)
      const dailyPromises = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(mNum =>
        supabase.schema('Analytics').from('predictive_passenger_volume_forecast_daily')
          .select('*')
          .eq('month', mNum)
          .limit(1000)
      );

      const dailyResults = await Promise.allSettled(dailyPromises);
      const mMap: Record<number, any[]> = {};
      dailyResults.forEach((res, idx) => {
        const mNum = idx + 1;
        if (res.status === 'fulfilled' && res.value.data && res.value.data.length > 0) {
          mMap[mNum] = res.value.data;
        }
      });
      monthDailyDataRef.current = mMap;

      // If user is currently viewing a daily breakdown filter, refresh with newly fetched daily rows
      const latestFilters = activeFiltersRef.current;
      if (latestFilters.timeFilter.startsWith('MONTH_') || latestFilters.timeFilter.startsWith('DRILL_')) {
        const updated = computeActiveDataset(
          rawDbRowsRef.current[latestFilters.sliderIndex] || CHART_DATASETS[latestFilters.sliderIndex],
          latestFilters.sliderIndex,
          latestFilters.selectedStation,
          latestFilters.timeFilter,
          latestFilters.startHour,
          latestFilters.endHour
        );
        setActiveData(updated);
      }
    } catch (err) {
      console.error('Error preloading forecast dataset:', err);
    }
  }, []);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await Promise.allSettled([fetchAllForecastData(), fetchDbEvents()]);
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // One-time Consolidated Boot Pre-loader & Standing Multi-Schema Realtime Listener
  useEffect(() => {
    fetchAllForecastData();

    // Standing Realtime listener across Analytics, external, and gcs schemas with debounced silent refresh
    let debounceTimer: NodeJS.Timeout | null = null;
    const debouncedRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        fetchAllForecastData();
        fetchDbEvents();
      }, 500);
    };

    const realtimeChannel = supabase
      .channel('predictive_forecast_multi_schema_sync')
      .on('postgres_changes', { event: '*', schema: 'Analytics' }, debouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'external' }, debouncedRefresh)
      .on('postgres_changes', { event: '*', schema: 'gcs' }, debouncedRefresh)
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(realtimeChannel);
    };
  }, [fetchAllForecastData, fetchDbEvents]);

  const activeTicks    = useMemo(() => activeData.filter(d => d.tickLabel).map(d => d.time), [activeData]);
  const tickLabelMap   = useMemo(() => {
    const map = new Map<string, string>();
    activeData.forEach(d => {
      if (d.tickLabel) map.set(d.time, d.tickLabel);
    });
    return map;
  }, [activeData]);
  const [yMin, yMax]   = Y_DOMAINS[sliderIndex];
  const refCap         = getDynamicRefCapacity(sliderIndex, selectedStation, timeFilter);
  // Notable Events across ALL horizons strictly use REAL database events only (zero hardcoded fallback)
  const activeEvents   = dbEventsMap[sliderIndex] || [];

  /* ── Optimal Fitting Max Y-Value (Accentuates Natural Curves Without Compression) ── */
  const fullCeiling = useMemo(() => {
    if (activeData.length === 0) return yMax;
    const allValues = activeData.flatMap(d => [d.baseline || 0, d.predicted || 0]).filter(v => v > 0);
    if (allValues.length === 0) return yMax;

    const maxDataVal = Math.max(...allValues);
    const capVal = refCap?.value || 0;

    // If capacity line is within reasonable proximity of data (< 1.35x), include it with padding.
    // Otherwise, scale strictly to the data peak with 15% headroom so the curve fills 85% of chart height.
    const effectivePeak = (capVal > 0 && capVal <= maxDataVal * 1.35)
      ? Math.max(maxDataVal, capVal)
      : maxDataVal;

    const target = effectivePeak * 1.15;
    if (target <= 1000) return Math.ceil(target / 100) * 100;
    if (target <= 5000) return Math.ceil(target / 250) * 250;
    if (target <= 20000) return Math.ceil(target / 1000) * 1000;
    if (target <= 100000) return Math.ceil(target / 5000) * 5000;
    return Math.ceil(target / 25000) * 25000;
  }, [activeData, yMax, refCap]);

  // Main dashboard card timeline is permanently at standard 1.0x fitting view
  const mainYDomain: [number, number] = [0, fullCeiling];

  // Moderate 1.0x - 2.0x Dynamic Y-Domain for Expanded View
  const expandedSpan = Math.max(10, Math.round(fullCeiling / expandedZoomFactor));
  const expandedYDomain: [number, number] = [
    expandedYOffset,
    Math.min(fullCeiling, expandedYOffset + expandedSpan)
  ];

  const formatPaxBadge = (val: number) => {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(1)}k`;
    return String(Math.round(val));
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

  const handleExpandedZoomChange = (newZoom: number) => {
    setExpandedZoomFactor(newZoom);
    // Always keep Y-axis baseline anchored at 0 so full-day curves (05:00 to 22:00) never plunge below the floor or get cut off
    setExpandedYOffset(0);
  };

  /* ── Dynamic X-Axis Movement & Horizontal Scroll Wheel Handlers ── */
  const currentStartNum = parseInt(startHour.split(':')[0], 10);
  const currentEndNum = parseInt(endHour.split(':')[0], 10);
  const activeXSpan = Math.max(1, currentEndNum - currentStartNum);

  const shiftXForward = useCallback(() => {
    if (sliderIndex === 0) {
      const sH = parseInt(startHour.split(':')[0], 10);
      const eH = parseInt(endHour.split(':')[0], 10);
      const span = Math.max(1, eH - sH);
      if (span >= 17) {
        setStartHour('09:00');
        setEndHour('17:00');
        return;
      }
      if (eH < 22) {
        const nextEnd = Math.min(22, eH + 1);
        const nextStart = Math.max(5, nextEnd - span);
        setStartHour(`${String(nextStart).padStart(2, '0')}:00`);
        setEndHour(`${String(nextEnd).padStart(2, '0')}:00`);
      }
    } else if (sliderIndex === 1) {
      const days = ['ALL', 'DRILL_MON', 'DRILL_TUE', 'DRILL_WED', 'DRILL_THU', 'DRILL_FRI', 'DRILL_SAT', 'DRILL_SUN'];
      const curIdx = days.indexOf(timeFilter);
      if (curIdx < days.length - 1) {
        setTimeFilter(days[curIdx + 1]);
      }
    } else {
      const months = ['ALL', 'MONTH_1', 'MONTH_2', 'MONTH_3', 'MONTH_4', 'MONTH_5', 'MONTH_6', 'MONTH_7', 'MONTH_8', 'MONTH_9', 'MONTH_10', 'MONTH_11', 'MONTH_12'];
      const curIdx = months.indexOf(timeFilter);
      if (curIdx !== -1 && curIdx < months.length - 1) {
        setTimeFilter(months[curIdx + 1]);
      }
    }
  }, [sliderIndex, startHour, endHour, timeFilter]);

  const shiftXBackward = useCallback(() => {
    if (sliderIndex === 0) {
      const sH = parseInt(startHour.split(':')[0], 10);
      const eH = parseInt(endHour.split(':')[0], 10);
      const span = Math.max(1, eH - sH);
      if (span >= 17) {
        setStartHour('05:00');
        setEndHour('13:00');
        return;
      }
      if (sH > 5) {
        const nextStart = Math.max(5, sH - 1);
        const nextEnd = Math.min(22, nextStart + span);
        setStartHour(`${String(nextStart).padStart(2, '0')}:00`);
        setEndHour(`${String(nextEnd).padStart(2, '0')}:00`);
      }
    } else if (sliderIndex === 1) {
      const days = ['ALL', 'DRILL_MON', 'DRILL_TUE', 'DRILL_WED', 'DRILL_THU', 'DRILL_FRI', 'DRILL_SAT', 'DRILL_SUN'];
      const curIdx = days.indexOf(timeFilter);
      if (curIdx > 0) {
        setTimeFilter(days[curIdx - 1]);
      }
    } else {
      const months = ['ALL', 'MONTH_1', 'MONTH_2', 'MONTH_3', 'MONTH_4', 'MONTH_5', 'MONTH_6', 'MONTH_7', 'MONTH_8', 'MONTH_9', 'MONTH_10', 'MONTH_11', 'MONTH_12'];
      const curIdx = months.indexOf(timeFilter);
      if (curIdx > 0) {
        setTimeFilter(months[curIdx - 1]);
      }
    }
  }, [sliderIndex, startHour, endHour, timeFilter]);

  const setXSpanPreset = useCallback((span: number) => {
    if (span >= 17) {
      setStartHour('05:00');
      setEndHour('22:00');
      return;
    }
    const sH = parseInt(startHour.split(':')[0], 10);
    const eH = parseInt(endHour.split(':')[0], 10);
    const mid = Math.round((sH + eH) / 2);
    const half = Math.floor(span / 2);
    const newStart = Math.max(5, Math.min(22 - span, mid - half));
    const newEnd = Math.min(22, newStart + span);
    setStartHour(`${String(newStart).padStart(2, '0')}:00`);
    setEndHour(`${String(newEnd).padStart(2, '0')}:00`);
  }, [startHour, endHour]);

  const handleXSliderChange = useCallback((newStart: number) => {
    const sH = parseInt(startHour.split(':')[0], 10);
    const eH = parseInt(endHour.split(':')[0], 10);
    const span = (eH - sH >= 17) ? 8 : Math.max(1, eH - sH);
    const clampedStart = Math.max(5, Math.min(22 - span, newStart));
    const clampedEnd = Math.min(22, clampedStart + span);
    setStartHour(`${String(clampedStart).padStart(2, '0')}:00`);
    setEndHour(`${String(clampedEnd).padStart(2, '0')}:00`);
  }, [startHour, endHour]);

  useEffect(() => {
    const el = modalChartRef.current;
    if (!el || !isExpandedModalOpen) return;

    const onWheel = (e: WheelEvent) => {
      // Horizontal wheel or Shift+wheel: pan X-axis time window dynamically
      const isHorizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      if (isHorizontal) {
        e.preventDefault();
        e.stopPropagation();
        if (e.deltaX > 0 || (e.shiftKey && e.deltaY > 0)) {
          shiftXForward();
        } else if (e.deltaX < 0 || (e.shiftKey && e.deltaY < 0)) {
          shiftXBackward();
        }
        return;
      }

      // Vertical wheel: Pan Y-axis if zoomed
      if (expandedZoomFactor <= 1.0) return;
      e.preventDefault();
      e.stopPropagation();
      const step = Math.max(50, Math.round(fullCeiling * 0.04));
      if (e.deltaY < 0) {
        setExpandedYOffset(prev => Math.min(fullCeiling - expandedSpan, prev + step));
      } else if (e.deltaY > 0) {
        setExpandedYOffset(prev => Math.max(0, prev - step));
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [isExpandedModalOpen, expandedZoomFactor, fullCeiling, expandedSpan, shiftXForward, shiftXBackward]);

  // Ensure Recharts calculates dimensions cleanly when modal opens via portal
  useEffect(() => {
    if (isExpandedModalOpen) {
      setModalMounted(true);
      const timer = setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 50);
      return () => clearTimeout(timer);
    } else {
      setModalMounted(false);
    }
  }, [isExpandedModalOpen]);

  return (
    <div className="h-full bg-white rounded-lg border border-[#F2F2F2] p-5 flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.06)] predictive-dashboard-content passenger-volume-forecast-card">

      {/* ── Header Row ── */}
      <div className="flex items-center justify-between gap-3 mb-3 shrink-0 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <TrendingUp className="w-4 h-4 text-[#4B0082] shrink-0" />
          <h2 className="text-[12px] text-[#4B0082] tracking-widest uppercase font-semibold shrink-0">
            Passenger Volume Forecast
          </h2>
          <div className="flex items-center gap-1 bg-purple-50 border border-purple-200/80 text-[#4B0082] px-2 py-0.5 rounded text-[10px] font-semibold shrink-0">
            <Calendar className="w-3 h-3 shrink-0" />
            <span>{getHorizonDateLabel(sliderIndex)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md border text-[11px] font-semibold w-auto shrink-0 whitespace-nowrap shadow-xs ${
            isSurgeActive ? 'bg-amber-50 border-amber-200 text-amber-800' :
            isReductionActive ? 'bg-blue-50 border-blue-200 text-blue-800' :
            'bg-slate-50 border-slate-200 text-slate-600'
          }`}>
            <span className="w-2 h-2 rounded-full shrink-0" style={{
              backgroundColor: isSurgeActive ? '#F59E0B' : isReductionActive ? '#3B82F6' : '#94A3B8'
            }} />
            <span>
              {isSurgeActive ? `+${surgePercentShift}% Surge` :
               isReductionActive ? `${surgePercentShift}% Drop` : 'Baseline'}
            </span>
          </div>

          <div className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md border text-[11px] font-semibold w-auto shrink-0 whitespace-nowrap shadow-xs ${isPeakBreach ? 'bg-red-50 border-red-200 text-red-700' : 'bg-green-50 border-green-200 text-green-700'}`}>
            <span className="text-[10px] font-medium opacity-75">Headroom</span>
            <span className="font-bold">{isPeakBreach ? '-' : '+'}{Math.abs(peakHeadroom).toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpandedZoomFactor(1.0);
              setExpandedYOffset(0);
              setIsExpandedModalOpen(true);
            }}
            className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md text-[11px] font-bold bg-[#4B0082] text-white hover:bg-[#3b0066] active:scale-95 transition-all cursor-pointer shadow-xs w-auto shrink-0 whitespace-nowrap"
            title="Open high-resolution expanded view"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span>Expand View</span>
          </button>

          <span className="h-7 inline-flex items-center px-2.5 text-[11px] text-[#4B0082] bg-purple-50 border border-purple-200 rounded-md uppercase tracking-wider font-bold w-auto shrink-0 whitespace-nowrap shadow-xs">
            {SLIDER_MARKS[sliderIndex]}
          </span>
        </div>
      </div>

      {/* ── Controls Toolbar ── */}
      <div className="mb-3 flex items-center gap-3 flex-wrap shrink-0">
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3 h-3 text-[#4B0082] shrink-0" />
          <select
            value={selectedStation}
            onChange={(e) => setSelectedStation(e.target.value)}
            className="bg-white border border-slate-200 hover:border-[#4B0082] rounded px-2 py-1 text-[11px] font-semibold text-[#4B0082] focus:outline-none focus:ring-1 focus:ring-[#4B0082] cursor-pointer transition-colors"
          >
            {LRT2_STATIONS.map(st => (
              <option key={st.id} value={st.id}>{st.name}</option>
            ))}
          </select>
        </div>

        <div className="h-3.5 w-px bg-slate-200 hidden sm:block" />

        {sliderIndex === 0 ? (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#4B0082] shrink-0" />
              <select value={startHour} onChange={(e) => { const v = e.target.value; setStartHour(v); if (parseInt(v) > parseInt(endHour)) setEndHour(v); }}
                className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] cursor-pointer">
                {LRT2_OPERATING_HOURS.map(h => <option key={`s-${h}`} value={h}>{h}</option>)}
              </select>
              <span className="text-[10px] text-slate-400">–</span>
              <select value={endHour} onChange={(e) => { const v = e.target.value; setEndHour(v); if (parseInt(v) < parseInt(startHour)) setStartHour(v); }}
                className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] cursor-pointer">
                {LRT2_OPERATING_HOURS.map(h => <option key={`e-${h}`} value={h}>{h}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-1">
              {[
                { label: 'Full', start: '05:00', end: '22:00' },
                { label: 'AM Peak', start: '06:00', end: '09:00' },
                { label: 'Midday', start: '10:00', end: '15:00' },
                { label: 'PM Peak', start: '16:00', end: '20:00' },
                { label: 'Evening', start: '18:00', end: '22:00' },
              ].map(p => {
                const isActive = startHour === p.start && endHour === p.end;
                return (
                  <button key={p.label} onClick={() => { setStartHour(p.start); setEndHour(p.end); }}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-all cursor-pointer ${isActive ? 'bg-[#4B0082] text-white' : 'bg-slate-100 text-slate-600 hover:bg-purple-50 hover:text-[#4B0082]'}`}
                  >{p.label}</button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-[#4B0082] shrink-0" />
            <select value={timeFilter} onChange={(e) => setTimeFilter(e.target.value)}
              className="bg-white border border-slate-200 hover:border-slate-400 rounded px-2 py-1 text-[11px] font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#4B0082] cursor-pointer transition-colors">
              {getGranularityOptions(sliderIndex).map(opt => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-2 ml-auto">
          {(selectedStation !== 'ALL' || (sliderIndex === 0 && (startHour !== '05:00' || endHour !== '22:00')) || (sliderIndex > 0 && timeFilter !== 'ALL')) && (
            <div className="flex items-center gap-1.5">
              {selectedStation !== 'ALL' && (
                <span className="flex items-center gap-1 bg-[#4B0082]/10 text-[#4B0082] px-1.5 py-0.5 rounded text-[10px] font-semibold">
                  {LRT2_STATIONS.find(s => s.id === selectedStation)?.name}
                  <button onClick={() => setSelectedStation('ALL')} className="hover:text-red-600 font-black cursor-pointer">×</button>
                </span>
              )}
              {sliderIndex === 0 && (startHour !== '05:00' || endHour !== '22:00') && (
                <span className="flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                  {startHour}–{endHour}
                  <button onClick={() => { setStartHour('05:00'); setEndHour('22:00'); }} className="hover:text-red-600 font-black cursor-pointer">×</button>
                </span>
              )}
              {sliderIndex > 0 && timeFilter !== 'ALL' && (
                <span className="flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                  {getGranularityOptions(sliderIndex).find(o => o.id === timeFilter)?.label}
                  <button onClick={() => setTimeFilter('ALL')} className="hover:text-red-600 font-black cursor-pointer">×</button>
                </span>
              )}
            </div>
          )}

          <button
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            title="Refresh forecast and events data"
            className="flex items-center gap-1.5 bg-slate-50 hover:bg-purple-50 text-slate-600 hover:text-[#4B0082] px-2 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer border border-slate-200 shadow-sm active:scale-95 disabled:opacity-50"
          >
            <RotateCcw className={`w-3 h-3 ${isRefreshing ? 'animate-spin text-[#4B0082]' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* ── Chart area with Dynamic Y-Domain & Native Mouse Wheel Pan ── */}
      <div
        ref={mainChartRef}
        className="relative w-full flex-1 min-h-[380px] rounded-lg border border-slate-100 bg-slate-50/20 pr-1.5 overflow-hidden"
        style={{
          minHeight: '380px',
          height: '400px',
        }}
      >
        <div
          style={{
            height: '100%',
            minHeight: '380px',
            width: '100%',
          }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              key={`chart-${sliderIndex}`}
              data={activeData}
              margin={{ top: 12, right: 24, left: 0, bottom: 0 }}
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

            <CartesianGrid key="grid" strokeDasharray="3 3" stroke="#f1f5f9" />

            <XAxis
              key={`x-axis-${sliderIndex}-${startHour}-${endHour}`}
              dataKey="time"
              stroke="#d1d5db"
              tick={{ fill: '#94a3b8', fontSize: sliderIndex === 0 && activeTicks.length > 12 ? 9 : 10 }}
              ticks={activeTicks}
              tickFormatter={(val: string) => tickLabelMap.get(val) || val}
              interval={0}
            />

            <YAxis
              key={`y-axis-${sliderIndex}`}
              stroke="#d1d5db"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              domain={mainYDomain}
              allowDataOverflow={true}
              tickCount={6}
              tickFormatter={(v: number) =>
                v >= 1_000_000
                  ? `${(v / 1_000_000).toFixed(1)}M`
                  : v >= 1_000
                  ? `${(v / 1_000).toFixed(0)}k`
                  : String(Math.round(v))
              }
            />

            <Tooltip
              key="tooltip"
              content={<CustomTooltip maxCapacity={refCap.value} />}
              cursor={{ stroke: '#4B0082', strokeWidth: 1, strokeDasharray: '4 4' }}
              isAnimationActive={false}
              animationDuration={0}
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

            {refCap && (
              <ReferenceLine
                key={`ref-cap-${sliderIndex}-${selectedStation}-${timeFilter}`}
                y={refCap.value}
                stroke="#ef4444"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                ifOverflow="hidden"
              />
            )}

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
        </div>

        {simulationTime && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-none">
            <div className="flex flex-col items-center">
              <div className="h-8 w-px border-dashed border-l-2 border-[#4B0082]" />
              <span className="text-[10px] text-[#4B0082] font-medium bg-white/90 px-2 py-0.5 rounded border border-purple-200 shadow-sm mt-1">
                Simulated Event
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Notable Events (compact inline strip) ── */}
      <div className="mt-2.5 shrink-0 notable-events-container">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-widest shrink-0">Events:</span>
          {activeEvents.length > 0 ? (
            activeEvents.map((item: any, index: number) => {
              const displayTime = sliderIndex !== 0 && item.time && item.time.trim().length > 0;
              const sourceList = Array.isArray(item.sources) && item.sources.length > 0
                ? item.sources.join(' / ')
                : item.source || 'Scraped Event Source';
              const isMultiSource = Array.isArray(item.sources) && item.sources.length > 1;

              return (
                <div
                  key={`event-${sliderIndex}-${index}`}
                  title={`Sources: ${sourceList}`}
                  className="bg-[#EAE4F2] border border-[#D5C7E8] hover:border-[#4B0082] rounded px-2 py-0.5 flex items-center gap-1 shadow-sm transition-all cursor-help group relative"
                >
                  <Calendar className="w-3 h-3 text-[#4B0082] shrink-0" />
                  <span className="text-[10px] text-[#4B0082] font-semibold">
                    {displayTime ? `${item.time}: ${item.event}` : item.event}
                  </span>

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
            <span className="text-[10px] text-slate-400 italic">No high-impact events for this period.</span>
          )}
        </div>
      </div>

      {/* ── Timeline Slider ── */}
      <div className="mt-4 pt-3 border-t border-[#F2F2F2] shrink-0">
        <div className="relative pt-2 pb-1">
          <div className="absolute top-4 left-[2%] right-[2%] h-px bg-gray-200" />
          <div
            className="relative w-full h-12 cursor-pointer select-none touch-none px-[2%] group"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              const startX = rect.left + (rect.width * 0.02);
              const width = rect.width * 0.96;
              const x = Math.max(0, Math.min(e.clientX - startX, width));
              const nextIndex = Math.round((x / width) * (SLIDER_MARKS.length - 1));
              if (nextIndex !== sliderIndex) { setTimeFilter('ALL'); setSliderIndex(nextIndex); }
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 && e.currentTarget.hasPointerCapture(e.pointerId)) {
                const rect = e.currentTarget.getBoundingClientRect();
                const startX = rect.left + (rect.width * 0.02);
                const width = rect.width * 0.96;
                const x = Math.max(0, Math.min(e.clientX - startX, width));
                const nextIndex = Math.round((x / width) * (SLIDER_MARKS.length - 1));
                if (nextIndex !== sliderIndex) { setTimeFilter('ALL'); setSliderIndex(nextIndex); }
              }
            }}
          >
            <div className="relative w-full h-full">
              <div
                className="absolute top-[8px] left-0 h-[1.5px] bg-[#4B0082] transition-all duration-300 ease-out z-0 -translate-y-1/2"
                style={{ width: `${sliderIndex * (100 / (SLIDER_MARKS.length - 1))}%` }}
              />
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
                      <div className={`w-[1.5px] h-2 transition-colors z-0 ${i <= sliderIndex ? 'bg-[#4B0082]' : 'bg-gray-300 group-hover:bg-gray-400'}`} />
                      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out z-10 ${isActive ? 'scale-100 opacity-100' : 'scale-0 opacity-0 pointer-events-none'}`}>
                        <div className="w-4 h-4 rounded-full border-2 border-[#4B0082] flex items-center justify-center bg-white shadow-md cursor-grab active:cursor-grabbing">
                          <div className="w-1.5 h-1.5 bg-[#4B0082] rounded-full" />
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold tracking-wide mt-0.5 px-1 py-0.5 rounded transition-colors cursor-pointer select-none ${
                        isActive ? 'text-[#4B0082]' : i < sliderIndex ? 'text-gray-500 hover:text-gray-700' : 'text-gray-400 hover:text-gray-600'
                      }`}
                      onClick={(e) => { e.stopPropagation(); setTimeFilter('ALL'); setSliderIndex(i); }}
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
      {isExpandedModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 font-['Inter']"
          style={{ backgroundColor: 'rgba(0,12,36,0.75)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsExpandedModalOpen(false);
          }}
        >
          <div
            className="bg-white rounded-2xl border border-gray-200 w-full max-w-6xl max-h-[92vh] flex flex-col p-6 shadow-2xl overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-4 shrink-0">
              <div className="flex items-center gap-3">
                <TrendingUp className="w-6 h-6 text-[#4B0082]" />
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-lg font-bold text-gray-900">Expanded Passenger Volume Forecast</h3>
                    <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200 text-[#4B0082] px-2.5 py-0.5 rounded-md shadow-sm">
                      <Calendar className="w-3.5 h-3.5 text-[#4B0082]" />
                      <span className="text-xs font-bold">{getHorizonDateLabel(sliderIndex)}</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">High-resolution baseline vs. predicted volume inspection ({SLIDER_MARKS[sliderIndex]})</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 px-3 py-1.5 rounded-lg shadow-sm">
                  <ZoomIn className="w-4 h-4 text-[#4B0082]" />
                  <span className="text-xs font-bold text-[#4B0082]">Y-Zoom Scale:</span>
                  <input
                    type="range"
                    min="1.0"
                    max="2.0"
                    step="0.1"
                    value={expandedZoomFactor}
                    onChange={(e) => handleExpandedZoomChange(parseFloat(e.target.value))}
                    className="w-28 accent-[#4B0082] cursor-pointer h-1.5 bg-purple-200 rounded-lg"
                    title="Drag slider to dynamically magnify Y-axis curve values (1.0x to 2.0x)"
                  />
                  <span className="text-xs font-mono font-bold text-[#4B0082] min-w-[32px]">
                    {expandedZoomFactor.toFixed(1)}x
                  </span>
                  {expandedZoomFactor > 1.0 && (
                    <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-100 border border-purple-200 px-1.5 py-0.5 rounded shadow-xs" title="Currently visible Y-axis volume range">
                      {formatPaxBadge(expandedYOffset)}–{formatPaxBadge(expandedYOffset + expandedSpan)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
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

            {/* Modal High-Resolution Chart with Dynamic Y-Domain & Native Mouse Wheel Pan */}
            <div
              ref={modalChartRef}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/30 p-2 pr-2 overflow-hidden"
              style={{
                height: '470px',
                minHeight: '470px',
              }}
              title={expandedZoomFactor > 1.0 ? "Scroll mouse wheel over chart to pan between Upper Peaks and Baseline" : undefined}
            >
              <div
                style={{
                  height: '450px',
                  minHeight: '450px',
                  width: '100%',
                  position: 'relative',
                }}
              >
                <ResponsiveContainer width="100%" height={450} minWidth={250} minHeight={400} debounce={30}>
                  <AreaChart
                    key={`chart-expanded-${sliderIndex}-${expandedZoomFactor}-${expandedYOffset}-${modalMounted ? 'ready' : 'init'}`}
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
                    key={`x-axis-modal-${sliderIndex}-${startHour}-${endHour}`}
                    dataKey="time"
                    stroke="#6b7280"
                    style={{ fontSize: '11px', fontFamily: 'system-ui, -apple-system, sans-serif' }}
                    ticks={activeTicks}
                    tickFormatter={(val: string) => tickLabelMap.get(val) || val}
                    interval={0}
                  />

                  <YAxis
                    key={`y-axis-modal-${sliderIndex}-${expandedZoomFactor}-${expandedYOffset}`}
                    stroke="#6b7280"
                    style={{ fontSize: '12px' }}
                    domain={expandedYDomain}
                    allowDataOverflow={true}
                    tickCount={10}
                    tickFormatter={(v: number) =>
                      v >= 1_000_000
                        ? `${(v / 1_000_000).toFixed(2)}M`
                        : v >= 1_000
                        ? `${(v / 1_000).toFixed(0)}k`
                        : String(Math.round(v))
                    }
                  />

                  <Tooltip
                    content={<CustomTooltip maxCapacity={refCap.value} />}
                    cursor={{ stroke: '#4B0082', strokeWidth: 1.5, strokeDasharray: '4 4' }}
                    isAnimationActive={false}
                    animationDuration={0}
                  />

                  <Legend
                    content={<CustomLegend />}
                    payload={[
                      { value: 'Predicted Volume', color: '#4B0082' },
                      { value: 'Historical Average', color: HISTORICAL_COLOR },
                      { value: `Capacity Ref: ${refCap.label}`, color: '#ef4444' }
                    ]}
                  />

                  {refCap && (
                    <ReferenceLine
                      key={`modal-ref-cap-${sliderIndex}-${selectedStation}-${timeFilter}`}
                      y={refCap.value}
                      stroke="#ef4444"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      ifOverflow="hidden"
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

            {/* ── High-Visibility Horizontal Scroll Wheel & Dynamic Timeline Scrubber ── */}
            <div
              className="mt-3.5 px-4 py-2.5 bg-slate-50/80 border border-slate-200 rounded-xl flex items-center justify-between gap-3.5 flex-wrap shrink-0 select-none shadow-xs"
              onWheel={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.deltaY > 0 || e.deltaX > 0) {
                  shiftXForward();
                } else if (e.deltaY < 0 || e.deltaX < 0) {
                  shiftXBackward();
                }
              }}
              title="Roll mouse wheel here (or scroll horizontally on chart) to dynamically move the X-axis time window"
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#4B0082] shrink-0" />
                <span className="text-xs font-semibold text-slate-700">X-Axis Timeline:</span>
                <span className="text-xs font-mono font-bold text-[#4B0082] bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-md shadow-xs timeline-scrubber-badge">
                  {sliderIndex === 0 ? (
                    activeXSpan >= 17 ? 'Full Day (05:00 – 22:00)' : `${startHour} – ${endHour} (${activeXSpan}h Focus)`
                  ) : sliderIndex === 1 ? (
                    timeFilter === 'ALL' ? 'Full Week' : timeFilter.replace('DRILL_', '')
                  ) : (
                    timeFilter === 'ALL' ? 'Full Horizon' : timeFilter.replace('MONTH_', 'Month ')
                  )}
                </span>
              </div>

              {/* Center Scroll Wheel Track with High-Contrast Step Buttons & Range Slider */}
              <div className="flex-1 min-w-[260px] max-w-[500px] flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={shiftXBackward}
                  disabled={sliderIndex === 0 ? (activeXSpan >= 17 || currentStartNum <= 5) : false}
                  className="w-8 h-8 rounded-lg timeline-scrubber-btn flex items-center justify-center font-bold transition-all cursor-pointer shrink-0"
                  title="Scroll Earlier (◀ or roll wheel left)"
                >
                  <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                </button>

                {sliderIndex === 0 ? (
                  <div className="flex-1 flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800 font-mono bg-white border border-slate-300 px-2 py-0.5 rounded shadow-xs timeline-scrubber-badge">
                      05:00
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={Math.max(5, 22 - (activeXSpan >= 17 ? 8 : activeXSpan))}
                      value={currentStartNum}
                      onChange={(e) => handleXSliderChange(parseInt(e.target.value, 10))}
                      className="timeline-scrubber-slider flex-1"
                      title="Drag horizontal slider or roll mouse wheel to dynamically move X-axis hours"
                    />
                    <span className="text-xs font-bold text-slate-800 font-mono bg-white border border-slate-300 px-2 py-0.5 rounded shadow-xs timeline-scrubber-badge">
                      22:00
                    </span>
                  </div>
                ) : (
                  <div className="flex-1 text-center">
                    <span className="text-xs font-bold text-slate-600">
                      Use wheel or buttons to cycle through days &amp; months
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={shiftXForward}
                  disabled={sliderIndex === 0 ? (activeXSpan >= 17 || currentEndNum >= 22) : false}
                  className="w-8 h-8 rounded-lg timeline-scrubber-btn flex items-center justify-center font-bold transition-all cursor-pointer shrink-0"
                  title="Scroll Later (▶ or roll wheel right)"
                >
                  <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>

              {/* Right Presets (for 24h) */}
              {sliderIndex === 0 && (
                <div className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 inline-flex items-center gap-0.5">
                  {[
                    { label: 'Full', span: 17 },
                    { label: '10h', span: 10 },
                    { label: '6h', span: 6 },
                    { label: '4h', span: 4 },
                  ].map(p => {
                    const isActive = p.span === 17 ? (activeXSpan >= 17 && currentStartNum === 5) : activeXSpan === p.span;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setXSpanPreset(p.span)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#4B0082] text-white shadow-xs'
                            : 'text-slate-600 hover:text-[#4B0082] hover:bg-white/80'
                        }`}
                        title={`Set visible X-axis window to ${p.span} hours`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>,
        document.body
      )}

    </div>
  );
}