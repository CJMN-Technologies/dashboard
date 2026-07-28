import { useState, useMemo, useEffect, type ReactNode } from 'react';
import {
  Play, FileText, Clock, Activity, AlertTriangle,
  MapPin, SlidersHorizontal, Archive, Settings, ChevronDown, X,
  CheckCircle2, Circle, TrendingUp, Layers, Info,
  UserCheck, Loader2, CheckCheck, ShieldCheck,
  CloudRain, GraduationCap, Zap, Bus, CalendarDays, AlertOctagon, Building2
} from 'lucide-react';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { LRT2_STATIONS } from '../data/mockData';
import { toast } from 'sonner';
import { SimulationReportModal } from './SimulationReportModal';
import { supabase } from '../../../backend/supabase';

/* ── Types ──────────────────────────────────────────────────── */
interface SimulationResult {
  id: string;
  runNumber: number;
  station: string;
  triggerType: string;
  startTime: string;
  duration: string;
  severity: string;
  forecastedPeak: string;
  peakValue: number;
  dateLabel: string;
  timestamp: string;
  archived: boolean;
  status?: string;
}

type ExecutionStatus = 'idle' | 'pending' | 'executed';

/* ─── Semantic tier: driven purely by forecasted peak value ─── */
interface SemanticTier {
  barColor: string;
  peakText: string;
  tagBg: string;
  tagText: string;
  tagBorder: string;
  tagDot: string;
}

const semanticTier = (v: number): SemanticTier => {
  if (v >= 85) return {
    barColor: '#EF4444',
    peakText: 'text-[#EF4444]',
    tagBg: 'bg-red-50',
    tagText: 'text-red-700',
    tagBorder: 'border-red-200',
    tagDot: 'bg-[#EF4444]',
  };
  if (v >= 70) return {
    barColor: '#F59E0B',
    peakText: 'text-[#F59E0B]',
    tagBg: 'bg-amber-50',
    tagText: 'text-amber-700',
    tagBorder: 'border-amber-200',
    tagDot: 'bg-[#F59E0B]',
  };
  return {
    barColor: '#22C55E',
    peakText: 'text-[#22C55E]',
    tagBg: 'bg-green-50',
    tagText: 'text-green-700',
    tagBorder: 'border-green-200',
    tagDot: 'bg-[#22C55E]',
  };
};

/* ── Risk estimator based on severity + trigger type ─────────── */
const estimateRisk = (sev: string, trigger: string): { score: number; label: string; color: string; bg: string; border: string } => {
  const sevScore: Record<string, number> = { Localized: 1, Moderate: 2, Severe: 3, Widespread: 4 };
  const trigScore: Record<string, number> = {
    'Partial Station Closure': 2,
    'Reduced Fleet Deployment': 2,
    'LGU Class Suspension': 2,
    'University Campus Event': 3,
    'Severe Weather Advisory': 3,
    'Public Transport Strike': 4,
    'Holiday / Long Weekend Surge': 4,
  };
  const s = sevScore[sev] ?? 0;
  const t = trigScore[trigger] ?? 0;
  const raw = (s + t) / 8;
  const pct = Math.min(Math.round(raw * 100), 98);
  if (pct >= 65) return { score: pct, label: 'High Risk', color: '#EF4444', bg: 'bg-red-50', border: 'border-red-200' };
  if (pct >= 40) return { score: pct, label: 'Moderate Risk', color: '#F59E0B', bg: 'bg-amber-50', border: 'border-amber-200' };
  return { score: pct || 12, label: 'Low Risk', color: '#22C55E', bg: 'bg-green-50', border: 'border-green-200' };
};

/* ── Forecast icon ────────────────────────────────────────────── */
function ForecastIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none"
      stroke="#4B0082" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <line x1="2" y1="16" x2="18" y2="16" strokeOpacity="0.3" />
      <polyline points="2.5,14 6,10.5 10,12 15,5.5" />
      <circle cx="15" cy="5.5" r="1.6" fill="#4B0082" stroke="none" />
      <circle cx="2.5" cy="14" r="1" fill="#4B0082" stroke="none" />
    </svg>
  );
}

/* ── Archive icon ─────────────────────────────────────────────��� */
function ArchiveIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none"
      stroke="#4B0082" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="16" height="4" rx="1" />
      <path d="M3 7v9a1 1 0 001 1h12a1 1 0 001-1V7" />
      <path d="M8 11h4" />
    </svg>
  );
}

