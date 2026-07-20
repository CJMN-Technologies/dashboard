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

export function StationMap() {
  const [stations, setStations] = useState<any[]>(LRT2_STATIONS);
  const [hoveredStation, setHoveredStation] = useState<any | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const fetchStations = async () => {
      const { data } = await supabase.schema('Analytics').from('predictive_topological_route_map').select('*');
      if (data) {
        const updatedStations = LRT2_STATIONS.map(mockStation => {
          const liveData = data.find(d => d.station_name.toLowerCase() === mockStation.name.toLowerCase() || d.station_id === mockStation.id);
          if (liveData) {
            return {
              ...mockStation,
              currentOccupancy: liveData.current_occupancy,
              predictedOccupancy: liveData.predicted_occupancy,
              threshold: liveData.threshold,
              statusClassification: liveData.status_classification,
              capacityPercentage: liveData.capacity_percentage,
            };
          }
          return mockStation;
        });
        setStations(updatedStations);
      }
    };
    fetchStations();
    const interval = setInterval(fetchStations, 10000);
    return () => clearInterval(interval);
  }, []);

  const TOOLTIP_W = 240;
  const TOOLTIP_H = 145;
  const OFFSET = 18;

  const getTooltipStyle = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { x, y } = mousePosition;

    const left = x + OFFSET + TOOLTIP_W > vw
      ? x - OFFSET - TOOLTIP_W
      : x + OFFSET;

    const top = y + OFFSET + TOOLTIP_H > vh
      ? y - OFFSET - TOOLTIP_H
      : y + OFFSET;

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
            Station nodes show ML-forecasted capacity for the next 60 min
          </p>
        </div>


      </div>

      {/* ── Arch Route Map ── */}
      <div className="relative flex-1 min-h-0 px-3 pb-3 -mt-32">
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

                {/* Pulsing glow ring for elevated stations */}
                {pct >= 60 && (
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

      {/* ── Hover Tooltip ── */}
      <AnimatePresence>
        {hoveredStation && (() => {
          const pct = Number(hoveredStation.capacityPercentage || 0);
          const colors = getStatusColor(hoveredStation.statusClassification);
          return (
            <motion.div
              className="fixed bg-white rounded-lg p-4 shadow-2xl z-50 pointer-events-none min-w-[220px]"
              style={{
                ...getTooltipStyle(),
                border: `2px solid ${colors.fill}`,
              }}
              initial={{ opacity: 0, scale: 0.88, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={{ duration: 0.15 }}
            >
              <div className="absolute top-0 left-0 right-0 h-1 rounded-t-xl" style={{ backgroundColor: colors.fill }} />
              <h3 className="font-bold text-[#4B0082] mb-2 text-sm mt-1">{hoveredStation.name}</h3>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-6">
                  <span className="text-gray-500">Capacity Level</span>
                  <span className="font-bold" style={{ color: colors.fill }}>
                    {Math.round(pct)}% — {colors.label}
                  </span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-gray-500">Forecast Passengers</span>
                  <span className="font-semibold text-gray-800">
                    {hoveredStation.predictedOccupancy}/{hoveredStation.threshold}
                  </span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-gray-500">Live Passengers</span>
                  <span className="font-medium text-gray-600">
                    {hoveredStation.currentOccupancy}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}