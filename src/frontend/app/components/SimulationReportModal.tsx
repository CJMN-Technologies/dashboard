import { X, CheckCircle, Download, Shield, Clock } from 'lucide-react';
import { Button } from './ui/button';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { toast } from 'sonner';

interface SimulationResult {
  id: string;
  station: string;
  triggerType: string;
  startTime: string;
  duration: string;
  severity: string;
  forecastedPeak: string;
  timestamp: string;
}

interface SimulationReportModalProps {
  simulation: SimulationResult;
  onClose: () => void;
}

const forecastData = [
  { time: '13:00', capacity: 0 },
  { time: '13:30', capacity: 0 },
  { time: '14:00', capacity: 0 },
  { time: '14:30', capacity: 0 },
  { time: '15:00', capacity: 0 },
  { time: '15:30', capacity: 0 },
  { time: '16:00', capacity: 0 },
  { time: '16:30', capacity: 0 },
  { time: '17:00', capacity: 0 },
  { time: '17:30', capacity: 0 },
];

const CustomDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (payload.time === '15:00') {
    return (
      <g>
        <circle cx={cx} cy={cy} r={7} fill="#DC2626" stroke="#fff" strokeWidth={2} />
      </g>
    );
  }
  return null;
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-[#F2F2F2] rounded px-3 py-2 shadow-md">
        <p className="text-xs font-semibold text-[#4B0082]">{label}</p>
        <p className="text-xs text-gray-600">{payload[0].value}% Capacity</p>
      </div>
    );
  }
  return null;
};

