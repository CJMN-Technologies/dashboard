import { useState, useEffect, useRef } from 'react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Area, AreaChart, ReferenceLine,
} from 'recharts';
import { Calendar, TrendingUp, Maximize2, ZoomIn, ZoomOut, X } from 'lucide-react';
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

/* ── Max capacity reference per horizon ── */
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

/* ── Known events per horizon ── */
const KNOWN_EVENTS: { time: string; event: string; source?: string }[][] = [
  // 0 — 24 Hours
  [
    { time: '07:00', event: 'AM Peak Rush', source: 'LRT-2 Operational Schedule' },
    { time: '17:00', event: 'PM Peak Commute', source: 'LRT-2 Operational Schedule' },
    { time: '19:00', event: 'FEU Arena Event', source: 'FEU Central Student Organization' },
  ],
  // 1 — 1 Week
  [
    { time: 'Mon', event: 'School Opening Rush', source: 'San Beda University' },
    { time: 'Wed', event: 'Midweek University Exams', source: 'UERM Medicine Student Council' },
    { time: 'Fri', event: 'Weekend Exit Surge', source: 'LRT-2 Operations' },
  ],
  // 2 — Q1 (Jan - Mar)
  [
    { time: 'Jan', event: 'Black Nazarene Feast', source: 'Manila LGU Advisory' },
    { time: 'Feb', event: 'Lantern Fest & Chinese New Year', source: 'Manila LGU Advisory' },
    { time: 'Mar', event: 'Holy Week Travel Surge', source: 'DOTr / LRT-2 Operations' },
  ],
  // 3 — Q2 (Apr - Jun)
  [
    { time: 'Apr', event: 'Semestral Graduation Rites', source: 'Official UP Diliman' },
    { time: 'May', event: 'Labor Day Weekend Outflow', source: 'DOTr / LRT-2 Operations' },
    { time: 'Jun', event: 'School Year Opening Rush', source: 'PUP Sentral na Konseho ng Mag-aaral' },
  ],
  // 4 — Q3 (Jul - Sep)
  [
    { time: 'Jul', event: 'Midyear Enrollment Surge', source: 'PUP Sentral na Konseho ng Mag-aaral' },
    { time: 'Aug', event: 'UAAP Season Opener', source: 'UAAP Executive Committee' },
    { time: 'Sep', event: 'University Bar Exams', source: 'Supreme Court Bar Confidant' },
  ],
  // 5 — Q4 (Oct - Dec)
  [
    { time: 'Oct', event: 'Semestral Break Exit', source: 'University Belt Advisory' },
    { time: 'Nov', event: 'Undas All Saints Exodus', source: 'Manila LGU Advisory' },
    { time: 'Dec', event: 'Holiday Shopping Surge', source: 'Quezon City LGU Advisory' },
  ],
  // 6 — 1 Year
  [
    { time: 'Jan', event: 'Nazarene Feast', source: 'Manila LGU Advisory' },
    { time: 'Mar', event: 'Holy Week Surge', source: 'DOTr / LRT-2 Operations' },
    { time: 'Jun', event: 'School Opening', source: 'PUP Sentral na Konseho ng Mag-aaral' },
    { time: 'Aug', event: 'UAAP Opening', source: 'FEU Central Student Organization' },
    { time: 'Nov', event: 'Undas Exodus', source: 'Manila LGU Advisory' },
    { time: 'Dec', event: 'Christmas Surge', source: 'LRT-2 Operations' },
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

        // Important events filter for Quarters (2..5) and 1 Year (6)
        const isImportantEvent = (evtName: string) => {
          const lower = evtName.toLowerCase();
          return lower.includes('holiday') || lower.includes('feast') || lower.includes('nazarene') || 
                 lower.includes('chinese new year') || lower.includes('lantern') || lower.includes('holy week') || 
                 lower.includes('labor day') || lower.includes('independence') || lower.includes('undas') || 
                 lower.includes('christmas') || lower.includes('new year') || lower.includes('strike') || 
                 lower.includes('welga') || lower.includes('red alert') || lower.includes('suspension');
        };

        // Helper check to filter out weather events from Known Events (24h requirement: ONLY LGU or Academic)
        const isWeatherEvent = (item: any) => {
          const src = (item.source || item.source_name || '').toLowerCase();
          const srcType = (item.source_type || item.category || '').toLowerCase();
          const msg = (item.message || item.event || '').toLowerCase();
          return srcType === 'weather' || src.includes('weather') || src.includes('open-meteo') || msg.includes('temp:') || msg.includes('rain:');
        };

        if (rawDbEvents.length > 0) {
          rawDbEvents.forEach((row: any) => {
            const h = Number(row.horizon_index);
            if (h >= 0 && h <= 6) {
              const eventTitle = row.event;
              // 24 Hours (h=0) must ONLY show LGU or Academic events (exclude weather)
              if (h === 0 && isWeatherEvent(row)) {
                return;
              }
              // For Quarters (2..5) and 1Y (6), filter ONLY important events
              if (h >= 2 && h <= 6 && !isImportantEvent(eventTitle)) {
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
              if (h === 0 && isWeatherEvent(row)) {
                return;
              }
              if (h >= 2 && h <= 6 && !isImportantEvent(eventTitle)) {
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

        // 2. Sync active live event feed into Horizon 0 (24h) and Horizon 1 (1w)
        let liveEvents: { event: string; source: string; source_type?: string }[] = [];

        if (liveFeedRes.data) {
          liveFeedRes.data
            .filter((item: any) => item.source !== 'Ground Control System' && item.urgency?.toLowerCase() !== 'resolved' && !item.is_cancelled)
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
            // Requirement: Horizon 0 (24h) must NOT include Weather events!
            if (h === 0 && isWeatherEvent(le)) {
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
        console.error('Error fetching timeline events:', err);
      }
    };

    fetchDbEvents();
    const interval = setInterval(fetchDbEvents, 10000);
    return () => clearInterval(interval);
  }, []);

  // Instant Pre-Cache Initialization for 0ms Zero-Lag Slider Switching
  const cacheRef = useRef<Record<number, any[]>>({});

  // Ensure cache is populated on first mount
  if (Object.keys(cacheRef.current).length === 0) {
    for (let i = 0; i <= MAX_MARK_INDEX; i++) {
      cacheRef.current[i] = generateDenseData(CHART_DATASETS[i], i);
    }
  }

  const [activeData, setActiveData] = useState<any[]>(() => cacheRef.current[0] || generateDenseData(CHART_DATASETS[0], 0));

  useEffect(() => {
    // Set auto-cropped zoom scale (3.5x baseline) for immediate curve divergence visibility
    setZoomFactor(3.5);

    // Load instantly from in-memory cache (0ms latency UI update)
    if (cacheRef.current[sliderIndex]) {
      setActiveData(cacheRef.current[sliderIndex]);
    }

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

      const { data, error } = await query;

      if (!error && data && data.length > 0) {
        const grouped = data.reduce((acc: any, curr: any) => {
          const t = String(curr.time);
          if (!acc[t]) {
            acc[t] = { time: t, baseline: 0, predicted: 0 };
          }
          acc[t].baseline += Number(curr.baseline || 0);
          acc[t].predicted += Number(curr.predicted || 0);
          return acc;
        }, {});

        const monthOrder = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

        const sparseData = Object.values(grouped).sort((a: any, b: any) => {
          if (dayOrder.includes(a.time) && dayOrder.includes(b.time)) {
            return dayOrder.indexOf(a.time) - dayOrder.indexOf(b.time);
          }
          if (monthOrder.includes(a.time) && monthOrder.includes(b.time)) {
            return monthOrder.indexOf(a.time) - monthOrder.indexOf(b.time);
          }
          return a.time.localeCompare(b.time);
        }) as TimePoint[];

        const processed = generateDenseData(sparseData, sliderIndex);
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
  const refCap         = REF_CAPACITIES[sliderIndex];
  const activeEvents   = (dbEventsMap[sliderIndex] && dbEventsMap[sliderIndex].length > 0)
    ? dbEventsMap[sliderIndex]
    : KNOWN_EVENTS[sliderIndex] || [];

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

      {/* ── Known Events ── */}
      <div className="mt-3 shrink-0 known-events-container">
        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2">
          Known Events:
        </p>
        <div className="flex flex-wrap gap-2 items-center">
          {activeEvents.length > 0 ? (
            activeEvents.map((item: any, index: number) => {
              const displayTime = item.time && item.time.trim().length > 0;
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
                if (cacheRef.current[nextIndex]) setActiveData(cacheRef.current[nextIndex]);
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
                  if (cacheRef.current[nextIndex]) setActiveData(cacheRef.current[nextIndex]);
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