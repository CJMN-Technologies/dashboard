import { useState, useEffect } from 'react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Area, AreaChart, ReferenceLine,
} from 'recharts';
import { Calendar, TrendingUp } from 'lucide-react';
import { supabase } from '../../../backend/supabase';

import { generateDenseData, TimePoint } from './denseGenerator';

interface PredictiveTimelineProps {
  simulationTime?: string;
}

/* ── Soft, desaturated lavender-grey for Historical Average ── */
const LAVENDER_GREY = '#c5aec5';
const LAVENDER_GREY_FILL = '#cbb8cb';

/* ── Slider marks ── */
const SLIDER_MARKS = ['24 Hours', '1 Week', 'Quarter 1', 'Quarter 2', 'Quarter 3', 'Quarter 4', '1 Year'];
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

/* ── Known events per horizon ── */
const KNOWN_EVENTS: { time: string; event: string }[][] = [
  [], // 24h
  [], // 1 week
  [], // Q1
  [], // Q2
  [], // Q3
  [], // Q4
  [], // 1 year
];

/* ── Custom tooltip ── */
function CustomTooltip({ active, payload, label, maxCapacity }: any) {
  if (!active || !payload || !payload.length) return null;
  
  const predictedValue = payload.find((p: any) => p.dataKey === 'predicted')?.value || 0;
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
        minWidth: '180px',
      }}
    >
      <p style={{ color: '#374051', fontWeight: 700, marginBottom: 6 }}>{label}</p>
      {payload.map((entry: any, i: number) => (
        <p key={i} style={{ color: entry.color, margin: '3px 0', fontWeight: 500 }}>
          {entry.name}:{' '}
          <span style={{ fontWeight: 700 }}>
            {Number(entry.value).toLocaleString()} pax
          </span>
        </p>
      ))}
      
      {/* Headroom Row */}
      <div className={`mt-2 pt-2 border-t border-gray-100 flex items-center justify-between`}>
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
  const [activeData, setActiveData] = useState<any[]>([]);

  useEffect(() => {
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
        const dayOrder = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        const sparseData = Object.values(grouped).sort((a: any, b: any) => {
          if (dayOrder.includes(a.time) && dayOrder.includes(b.time)) {
            return dayOrder.indexOf(a.time) - dayOrder.indexOf(b.time);
          }
          if (monthOrder.includes(a.time) && monthOrder.includes(b.time)) {
            return monthOrder.indexOf(a.time) - monthOrder.indexOf(b.time);
          }
          return a.time.localeCompare(b.time);
        }) as TimePoint[];

        if (sliderIndex >= 2 && sliderIndex <= 5) {
          setActiveData(generateDenseData(sparseData, sliderIndex));
        } else {
          setActiveData(sparseData);
        }
      } else {
        const rawData = CHART_DATASETS[sliderIndex];
        setActiveData(generateDenseData(rawData, sliderIndex));
      }
    };
    fetchData();
  }, [sliderIndex]);

  const activeTicks    = activeData.filter(d => d.tickLabel).map(d => d.time);
  const [yMin, yMax]   = Y_DOMAINS[sliderIndex];
  const refCap         = REF_CAPACITIES[sliderIndex];
  const activeEvents   = KNOWN_EVENTS[sliderIndex];

  /* ── Calculate Peak Headroom for KPI Badge ── */
  const peakPredicted = activeData.length > 0 ? Math.max(...activeData.map(d => d.predicted || 0)) : 0;
  const peakHeadroom = refCap.value - peakPredicted;
  const isPeakBreach = peakHeadroom < 0;

  return (
    <div className="h-full bg-white rounded-lg border border-[#F2F2F2] p-6 flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.06)] predictive-dashboard-content passenger-volume-forecast-card">

      {/* ── Header ── */}
      <div className="mb-4 shrink-0">
        <div className="flex items-center gap-3 mb-2">
          <TrendingUp className="w-5 h-5 text-black" />
          <h2 className="text-[14px] text-[#4B0082] tracking-widest uppercase font-normal">
            Passenger Volume Forecast
          </h2>
          <div className="ml-auto flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border shadow-sm ${isPeakBreach ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
              <span className="text-[9px] font-bold text-gray-500 uppercase tracking-tighter">Peak Headroom:</span>
              <span className={`text-[10px] font-black ${isPeakBreach ? 'text-red-700' : 'text-green-700'}`}>
                {isPeakBreach ? '-' : '+'} {Math.abs(peakHeadroom).toLocaleString()} {isPeakBreach ? 'Breach' : 'Available'}
              </span>
            </div>
            <span className="text-[10px] text-[#4B0082] bg-purple-50 border border-purple-200 rounded px-2 py-1 uppercase tracking-widest" style={{ fontWeight: 700 }}>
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
            key={`chart-${sliderIndex}`}
            data={activeData}
            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
          >
            <defs key="defs">
              <linearGradient id="baselineGradient-unique" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={LAVENDER_GREY_FILL} stopOpacity={0.28} />
                <stop offset="95%" stopColor={LAVENDER_GREY_FILL} stopOpacity={0}    />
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
              key="y-axis"
              stroke="#6b7280"
              style={{ fontSize: '12px', fontFamily: 'system-ui, -apple-system, sans-serif' }}
              domain={
                sliderIndex >= 2
                  ? [(dataMin: number) => Math.max(0, Math.floor(dataMin * 0.95)), (dataMax: number) => Math.ceil(dataMax * 1.05)]
                  : [yMin, yMax]
              }
              tickCount={9}
              tickFormatter={(v: number) =>
                v >= 1_000_000
                  ? `${(v / 1_000_000).toFixed(1)}M`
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
                { value: 'Historical Average', color: LAVENDER_GREY },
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

            {/* Historical Average — lavender-grey */}
            <Area
              key="area-baseline"
              type="monotone"
              dataKey="baseline"
              stroke={LAVENDER_GREY}
              strokeWidth={2}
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
      <div className="mt-4 space-y-2 shrink-0 known-events-container">
        <p className="text-base text-slate-700 font-medium uppercase tracking-wide">Known Events:</p>
        <div className="flex flex-wrap gap-2">
          {activeEvents.map((item, index) => (
            <div
              key={`event-${sliderIndex}-${index}`}
              className="bg-purple-50 border border-purple-200 rounded px-3 py-1.5 flex items-center gap-2"
            >
              <Calendar className="w-3 h-3 text-[#4B0082]" />
              <span className="text-xs text-[#4B0082] font-medium">
                {item.time}: {item.event}
              </span>
            </div>
          ))}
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
              if (nextIndex !== sliderIndex) setSliderIndex(nextIndex);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 && e.currentTarget.hasPointerCapture(e.pointerId)) {
                const rect = e.currentTarget.getBoundingClientRect();
                const startX = rect.left + (rect.width * 0.02);
                const width = rect.width * 0.96;
                const x = Math.max(0, Math.min(e.clientX - startX, width));
                const nextIndex = Math.round((x / width) * (SLIDER_MARKS.length - 1));
                if (nextIndex !== sliderIndex) setSliderIndex(nextIndex);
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
                      {mark}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}