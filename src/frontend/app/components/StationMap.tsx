import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LRT2_STATIONS, Station } from '../data/mockData';
import { supabase } from '../../../backend/supabase';

// ── Arch bezier control points ──────────────────────────────────────────────
const P0 = { x: 115, y: 680 }; // Recto  (bottom-left)
const P1 = { x: 115, y: 40  }; // ctrl 1 (upper-left)
const P2 = { x: 885, y: 40  }; // ctrl 2 (upper-right)
const P3 = { x: 885, y: 680 }; // Antipolo (bottom-right)

// Cubic bezier position at parameter t ∈ [0,1]
const bezierPoint = (t: number) => {
  const mt = 1 - t;
  return {
    x: mt*mt*mt*P0.x + 3*mt*mt*t*P1.x + 3*mt*t*t*P2.x + t*t*t*P3.x,
    y: mt*mt*mt*P0.y + 3*mt*mt*t*P1.y + 3*mt*t*t*P2.y + t*t*t*P3.y,
  };
};

const getOutwardNormal = (t: number) => {
  const dx = 4620 * t * (1 - t);
  const dy = 1920 * (2 * t - 1);
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 0.001) return { nx: 0, ny: -1 };
  return { nx: dy / len, ny: -dx / len };
};

const ARCH_PATH = `M ${P0.x},${P0.y} C ${P1.x},${P1.y} ${P2.x},${P2.y} ${P3.x},${P3.y}`;
const SVG_W = 1000;
const SVG_H = 760;
const DOT_R = 26;
const TERMINAL_R = 31;
const LABEL_DIST = 68;

/* ── LRTA Official Station Schedules & Last Train Times ───────────────────── */
const STATION_SCHEDULES: Record<string, { lastEastbound: string; lastWestbound: string; gatesClose: string; closingHour: number; closingMin: number }> = {
  'Recto':                { lastEastbound: '9:30 PM', lastWestbound: '— (Terminal)', gatesClose: '9:35 PM', closingHour: 21, closingMin: 35 },
  'Legarda':              { lastEastbound: '9:33 PM', lastWestbound: '9:33 PM',     gatesClose: '9:38 PM', closingHour: 21, closingMin: 38 },
  'Pureza':               { lastEastbound: '9:36 PM', lastWestbound: '9:30 PM',     gatesClose: '9:41 PM', closingHour: 21, closingMin: 41 },
  'V. Mapa':              { lastEastbound: '9:39 PM', lastWestbound: '9:27 PM',     gatesClose: '9:44 PM', closingHour: 21, closingMin: 44 },
  'J. Ruiz':              { lastEastbound: '9:42 PM', lastWestbound: '9:24 PM',     gatesClose: '9:47 PM', closingHour: 21, closingMin: 47 },
  'Gilmore':              { lastEastbound: '9:45 PM', lastWestbound: '9:21 PM',     gatesClose: '9:50 PM', closingHour: 21, closingMin: 50 },
  'Betty Go-Belmonte':    { lastEastbound: '9:47 PM', lastWestbound: '9:19 PM',     gatesClose: '9:52 PM', closingHour: 21, closingMin: 52 },
  'Araneta Center-Cubao': { lastEastbound: '9:50 PM', lastWestbound: '9:16 PM',     gatesClose: '9:55 PM', closingHour: 21, closingMin: 55 },
  'Araneta Center Cubao': { lastEastbound: '9:50 PM', lastWestbound: '9:16 PM',     gatesClose: '9:55 PM', closingHour: 21, closingMin: 55 },
  'Anonas':               { lastEastbound: '9:53 PM', lastWestbound: '9:13 PM',     gatesClose: '9:58 PM', closingHour: 21, closingMin: 58 },
  'Katipunan':            { lastEastbound: '9:56 PM', lastWestbound: '9:10 PM',     gatesClose: '10:01 PM', closingHour: 22, closingMin: 1 },
  'Santolan':             { lastEastbound: '10:00 PM', lastWestbound: '9:06 PM',    gatesClose: '10:05 PM', closingHour: 22, closingMin: 5 },
  'Marikina-Pasig':       { lastEastbound: '10:03 PM', lastWestbound: '9:03 PM',    gatesClose: '10:08 PM', closingHour: 22, closingMin: 8 },
  'Antipolo':             { lastEastbound: '— (Terminal)', lastWestbound: '9:00 PM', gatesClose: '10:15 PM', closingHour: 22, closingMin: 15 },
};