/* ── Execution Status Pipeline (per simulation card) ─────────── */
function SimExecPipeline({
  status,
  onApprove,
  onMarkExecuted,
  onCancel,
}: {
  status: ExecutionStatus;
  onApprove: () => void;
  onMarkExecuted: () => void;
  onCancel: () => void;
}) {
  if (status === 'idle') {
    return null;
  }

  return (
    <div
      className={`mt-2 rounded-lg border px-2.5 py-2 ${status === 'pending' ? 'bg-gray-50 border-gray-200' : 'bg-green-50 border-green-200'}`}
    >
      {/* Pipeline dots row */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {/* Step 1: Approved */}
        <div className="flex items-center gap-1">
          <div className="w-3.5 h-3.5 rounded-full bg-[#4B0082] flex items-center justify-center shrink-0">
            <CheckCheck className="w-2 h-2 text-white" />
          </div>
          <span className="text-[8px] font-bold text-[#4B0082] uppercase tracking-wide whitespace-nowrap">Approved</span>
        </div>

        <div className={`h-px w-4 shrink-0 ${status === 'pending' ? 'bg-gray-300' : 'bg-green-400'}`} />

        {/* Step 2: Ground status */}
        <div className="flex items-center gap-1">
          {status === 'pending' ? (
            <>
              <div className="w-3.5 h-3.5 rounded-full bg-gray-400 flex items-center justify-center shrink-0 animate-pulse">
                <Loader2 className="w-2 h-2 text-white" />
              </div>
              <span className="text-[8px] font-bold text-gray-600 uppercase tracking-wide whitespace-nowrap">
                Pending Ground Execution
              </span>
            </>
          ) : (
            <>
              <div className="w-3.5 h-3.5 rounded-full bg-green-500 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-2 h-2 text-white" />
              </div>
              <span className="text-[8px] font-bold text-green-700 uppercase tracking-wide whitespace-nowrap">
                Executed by Station Manager
              </span>
            </>
          )}
        </div>
      </div>

      {/* CTA */}
      {status === 'pending' && (
        <div className="mt-2 flex items-center gap-2">
          <button
            onClick={onMarkExecuted}
            className="flex-1 flex items-center justify-center gap-1 text-[9px] font-bold uppercase tracking-wide bg-gray-500 hover:bg-gray-600 text-white rounded-md py-1 transition-colors"
          >
            <UserCheck className="w-3 h-3" />
            Confirm Execution
          </button>
          <button
            onClick={onCancel}
            className="flex-1 flex items-center justify-center gap-1 text-[9px] font-bold uppercase tracking-wide border border-red-300 text-red-500 hover:bg-red-500 hover:text-white rounded-md py-1 transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
      {status === 'executed' && (
        <div className="mt-1.5 flex items-center justify-center gap-1 text-[9px] font-bold text-green-600 uppercase tracking-wide">
          <CheckCircle2 className="w-3 h-3" />
          Ground Execution Complete
        </div>
      )}
    </div>
  );
}

/* ── Seed data ──────────────────────────────────────────────── */
const SEED_SIMULATIONS: SimulationResult[] = [];

const INCIDENT_TYPES = [
  'Severe Weather Advisory',
  'LGU Class Suspension',
  'University Campus Event',
  'Public Transport Strike',
  'Holiday / Long Weekend Surge',
  'Reduced Fleet Deployment',
  'Partial Station Closure',
];
const DURATIONS = ['1 Hour', '2 Hours', '3 Hours', '4 Hours', '6 Hours', '12 Hours', '24 Hours'];
const SEVERITIES = ['Localized', 'Moderate', 'Severe', 'Widespread'];
const DATE_OPTIONS = ['Today', 'Last 7 Days', 'Last Month', 'All Time'];

const TIME_OPTIONS = [
  '05:00', '05:30', '06:00', '06:30', '07:00', '07:30',
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
  '20:00', '20:30', '21:00', '21:30', '22:00',
];

export function SimulatorSandbox() {
  const [simulations, setSimulations] = useState<SimulationResult[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [simExecutionStatus, setSimExecutionStatus] = useState<Record<string, ExecutionStatus>>({});

  const fetchIncidents = async () => {
    // We will keep simulations in memory for the sandbox
  };

  useEffect(() => {
    // Initial fetch empty
  }, []);

  /* form state */
  const [selectedStation, setSelectedStation] = useState('');
  const [incidentType, setIncidentType] = useState('');
  const [startTime, setStartTime] = useState('');
  const [duration, setDuration] = useState('');
  const [severity, setSeverity] = useState('');
  const [isRunning, setIsRunning] = useState(false);

  /* filter state */
  const [filterStation, setFilterStation] = useState('All');
  const [filterTrigger, setFilterTrigger] = useState('All');
  const [filterDate, setFilterDate] = useState('Last Month');

  const [activeReport, setActiveReport] = useState<SimulationResult | null>(null);

  const stationOptions = useMemo(() => {
    const s = new Set(simulations.filter(s => !s.archived).map(s => s.station));
    return ['All', ...Array.from(s)];
  }, [simulations]);

  const triggerOptions = useMemo(() => {
    const t = new Set(simulations.filter(s => !s.archived).map(s => s.triggerType));
    return ['All', ...Array.from(t)];
  }, [simulations]);

  const filtered = useMemo(() => simulations.filter(s => {
    if (s.archived) return false;
    if (filterStation !== 'All' && s.station !== filterStation) return false;
    if (filterTrigger !== 'All' && s.triggerType !== filterTrigger) return false;
    return true;
  }), [simulations, filterStation, filterTrigger]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleArchive = async () => {
    if (selectedIds.size === 0) { toast.error('No runs selected to archive.'); return; }
    
    setSimulations(prev => prev.filter(s => !selectedIds.has(s.id)));
    toast.success(`${selectedIds.size} run${selectedIds.size > 1 ? 's' : ''} removed from Sandbox.`);
    setSelectedIds(new Set());
  };

  const handleSubmit = async () => {
    if (!selectedStation || !incidentType || !startTime || !duration || !severity) {
      toast.error('Please fill in all simulation parameters');
      return;
    }
    setIsRunning(true);
    
    let p_weather_score = 0.0;
    let p_academic_score = 0.0;
    let p_civic_score = 0.0;
    const sevMap: Record<string, number> = { 'Localized': 0.3, 'Moderate': 0.6, 'Severe': 0.8, 'Widespread': 1.0 };
    const mag = sevMap[severity] || 0.5;

    if (incidentType.includes('Weather')) p_weather_score = mag;
    else if (incidentType.includes('Class') || incidentType.includes('University')) p_academic_score = mag;
    else p_civic_score = mag;

    const { data, error } = await supabase.schema('Analytics').rpc('predictive_what_if_scenario_simulator', {
      p_station_name: selectedStation.replace(' Station', ''),
      p_day_of_week: new Date().getDay() || 1, // Default to Monday if Sunday (0)
      p_hour_period: startTime,
      p_flow_type: 'entry',
      p_weather_score: p_weather_score,
      p_academic_score: p_academic_score,
      p_civic_score: p_civic_score,
      p_baseline_override: null
    });

    if (error) {
      toast.error('Simulation failed', { description: error.message });
      setIsRunning(false);
      return;
    }

    const resultRow = Array.isArray(data) ? data[0] : data;
    const peakPct = resultRow?.simulated_forecasted_peak ? Math.round(resultRow.simulated_forecasted_peak) : 85;

    const newSim: SimulationResult = {
      id: Math.random().toString(36).substring(7),
      runNumber: simulations.length + 1,
      station: selectedStation,
      triggerType: incidentType,
      startTime: startTime,
      duration: duration,
      severity: severity,
      forecastedPeak: `${peakPct}%`,
      peakValue: peakPct,
      dateLabel: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
      archived: false,
      status: 'pending'
    };

    setSimulations(prev => [newSim, ...prev]);
    setActiveReport(newSim);
    setIsRunning(false);
    toast.success('Simulation computed successfully');
  };

  const handleApproveProtocol = async (id: string) => {
    setSimExecutionStatus(prev => ({ ...prev, [id]: 'pending' }));
  };

  const handleSimMarkExecuted = async (id: string) => {
    setSimExecutionStatus(prev => ({ ...prev, [id]: 'executed' }));
  };

  return (
    <>
      {activeReport && (
        <SimulationReportModal
          simulation={activeReport}
          onClose={() => setActiveReport(null)}
        />
      )}

      <div className="w-full flex gap-5 pb-6 items-start">

        {/* ═══════════════════════════════════════════════════════
            LEFT COLUMN — Configuration Console  (35%)
        ═══════════════════════════════════════════════════════ */}
        <div className="shrink-0 flex flex-col" style={{ width: '35%' }}>
          <div className="bg-white rounded-lg border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] flex flex-col" style={{ height: '680px' }}>
            {/* ── Console header ── */}
            <div className="px-6 pt-6 pb-5 border-b border-gray-100 shrink-0">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 shrink-0"><ForecastIcon size={20} /></div>
                <div>
                  <h2 className="text-base text-[#4B0082] tracking-widest leading-tight uppercase" style={{ fontWeight: 600 }}>
                    Predictive Scenario Simulator
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed mt-1.5">
                    Test hypothetical urban triggers to forecast station capacity and plan proactive crowd control.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-4 w-fit bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[10px] tracking-widest text-emerald-900 uppercase font-bold">ML Engine Ready</span>
              </div>
            </div>

            {/* ── Input grid ── */}
            <div className="px-6 pt-5 pb-4 flex flex-col gap-4 flex-1 overflow-y-auto slim-scroll">

              {/* Row 1: Station + Trigger */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-[0.14em] text-black opacity-40 uppercase flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Station
                  </Label>
                  <Select value={selectedStation} onValueChange={setSelectedStation}>
                    <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-9 rounded-lg text-black">
                      <SelectValue placeholder="Choose station…" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200">
                      {LRT2_STATIONS.map(s => (
                        <SelectItem key={s.id} value={s.name} className="text-sm text-black">{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold tracking-[0.14em] text-black opacity-40 uppercase flex items-center gap-1">
                    <ChevronDown className="w-3 h-3" /> Trigger
                  </Label>
                  <Select value={incidentType} onValueChange={setIncidentType}>
                    <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-9 rounded-lg text-black">
                      <SelectValue placeholder="Select event…" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200">
                      {INCIDENT_TYPES.map(t => (
                        <SelectItem key={t} value={t} className="text-sm text-black">{t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-[10px] font-bold tracking-[0.14em] text-gray-300 uppercase">Parameters</span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>

              {/* Row 2: Time + Duration + Severity */}
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Time
                  </Label>
                  <Select value={startTime} onValueChange={setStartTime}>
                    <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-9 rounded-lg text-black">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200" position="popper" side="bottom">
                      {TIME_OPTIONS.map(t => <SelectItem key={t} value={t} className="text-sm text-black">{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1">
                    <Activity className="w-3 h-3" /> Duration
                  </Label>
                  <Select value={duration} onValueChange={setDuration}>
                    <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-9 rounded-lg text-black">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200">
                      {DURATIONS.map(d => <SelectItem key={d} value={d} className="text-sm text-black">{d}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Severity
                  </Label>
                  <Select value={severity} onValueChange={setSeverity}>
                    <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-9 rounded-lg text-black">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200">
                      {SEVERITIES.map(s => <SelectItem key={s} value={s} className="text-sm text-black">{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* ── Scenario Preview ── */}
              <div className="flex-1 flex flex-col gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-px bg-gray-100" />
                  <span className="text-[10px] font-bold tracking-[0.14em] text-gray-300 uppercase flex items-center gap-1">
                    <Layers className="w-3 h-3" /> Scenario Preview
                  </span>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>

                {/* Readiness Checklist */}
                <div className="bg-gray-50 rounded-lg border border-gray-100 px-4 py-3">
                  <p className="text-[10px] font-bold tracking-[0.14em] text-gray-400 uppercase mb-2.5">Configuration Checklist</p>
                  <div className="space-y-1.5">
                    {[
                      { label: 'Target Station', value: selectedStation },
                      { label: 'Trigger Event', value: incidentType },
                      { label: 'Start Time', value: startTime },
                      { label: 'Duration', value: duration },
                      { label: 'Severity Level', value: severity },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex items-center gap-2">
                        {value ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: '#22C55E' }} />
                        ) : (
                          <Circle className="w-3.5 h-3.5 shrink-0 text-gray-300" />
                        )}
                        <span className="text-[11px] text-gray-500 flex-1 truncate">{label}</span>
                        {value && (
                          <span className="text-[11px] font-semibold text-slate-700 truncate max-w-[100px]">
                            {value.replace(' Station', '')}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  {/* Progress bar */}
                  <div className="mt-3">
                    {(() => {
                      const filled = [selectedStation, incidentType, startTime, duration, severity].filter(Boolean).length;
                      const pct = (filled / 5) * 100;
                      return (
                        <>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[9px] font-bold tracking-widest text-slate-500 uppercase">Readiness</span>
                            <span className="text-[10px] font-bold text-slate-700">{filled}/5</span>
                          </div>
                          <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%`, background: pct === 100 ? '#4B0082' : '#9370DB' }}
                            />
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Risk Estimate */}
                {severity && incidentType ? (() => {
                  const risk = estimateRisk(severity, incidentType);
                  return (
                    <div className={`rounded-lg border px-4 py-3 ${risk.bg} ${risk.border}`}>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[10px] font-bold tracking-[0.14em] text-gray-500 uppercase flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" /> Estimated Risk
                        </p>
                        <span className="text-[11px] font-black px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: risk.color }}>
                          {risk.label}
                        </span>
                      </div>
                      <div className="h-2 bg-white/60 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${risk.score}%`, backgroundColor: risk.color }}
                        />
                      </div>
                      <p className="text-[10px] text-gray-500 mt-1.5 text-right font-semibold">{risk.score}% projected load factor</p>
                    </div>
                  );
                })() : (
                  <div className="rounded-lg border border-dashed border-gray-200 px-4 py-4 flex flex-col items-center justify-center gap-2 text-center">
                    <Info className="w-5 h-5 text-gray-300" />
                    <p className="text-[11px] text-gray-400 leading-snug">
                      Select a <span className="font-semibold text-gray-500">Trigger</span> and <span className="font-semibold text-gray-500">Severity</span> to see an estimated risk projection.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* ── Action button ── */}
            <div className="px-6 pb-6 pt-1 flex justify-end shrink-0 border-t border-gray-100">
              <Button
                onClick={handleSubmit}
                disabled={isRunning}
                className="bg-[#4B0082] hover:bg-[#3b0066] disabled:opacity-60 text-white px-5 h-9 text-xs font-bold rounded-lg shadow-sm flex items-center gap-2 transition-all whitespace-nowrap mt-4"
              >
                {isRunning ? (
                  <><span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Running…</>
                ) : (
                  <><Play className="w-3.5 h-3.5 fill-white" /> Run Surge Simulation</>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════
            RIGHT COLUMN — Simulation Archive  (65%)
        ═══════════════════════════════════════════════════════ */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="bg-white rounded-lg border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] flex flex-col overflow-hidden" style={{ height: '680px' }}>
            {/* ── Archive header ── */}
            <div className="px-6 pt-5 pb-4 border-b border-gray-100 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ArchiveIcon size={17} />
                  <div>
                    <h3 className="text-base text-[#4B0082] tracking-widest leading-tight uppercase" style={{ fontWeight: 600 }}>
                      Recent Simulation Results
                    </h3>
                    <p className="text-[11px] text-black opacity-40 mt-0.5">Manage run clutter below.</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[10px] font-black rounded-full px-2 py-0.5 text-white bg-[#4B0082]">
                    {filtered.length} run{filtered.length !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              {/* Toolbar */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-gray-400 shrink-0" />

                <Select value={filterStation} onValueChange={setFilterStation}>
                  <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-8 rounded-lg w-auto min-w-[140px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-gray-200">
                    {stationOptions.map(o => (
                      <SelectItem key={o} value={o} className="text-sm">
                        {o === 'All' ? 'Filter Station: All' : o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={filterTrigger} onValueChange={setFilterTrigger}>
                  <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-8 rounded-lg w-auto min-w-[170px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-gray-200">
                    {triggerOptions.map(o => (
                      <SelectItem key={o} value={o} className="text-sm">
                        {o === 'All' ? 'Filter Trigger: All' : o}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={filterDate} onValueChange={setFilterDate}>
                  <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-8 rounded-lg w-auto min-w-[150px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white border-gray-200">
                    {DATE_OPTIONS.map(o => (
                      <SelectItem key={o} value={o} className="text-sm">Filter Date: {o}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  variant="outline"
                  onClick={handleArchive}
                  className="border-[#4B0082]/20 text-[#4B0082] hover:bg-[#4B0082] hover:text-white text-[10px] h-7 px-3 font-bold rounded-lg transition-colors shrink-0 flex items-center gap-1.5 ml-auto"
                >
                  <Archive className="w-3 h-3" />
                  Archive Selected
                  {selectedIds.size > 0 && (
                    <span className={`ml-1 w-3.5 h-3.5 rounded-full text-[8px] font-bold flex items-center justify-center transition-colors ${selectedIds.size > 0 ? 'bg-[#4B0082] text-white group-hover:bg-white group-hover:text-[#4B0082]' : ''}`}>
                      {selectedIds.size}
                    </span>
                  )}
                </Button>
              </div>

              <p className="text-[10px] text-slate-500 mt-2 flex items-center gap-1">
                <span className="w-3 h-3 rounded-full border border-slate-300 inline-flex items-center justify-center text-[8px] text-slate-500 font-bold">i</span>
                Use filters and archiving to reduce cluttering of submissions.
              </p>
            </div>

            {/* ── Scrollable results grid ── */}
            <div className="flex-1 overflow-y-auto p-5 slim-scroll">
              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-gray-400">
                  <Archive className="w-8 h-8 mb-2 opacity-30" />
                  <p className="text-sm">No results match the current filters.</p>
                </div>
              ) : (() => {
                /* Group by trigger type, preserving insertion order */
                const groups = filtered.reduce<Record<string, SimulationResult[]>>((acc, sim) => {
                  const key = sim.triggerType;
                  if (!acc[key]) acc[key] = [];
                  acc[key].push(sim);
                  return acc;
                }, {});

                return (
                  <div className="flex flex-col gap-6">
                    {Object.entries(groups).map(([trigger, sims]) => {
                      const meta = TRIGGER_META[trigger] ?? { ...DEFAULT_TRIGGER_META, label: trigger };
                      return (
                        <div key={trigger}>
                          {/* ── Group header ── */}
                          <div className="flex items-center gap-2.5 mb-3 px-3 py-2 rounded-lg border bg-[#4B0082]/5 border-[#4B0082]/15">
                            <span className="text-[#4B0082] opacity-70">{meta.icon}</span>
                            <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#4B0082]/60">
                              {meta.label}
                            </span>
                            <span
                              className="ml-auto text-[10px] font-black rounded-full px-2 py-0.5 text-white bg-[#4B0082]"
                            >
                              {sims.length} run{sims.length !== 1 ? 's' : ''}
                            </span>
                          </div>

                          {/* ── Cards grid ── */}
                          <div className="grid grid-cols-2 gap-4">
                            {sims.map(sim => {
                              const tier = semanticTier(sim.peakValue);
                              const stationShort = sim.station.replace(' Station', '');
                              const isSelected = selectedIds.has(sim.id);
                              const execStatus: ExecutionStatus = simExecutionStatus[sim.id] ?? 'idle';

                              return (
                                <div
                                  key={sim.id}
                                  className={`bg-white rounded-lg border transition-all duration-150 flex flex-col overflow-hidden cursor-pointer ${
                                    isSelected
                                      ? 'border-[#4B0082]/40 shadow-md ring-1 ring-[#4B0082]/20'
                                      : 'border-gray-100 shadow-sm hover:shadow-md hover:border-[#4B0082]/20'
                                  }`}
                                  onClick={() => toggleSelect(sim.id)}
                                >
                                  {/* Semantic accent bar */}
                                  <div className="h-[3px] w-full shrink-0" style={{ background: tier.barColor }} />

                                  <div className="p-4 flex flex-col gap-3 flex-1">
                                    {/* Top row */}
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="text-[10px] font-bold tracking-[0.14em] text-slate-400 uppercase mb-0.5">
                                          Station · Trigger
                                        </p>
                                        <h4 className="text-sm font-bold text-slate-800 truncate leading-tight">
                                          {stationShort}
                                        </h4>
                                        <p className="text-xs text-slate-500 font-semibold mt-0.5 truncate">{sim.triggerType}</p>
                                      </div>
                                      <div className="text-right shrink-0 flex flex-col items-end gap-1">
                                        <div className="flex items-center gap-1">
                                          {isSelected && (
                                            <span className="w-3.5 h-3.5 rounded-full bg-[#4B0082] flex items-center justify-center">
                                              <X className="w-2 h-2 text-white" />
                                            </span>
                                          )}
                                          <span className="text-[11px] font-bold text-slate-500 bg-gray-100 rounded-md px-2 py-0.5">
                                            #{String(sim.runNumber).padStart(2, '0')}
                                          </span>
                                        </div>
                                        <p className="text-[10px] text-slate-400">{sim.dateLabel}</p>
                                        <p className="text-[10px] text-slate-400">{sim.timestamp}</p>
                                      </div>
                                    </div>

                                    {/* Parameter badges */}
                                    <div className="flex flex-wrap gap-1.5">
                                      <span className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 text-slate-600 text-[10px] font-semibold rounded-md px-2 py-0.5">
                                        <Clock className="w-2.5 h-2.5" /> {sim.startTime}
                                      </span>
                                      <span className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 text-slate-600 text-[10px] font-semibold rounded-md px-2 py-0.5">
                                        <Activity className="w-2.5 h-2.5" /> {sim.duration}
                                      </span>
                                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold rounded-md px-2 py-0.5 border ${tier.tagBg} ${tier.tagText} ${tier.tagBorder}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${tier.tagDot}`} />
                                        {sim.severity}
                                      </span>
                                    </div>

                                    {/* Bottom: Forecasted Peak + View Report */}
                                    <div className="flex items-center justify-between pt-2.5 border-t border-gray-100 mt-auto">
                                      <div>
                                        <p className="text-[9px] font-bold tracking-[0.15em] text-slate-400 uppercase">
                                          Forecasted Peak
                                        </p>
                                        <p className={`text-xl font-black tracking-tight leading-tight ${tier.peakText}`}>
                                          {sim.forecastedPeak}
                                        </p>
                                      </div>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="border-[#4B0082]/20 text-[#4B0082] hover:bg-[#4B0082] hover:text-white text-[10px] h-7 px-3 font-bold rounded-lg transition-colors shrink-0"
                                        onClick={e => { e.stopPropagation(); setActiveReport(sim); }}
                                      >
                                        <FileText className="w-3 h-3 mr-1" />
                                        View Full Report
                                      </Button>
                                    </div>

                                    {/* ── Execution Tracking Pipeline ── */}
                                    <div onClick={e => e.stopPropagation()}>
                                      <SimExecPipeline
                                        status={execStatus}
                                        onApprove={() => handleApproveProtocol(sim.id)}
                                        onMarkExecuted={() => handleSimMarkExecuted(sim.id)}
                                        onCancel={() => setSimExecutionStatus(prev => ({ ...prev, [sim.id]: 'idle' }))}
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

      </div>
    </>
  );
}

/* ── Trigger group meta ────────────────────────────────────────── */
const TRIGGER_META: Record<string, { icon: ReactNode; color: string; bg: string; border: string; label: string }> = {
  'Severe Weather Advisory': {
    icon: <CloudRain className="w-3.5 h-3.5" />,
    color: '#2563EB', bg: 'bg-blue-50', border: 'border-blue-200', label: 'Severe Weather Advisory',
  },
  'LGU Class Suspension': {
    icon: <Building2 className="w-3.5 h-3.5" />,
    color: '#D97706', bg: 'bg-amber-50', border: 'border-amber-200', label: 'LGU Class Suspension',
  },
  'University Campus Event': {
    icon: <GraduationCap className="w-3.5 h-3.5" />,
    color: '#7C3AED', bg: 'bg-violet-50', border: 'border-violet-200', label: 'University Campus Event',
  },
  'Public Transport Strike': {
    icon: <AlertOctagon className="w-3.5 h-3.5" />,
    color: '#DC2626', bg: 'bg-red-50', border: 'border-red-200', label: 'Public Transport Strike',
  },
  'Holiday / Long Weekend Surge': {
    icon: <CalendarDays className="w-3.5 h-3.5" />,
    color: '#059669', bg: 'bg-emerald-50', border: 'border-emerald-200', label: 'Holiday / Long Weekend Surge',
  },
  'Reduced Fleet Deployment': {
    icon: <Bus className="w-3.5 h-3.5" />,
    color: '#EA580C', bg: 'bg-orange-50', border: 'border-orange-200', label: 'Reduced Fleet Deployment',
  },
  'Partial Station Closure': {
    icon: <Zap className="w-3.5 h-3.5" />,
    color: '#BE185D', bg: 'bg-pink-50', border: 'border-pink-200', label: 'Partial Station Closure',
  },
};

const DEFAULT_TRIGGER_META = {
  icon: <AlertTriangle className="w-3.5 h-3.5" />,
  color: '#64748B', bg: 'bg-slate-50', border: 'border-slate-200', label: 'Other',
};