export function SimulationReportModal({ simulation, onClose }: SimulationReportModalProps) {
  const handleApprove = () => {
    toast.success('Protocol Approved', {
      description: `Dispatch orders issued for ${simulation.station}.`,
    });
    onClose();
  };

  const handleAcknowledge = () => {
    toast.info('Report Acknowledged', {
      description: 'Logged to operations record.',
    });
    onClose();
  };

  const handleExportPDF = () => {
    toast('Export initiated', {
      description: 'Simulation report PDF is being prepared.',
    });
  };

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,24,72,0.45)', backdropFilter: 'blur(2px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Modal Panel */}
      <div className="relative bg-white rounded-lg border border-gray-100 shadow-[0_8px_30px_rgba(0,0,0,0.06)] w-full max-w-4xl mx-4 flex flex-col overflow-hidden">

        {/* ── Modal Header ─────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-8 py-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-[#800080]" />
            <span className="text-xs tracking-[0.18em] text-[#800080] uppercase" style={{ fontWeight: 600 }}>
              Simulation Report
            </span>
            <span className="text-gray-300 mx-1">|</span>
            <h2 className="text-sm tracking-[0.14em] text-[#4B0082] uppercase" style={{ fontWeight: 600 }}>
              Forecast &amp; Actions
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Top Metrics Bar ───────────────────────────────────────── */}
        <div className="grid grid-cols-4 divide-x divide-gray-100 border-b border-gray-100 bg-gray-50/60">
          {[
            { label: 'HUB', value: simulation.station.replace(' Station', ' Station').toUpperCase() },
            { label: 'TRIGGER', value: simulation.triggerType.toUpperCase() },
            { label: 'PEAK', value: simulation.forecastedPeak.toUpperCase() },
            { label: 'SURGE', value: 'N/A' },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col items-center justify-center py-5 px-4 gap-1">
              <span className="text-[10px] font-semibold tracking-[0.18em] text-gray-400 uppercase">
                {label}
              </span>
              <span className="text-sm font-bold text-[#4B0082] text-center leading-tight">
                {value}
              </span>
            </div>
          ))}
        </div>

        {/* ── Body: Two Columns ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 divide-x divide-gray-100 px-0">

          {/* Left — Prescriptive Protocol */}
          <div className="px-8 py-7">
            <p className="text-[10px] font-bold tracking-[0.2em] text-gray-400 uppercase mb-5">
              Prescriptive Protocol
            </p>
            <ul className="space-y-4">
              {[
                'No prescriptive protocols available for this placeholder simulation.',
              ].map((action, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-[3px] w-5 h-5 rounded-full bg-[#4B0082]/8 border border-[#4B0082]/15 text-[#4B0082] flex items-center justify-center shrink-0 text-[10px] font-bold">
                    {i + 1}
                  </span>
                  <span className="text-sm text-gray-700 leading-snug">{action}</span>
                </li>
              ))}
            </ul>

            {/* Simulation meta */}
            <div className="mt-8 pt-6 border-t border-gray-100 space-y-2">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Clock className="w-3 h-3" />
                <span>Start Time: <span className="font-semibold text-gray-700">{simulation.startTime}</span></span>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <Clock className="w-3 h-3" />
                <span>Duration: <span className="font-semibold text-gray-700">{simulation.duration}</span></span>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span className="inline-block w-3 h-3 rounded-full bg-amber-400" />
                <span>Severity / Reach: <span className="font-semibold text-gray-700">{simulation.severity}</span></span>
              </div>
            </div>
          </div>

          {/* Right — Forecast Timeline */}
          <div className="px-8 py-7 flex flex-col">
            <p className="text-[10px] font-bold tracking-[0.2em] text-gray-400 uppercase mb-5">
              Forecast Timeline
            </p>

            {/* Line Chart */}
            <div className="flex-1" style={{ minHeight: 190 }}>
              <ResponsiveContainer width="100%" height={190}>
                <LineChart data={forecastData} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 10, fill: '#9ca3af' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 10, fill: '#9ca3af' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  {/* Critical threshold line */}
                  <ReferenceLine y={80} stroke="#E76811" strokeDasharray="4 3" strokeWidth={1.5} />
                  {/* Peak trigger line */}
                  <ReferenceLine
                    x="15:00"
                    stroke="#DC2626"
                    strokeDasharray="4 3"
                    strokeWidth={1.5}
                    label={{ value: 'Trigger', position: 'insideTopRight', fontSize: 9, fill: '#DC2626', fontWeight: 700, dy: -4 }}
                  />
                  {/* 30-min proactive window shading via ReferenceLine pair */}
                  <ReferenceLine
                    x="14:30"
                    stroke="#800080"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                    label={{ value: 'Proactive Window', position: 'insideTopLeft', fontSize: 9, fill: '#800080', fontWeight: 600, dy: 14 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="capacity"
                    stroke="#001848"
                    strokeWidth={2.5}
                    dot={<CustomDot />}
                    activeDot={{ r: 5, fill: '#001848' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Chart legend */}
            <div className="flex items-center gap-4 mt-2 mb-5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-0.5 bg-[#001848]" />
                <span className="text-[10px] text-gray-500">Forecasted Capacity</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-px border-t-2 border-dashed border-[#E76811]" />
                <span className="text-[10px] text-gray-500">80% Threshold</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full bg-[#DC2626]" />
                <span className="text-[10px] text-gray-500">Peak Trigger</span>
              </div>
            </div>

            {/* ML Validation Status Box */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 px-5 py-4 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-[10px] font-bold tracking-[0.16em] text-gray-400 uppercase">
                  ML Validation
                </p>
                <p className="text-sm font-bold text-[#001848]">HIGH CONFIDENCE</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-xs font-semibold tracking-wide text-amber-600 uppercase">
                  Pending Approval
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Footer ───────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-8 py-5 border-t border-gray-100 bg-gray-50/40">
          <div className="flex items-center gap-3">
            <Button
              onClick={handleApprove}
              className="bg-[#4B0082] hover:bg-[#3a0066] text-white px-6 py-2 h-auto text-sm tracking-wide"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Approve Protocol
            </Button>
            <Button
              variant="outline"
              onClick={handleAcknowledge}
              className="border-[#4B0082] text-[#4B0082] hover:bg-[#4B0082] hover:text-white px-6 py-2 h-auto text-sm tracking-wide"
            >
              Acknowledge
            </Button>
          </div>
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#4B0082] transition-colors underline underline-offset-2"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>
    </div>
  );
}