export function StationMap({ onDataRefresh }: { onDataRefresh?: () => void } = {}) {
  const [stations, setStations] = useState<any[]>(LRT2_STATIONS);
  const [hoveredStation, setHoveredStation] = useState<any | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const fetchStations = async () => {
      const { data } = await supabase.schema('Analytics').from('predictive_topological_route_map').select('*');
      if (data) {
        const updatedStations = stations.map(mockStation => {
          const mNorm = mockStation.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          const matchingRows = (data as any[]).filter(r => {
            const rNorm = (r.station_name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return rNorm === mNorm || rNorm.includes(mNorm) || mNorm.includes(rNorm);
          });

          if (matchingRows.length > 0) {
            let maxCap = 0;
            let peakRow = matchingRows[0];
            let isCritical = false;
            let isWarning = false;

            const entryRow = matchingRows.find(r => r.flow_type === 'entry') || matchingRows[0];
            const exitRow = matchingRows.find(r => r.flow_type === 'exit') || matchingRows[0];

            matchingRows.forEach(row => {
              const cap = Number(row.capacity_percentage || 0);
              if (cap > maxCap) {
                maxCap = cap;
                peakRow = row;
              }
              if (row.status_classification === 'Critical') isCritical = true;
              if (row.status_classification === 'Warning') isWarning = true;
            });

            const derivedStatus = (isCritical || maxCap >= 90) ? 'Critical' : (isWarning || maxCap >= 80) ? 'Warning' : 'Normal';

            return {
              ...mockStation,
              currentOccupancy: peakRow.current_occupancy,
              predictedOccupancy: peakRow.predicted_occupancy,
              threshold: peakRow.threshold,
              entryPredicted: Number(entryRow.predicted_occupancy || 0),
              entryThreshold: Number(entryRow.threshold || 1500),
              exitPredicted: Number(exitRow.predicted_occupancy || 0),
              exitThreshold: Number(exitRow.threshold || 500),
              statusClassification: derivedStatus,
              capacityPercentage: Math.round(maxCap),
            };
          }
          return mockStation;
        });
        setStations(updatedStations);
        onDataRefresh?.();
      }
    };
    fetchStations();
    const interval = setInterval(fetchStations, 10000);
    return () => clearInterval(interval);
  }, [onDataRefresh]);

  const TOOLTIP_W = 340;
  const TOOLTIP_H = 210;
  const OFFSET = 20;

  const getTooltipStyle = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { x, y } = mousePosition;

    const left = x + OFFSET + TOOLTIP_W > vw
      ? Math.max(12, x - OFFSET - TOOLTIP_W)
      : Math.min(vw - TOOLTIP_W - 12, x + OFFSET);

    const top = y + OFFSET + TOOLTIP_H > vh
      ? Math.max(12, y - OFFSET - TOOLTIP_H)
      : Math.min(vh - TOOLTIP_H - 12, y + OFFSET);

    return { left, top };
  };

  const getStatusColor = (status: string) => {
    if (status === 'Critical') return { fill: '#EF4444', glow: 'rgba(239,68,68,0.55)',  text: '#fff', label: 'Critical' };
    if (status === 'Warning')  return { fill: '#F59E0B', glow: 'rgba(245,158,11,0.55)', text: '#000', label: 'Warning'  };
    return                            { fill: '#22C55E', glow: 'rgba(34,197,94,0.55)',  text: '#fff', label: 'Normal'   };
  };

  return (
    <div
      className="h-full rounded-lg border border-[#F2F2F2] flex flex-col overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.06)] relative bg-gradient-to-br from-purple-50 via-white to-purple-50 station-map-container"
      onMouseMove={(e) => setMousePosition({ x: e.clientX, y: e.clientY })}
    >
      {/* Grid overlay */}
      <div className="absolute inset-0 opacity-[0.15] pointer-events-none">
        <svg width="100%" height="100%">
          <defs>
            <pattern id="sg" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#4B0082" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#sg)" />
        </svg>
      </div>

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-6 pt-2 pb-0 shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[#4B0082] text-base tracking-widest uppercase" style={{ fontWeight: 600 }}>
              LRT-2 Forecasted Surge Map
            </span>
          </div>
          <p className="text-gray-500 text-xs">
            Station nodes show ML-forecasted capacity for the next 30 min
          </p>
        </div>


      </div>

      {/* ── Arch Route Map ── */}
      <div className="relative flex-1 min-h-0 px-3 pb-3 -mt-32 overflow-x-auto hide-scrollbar">
        <div className="w-full h-full min-w-[550px]">
          <svg
            viewBox="-50 -30 1100 790"
            className="w-full h-full"
            preserveAspectRatio="xMidYMid meet"
            style={{ overflow: 'visible' }}
          >
          <defs>
            <path id="arch-motion-path" d={ARCH_PATH} />
          </defs>

          {/* Track glow */}
          <path
            d={ARCH_PATH}
            fill="none"
            stroke="rgba(128,0,128,0.25)"
            strokeWidth={22}
            strokeLinecap="round"
          />

          {/* Main track */}
          <path
            d={ARCH_PATH}
            fill="none"
            stroke="#c084fc"
            strokeWidth={8}
            strokeLinecap="round"
          />

          {/* Animated flow dots */}
          {[0, 2, 4].map((beginSec, i) => (
            <circle key={`flow-${i}`} r={5} fill="#4B0082" opacity={0.75}>
              <animateMotion dur="6s" repeatCount="indefinite" begin={`${beginSec}s`}>
                <mpath href="#arch-motion-path" />
              </animateMotion>
            </circle>
          ))}

          {/* Stations */}
          {stations.map((station, index) => {
            const t = index / (stations.length - 1);
            const { x: cx, y: cy } = bezierPoint(t);
            const { nx, ny } = getOutwardNormal(t);
            const pct = Number(station.capacityPercentage || 0);
            const colors = getStatusColor(station.statusClassification);
            const isTerminal = index === 0 || index === stations.length - 1;
            const r = isTerminal ? TERMINAL_R : DOT_R;

            const labelDist = isTerminal ? LABEL_DIST + 16 : LABEL_DIST;
            const lx = cx + nx * labelDist;
            const ly = cy + ny * labelDist;

            const tickStartX = cx + nx * (r + 4);
            const tickStartY = cy + ny * (r + 4);
            const tickEndX   = cx + nx * (labelDist - 14);
            const tickEndY   = cy + ny * (labelDist - 14);

            const anchor = nx < -0.15 ? 'end' : nx > 0.15 ? 'start' : 'middle';

            return (
              <g
                key={station.id}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredStation(station)}
                onMouseLeave={() => setHoveredStation(null)}
              >
                {/* Tick line */}
                <line
                  x1={tickStartX} y1={tickStartY}
                  x2={tickEndX}   y2={tickEndY}
                  stroke="rgba(160,130,210,0.55)"
                  strokeWidth={1.5}
                  strokeDasharray="4,3"
                />

                {/* Pulsing glow ring for elevated stations (75% capacity and above) */}
                {pct >= 75 && (
                  <motion.circle
                    cx={cx} cy={cy}
                    fill="none"
                    stroke={colors.fill}
                    strokeWidth={2.5}
                    animate={{
                      r: [r + 5, r + 11, r + 5],
                      opacity: [0.25, 0.6, 0.25],
                    }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}

                {/* Soft white halo */}
                <circle cx={cx} cy={cy} r={r + 4} fill="white" opacity={0.22} />

                {/* Main station bubble */}
                <motion.circle
                  cx={cx} cy={cy} r={r}
                  fill={colors.fill}
                  stroke="white"
                  strokeWidth={isTerminal ? 4 : 3}
                  whileHover={{ r: r + 5 } as any}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  style={{ filter: `drop-shadow(0 0 8px ${colors.glow})` }}
                />

                {/* % inside bubble */}
                <text
                  x={cx} y={cy + 1}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={colors.text}
                  fontSize={12}
                  fontWeight="800"
                  fontFamily="'Courier New', monospace"
                  style={{ pointerEvents: 'none' }}
                >
                  {Math.round(pct)}%
                </text>

                {/* Station name */}
                <text
                  x={lx} y={ly}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  fill={hoveredStation?.id === station.id ? '#800080' : '#1f2937'}
                  fontSize={isTerminal ? 15 : 13.5}
                  fontWeight="700"
                  fontFamily="sans-serif"
                  style={{ transition: 'fill 0.15s', pointerEvents: 'none' }}
                >
                  {station.name}
                </text>

                {/* Direction label for terminal stations — placed directly below the bubble */}
                {index === 0 && (
                  <text
                    x={cx} y={cy + r + 30}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#800080"
                    fontSize={11}
                    fontWeight="600"
                    fontFamily="sans-serif"
                    letterSpacing="1"
                    style={{ pointerEvents: 'none' }}
                  >
                    ◀ WESTBOUND
                  </text>
                )}
                {index === stations.length - 1 && (
                  <text
                    x={cx} y={cy + r + 30}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#800080"
                    fontSize={11}
                    fontWeight="600"
                    fontFamily="sans-serif"
                    letterSpacing="1"
                    style={{ pointerEvents: 'none' }}
                  >
                    EASTBOUND ▶
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        </div>
      </div>

      {/* ── Hover Tooltip ── */}
      <AnimatePresence>
        {hoveredStation && (() => {
          const pct = Math.round(Number(hoveredStation.capacityPercentage || 0));
          const colors = getStatusColor(hoveredStation.statusClassification);
          const entryPax = Number(hoveredStation.entryPredicted ?? hoveredStation.predictedOccupancy ?? 0);
          const entryThresh = Number(hoveredStation.entryThreshold ?? hoveredStation.threshold ?? 1500);
          const exitPax = Number(hoveredStation.exitPredicted ?? hoveredStation.predictedOccupancy ?? 0);
          const exitThresh = Number(hoveredStation.exitThreshold ?? hoveredStation.threshold ?? 500);

          return (
            <motion.div
              className="fixed bg-[#FAFAFA] text-slate-800 rounded-[12px] p-4 shadow-[0_12px_36px_rgba(0,0,0,0.14)] z-[9999] pointer-events-none min-w-[320px] sm:min-w-[340px] max-w-[92vw] border border-[#E5E7EB] font-['Inter']"
              style={getTooltipStyle()}
              initial={{ opacity: 0, scale: 0.92, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.15 }}
            >
              {/* Header: Station Name & Badge */}
              <div className="flex items-center justify-between pb-2.5 border-b border-[#F0F0F0] mb-3 gap-3">
                <h3 className="font-bold text-[#1D293D] text-[14px] tracking-wide leading-snug flex-1 min-w-0 pr-1 truncate">
                  {hoveredStation.name}
                </h3>
                <span
                  className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-[4px] uppercase tracking-widest shrink-0"
                  style={{
                    backgroundColor: `${colors.fill}18`,
                    color: colors.fill,
                    border: `1px solid ${colors.fill}40`,
                  }}
                >
                  {colors.label}
                </span>
              </div>

              {/* Volume Breakdown: Entry & Exit */}
              <div className="space-y-2.5">
                {/* Entry Flow */}
                <div className="bg-white p-3 rounded-[8px] border border-[#E5E7EB] shadow-2xs">
                  <div className="flex justify-between items-center text-xs mb-1 gap-4">
                    <span className="text-[#1D293D] font-bold text-[12px] flex items-center gap-1.5 shrink-0">
                      <span className="w-2 h-2 rounded-full bg-[#4B0082] inline-block shrink-0"></span>
                      Entry Volume (Boarding)
                    </span>
                    <span className="font-extrabold text-[13px] text-[#4B0082] shrink-0 text-right">
                      {entryPax.toLocaleString()} pax
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-slate-400 pl-3.5 font-medium">
                    <span>Threshold Limit</span>
                    <span className="font-semibold text-slate-600">{entryThresh.toLocaleString()} pax</span>
                  </div>
                </div>

                {/* Exit Flow */}
                <div className="bg-white p-3 rounded-[8px] border border-[#E5E7EB] shadow-2xs">
                  <div className="flex justify-between items-center text-xs mb-1 gap-4">
                    <span className="text-[#1D293D] font-bold text-[12px] flex items-center gap-1.5 shrink-0">
                      <span className="w-2 h-2 rounded-full bg-[#3B82F6] inline-block shrink-0"></span>
                      Exit Volume (Alighting)
                    </span>
                    <span className="font-extrabold text-[13px] text-[#3B82F6] shrink-0 text-right">
                      {exitPax.toLocaleString()} pax
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-slate-400 pl-3.5 font-medium">
                    <span>Threshold Limit</span>
                    <span className="font-semibold text-slate-600">{exitThresh.toLocaleString()} pax</span>
                  </div>
                </div>

                {/* Total Capacity Usage */}
                <div className="pt-2 border-t border-[#F0F0F0] mt-2.5">
                  <div className="flex justify-between items-center text-xs mb-1.5">
                    <span className="text-slate-500 font-semibold text-[11px]">Peak Capacity Usage</span>
                    <span className="font-extrabold text-xs" style={{ color: colors.fill }}>
                      {pct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, pct)}%`,
                        backgroundColor: colors.fill,
                      }}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}