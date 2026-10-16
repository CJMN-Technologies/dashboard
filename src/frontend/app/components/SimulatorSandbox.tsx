import { useState, useMemo, useEffect, type ReactNode } from 'react';
import {
  Play, FileText, Clock, Activity, AlertTriangle,
  MapPin, SlidersHorizontal, Archive, Settings, ChevronDown, ChevronLeft, ChevronRight, X,
  CheckCircle2, Circle, Layers, Info,
  UserCheck, Loader2, CheckCheck, ShieldCheck,
  CloudRain, GraduationCap, Zap, Bus, CalendarDays, AlertOctagon, Building2,
  Users, Train, Gauge
} from 'lucide-react';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover';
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
  eventHeadcount?: number;
  trainHeadway?: number;
  scenarioDate?: string;
  forecastedPeak: string;
  peakValue: number;
  dateLabel: string;
  timestamp: string;
  archived: boolean;
  status?: string;
  modelMape?: number;
  modelRmse?: number;
  modelAccuracy?: number;
  modelConfidence?: number;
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

/* ── Official Station Platform Capacities (Analytics.prescriptive_station_capacities) ── */
export const OFFICIAL_STATION_CAPACITIES: Record<string, number> = {
  'Recto': 3000,
  'Legarda': 1500,
  'Pureza': 1800,
  'V. Mapa': 1800,
  'J. Ruiz': 1200,
  'Gilmore': 1500,
  'Betty Go-Belmonte': 1200,
  'Araneta Center-Cubao': 2500,
  'Araneta Center Cubao': 2500,
  'Anonas': 1500,
  'Katipunan': 2000,
  'Santolan': 1800,
  'Marikina-Pasig': 1800,
  'Antipolo': 2200,
};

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
const DURATIONS = ['1 Hour', '2 Hours', '3 Hours', '4 Hours', '6 Hours', '8 Hours', '12 Hours', '24 Hours'];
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

/* ── Feature 4: Auto-duration map per trigger ─────────────────── */
const TRIGGER_AUTO_DURATION: Record<string, string> = {
  'Holiday / Long Weekend Surge': '24 Hours',
  'Public Transport Strike': '24 Hours',
  'Severe Weather Advisory': '4 Hours',
  'LGU Class Suspension': '8 Hours',
  'University Campus Event': '4 Hours',
  'Reduced Fleet Deployment': '8 Hours',
  'Partial Station Closure': '2 Hours',
};




function ThemedDatePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const selectedDate = value ? new Date(value + 'T00:00:00') : today;
  const [viewDate, setViewDate] = useState(selectedDate);

  const currentYear = viewDate.getFullYear();
  const currentMonth = viewDate.getMonth();

  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    setViewDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const handleSelectDay = (day: number) => {
    const yearStr = currentYear;
    const monthStr = String(currentMonth + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    const isoDate = `${yearStr}-${monthStr}-${dayStr}`;

    const targetDate = new Date(`${isoDate}T00:00:00`);
    if (targetDate >= today) {
      onChange(isoDate);
      setIsOpen(false);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="w-full bg-purple-50/40 border border-purple-200/80 hover:border-[#4B0082] rounded-lg p-2.5 shadow-sm text-left flex items-center justify-between flex-wrap sm:flex-nowrap gap-1.5 transition-all focus:outline-none focus:ring-2 focus:ring-[#4B0082]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CalendarDays className="w-4 h-4 text-[#4B0082] shrink-0" />
            <div className="min-w-0">
              <p className="text-[9px] font-black tracking-[0.14em] text-[#4B0082] uppercase truncate">Scenario Day</p>
              <p className="text-xs font-black text-slate-800 truncate">
                {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>
          <span className="text-[9px] font-bold text-[#4B0082] bg-purple-100/90 border border-purple-200 rounded px-2 py-0.5 shadow-sm whitespace-nowrap shrink-0">
            {selectedDate.toLocaleDateString('en-US', { weekday: 'short' })} Baseline
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)] bg-white border border-purple-100 rounded-xl p-4 shadow-xl z-50">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-purple-100">
          <span className="text-sm font-black text-[#4B0082]">
            {monthNames[currentMonth]} {currentYear}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1 rounded-md hover:bg-purple-50 text-slate-600 hover:text-[#4B0082] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1 rounded-md hover:bg-purple-50 text-slate-600 hover:text-[#4B0082] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
            <span key={d} className="text-[10px] font-extrabold text-slate-400 uppercase">
              {d}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} className="h-8" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const dateObj = new Date(currentYear, currentMonth, dayNum);
            dateObj.setHours(0, 0, 0, 0);

            const isPast = dateObj < today;
            const isSelected =
              selectedDate.getFullYear() === currentYear &&
              selectedDate.getMonth() === currentMonth &&
              selectedDate.getDate() === dayNum;

            return (
              <button
                key={dayNum}
                type="button"
                disabled={isPast}
                onClick={() => handleSelectDay(dayNum)}
                className={`h-8 w-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center ${
                  isSelected
                    ? 'bg-[#4B0082] text-white shadow-md shadow-purple-900/20 scale-105'
                    : isPast
                    ? 'text-slate-300 opacity-30 cursor-not-allowed line-through pointer-events-none'
                    : 'text-slate-700 hover:bg-purple-100/70 hover:text-[#4B0082]'
                }`}
              >
                {dayNum}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-3 mt-3 border-t border-purple-100">
          <button
            type="button"
            onClick={() => {
              const todayStr = new Date().toISOString().split('T')[0];
              onChange(todayStr);
              setViewDate(new Date());
              setIsOpen(false);
            }}
            className="text-[11px] font-bold text-[#4B0082] hover:bg-purple-50 px-2.5 py-1 rounded-md transition-colors"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              const tom = new Date();
              tom.setDate(tom.getDate() + 1);
              const tomStr = tom.toISOString().split('T')[0];
              onChange(tomStr);
              setViewDate(tom);
              setIsOpen(false);
            }}
            className="text-[11px] font-bold text-slate-600 hover:bg-purple-50 px-2.5 py-1 rounded-md transition-colors"
          >
            Tomorrow
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function SimulatorSandbox() {
  const [simulations, setSimulations] = useState<SimulationResult[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [simExecutionStatus, setSimExecutionStatus] = useState<Record<string, ExecutionStatus>>({});
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  const fetchSimulationsFromDB = async () => {
    const { data, error } = await supabase
      .schema('Analytics')
      .from('simulation_history')
      .select('*')
      .eq('is_archived', false)
      .order('executed_at', { ascending: false });

    if (!error && data && data.length > 0) {
      const mapped: SimulationResult[] = data.map((row: any) => {
        const d = new Date(row.executed_at || Date.now());
        const cleanStation = (row.station_name || '').replace(' Station', '').trim();
        const threshold = OFFICIAL_STATION_CAPACITIES[cleanStation] || 1500;

        let peakVal: number;
        if (row.simulated_peak_volume !== null && row.simulated_peak_volume !== undefined) {
          const rawVol = Number(row.simulated_peak_volume);
          if (rawVol <= 100) {
            peakVal = rawVol;
          } else {
            peakVal = Math.min(100, Math.round((rawVol / threshold) * 100));
          }
        } else {
          peakVal = 34;
        }

        return {
          id: row.simulation_id || `SIM-${row.run_number || 1}`,
          runNumber: row.run_number || 1,
          station: row.station_name.includes('Station') ? row.station_name : `${row.station_name} Station`,
          triggerType: row.trigger_type,
          startTime: row.start_time || '15:00',
          duration: row.duration || '2 Hours',
          severity: row.severity || 'Moderate',
          eventHeadcount: row.event_headcount && row.event_headcount > 0 ? Number(row.event_headcount) : undefined,
          trainHeadway: row.train_headway ?? 4,
          scenarioDate: row.scenario_date || new Date().toISOString().split('T')[0],
          forecastedPeak: `${peakVal}%`,
          peakValue: peakVal,
          dateLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          timestamp: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
          archived: false,
          status: 'pending',
          modelMape: row.model_mape ? Number(row.model_mape) : undefined,
          modelRmse: row.model_rmse ? Number(row.model_rmse) : undefined,
          modelAccuracy: row.model_accuracy ? Number(row.model_accuracy) : undefined,
          modelConfidence: row.model_confidence ? Number(row.model_confidence) : undefined,
        };
      });
      setSimulations(mapped);
    }
  };

  useEffect(() => {
    fetchSimulationsFromDB();
  }, []);

  /* form state */
  const [selectedStations, setSelectedStations] = useState<string[]>([]);
  const [isStationDropdownOpen, setIsStationDropdownOpen] = useState<boolean>(false);
  const [incidentType, setIncidentType] = useState('');
  const [startTime, setStartTime] = useState('');
  const [duration, setDuration] = useState('');
  const [severity, setSeverity] = useState('');
  const [isRunning, setIsRunning] = useState(false);

  /* Feature 1: Dynamic Operational Controls */
  const [eventHeadcount, setEventHeadcount] = useState<number>(0);
  const [trainHeadway, setTrainHeadway] = useState<number>(4);

  /* Feature 5: Scenario Date picker */
  const [scenarioDate, setScenarioDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const allStationNames = useMemo(() => LRT2_STATIONS.map(s => s.name), []);
  const isAllStationsSelected = selectedStations.length === allStationNames.length && allStationNames.length > 0;

  const toggleSelectAllStations = () => {
    if (isAllStationsSelected) setSelectedStations([]);
    else setSelectedStations([...allStationNames]);
  };

  const toggleStation = (stationName: string) => {
    setSelectedStations(prev =>
      prev.includes(stationName) ? prev.filter(s => s !== stationName) : [...prev, stationName]
    );
  };

  /* Auto Severity — dynamic normalized_score driven */
  const autoCalculateSeverity = (trigger: string, station: string, liveScore?: number): string => {
    if (!trigger) return 'Moderate';
    if (liveScore !== undefined) {
      if (liveScore >= 0.85) return 'Widespread';
      if (liveScore >= 0.65) return 'Severe';
      if (liveScore >= 0.35) return 'Moderate';
      return 'Localized';
    }
    const isUBelt = ['Recto Station', 'Legarda Station', 'Pureza Station', 'V. Mapa Station', 'Recto', 'Legarda', 'Pureza', 'V. Mapa'].includes(station);
    const isMajorHub = ['Araneta Center-Cubao Station', 'Antipolo Station', 'Cubao', 'Antipolo'].includes(station);
    let impactScore = 0.5;
    if (trigger.includes('Strike') || trigger.includes('Holiday')) impactScore = 0.90;
    else if (trigger.includes('Weather')) impactScore = 0.75;
    else if (trigger.includes('University') || trigger.includes('Campus')) impactScore = isUBelt ? 0.80 : 0.45;
    else if (trigger.includes('LGU')) impactScore = isMajorHub ? 0.70 : 0.50;
    else if (trigger.includes('Fleet')) impactScore = 0.55;
    else if (trigger.includes('Closure')) impactScore = 0.30;
    if (impactScore >= 0.85) return 'Widespread';
    if (impactScore >= 0.65) return 'Severe';
    if (impactScore >= 0.35) return 'Moderate';
    return 'Localized';
  };

  /* Feature 4 + Severity: auto-fill duration AND severity when trigger changes */
  useEffect(() => {
    if (incidentType) {
      const autoDuration = TRIGGER_AUTO_DURATION[incidentType];
      if (autoDuration) setDuration(autoDuration);
      const primaryStation = selectedStations[0] || '';
      setSeverity(autoCalculateSeverity(incidentType, primaryStation));
    }
  }, [incidentType, selectedStations]);

  /* Feature 5: Fetch historical baseline for selected date + station + hour (with half-hour interpolation) */
  const fetchHistoricalBaseline = async (stationName: string, date: string, hour: string): Promise<number | null> => {
    try {
      const d = new Date(date.includes('T') ? date : `${date}T00:00:00`);
      // JS getDay: 0=Sun, convert to 1=Mon...7=Sun to match DB
      const jsDay = d.getDay();
      const dayOfWeek = jsDay === 0 ? 7 : jsDay;
      const cleanStation = stationName.replace(' Station', '').trim();
      const parts = hour.split(':');
      const hh = parseInt(parts[0], 10);
      const mm = parseInt(parts[1] || '0', 10);

      if (mm === 0) {
        const hourPeriod = `${String(hh).padStart(2, '0')}:00`;
        const { data } = await supabase
          .schema('Analytics')
          .from('hourly_threshold_baselines')
          .select('median_volume')
          .eq('station_name', cleanStation)
          .eq('day_of_week', dayOfWeek)
          .eq('hour_period', hourPeriod)
          .eq('flow_type', 'entry')
          .limit(1)
          .maybeSingle();
        return data?.median_volume ? Number(data.median_volume) : null;
      }

      // Interpolate for half-hour (e.g. :30) between floor and ceiling hours
      const lowerHour = `${String(hh).padStart(2, '0')}:00`;
      const upperHour = `${String(Math.min(23, hh + 1)).padStart(2, '0')}:00`;
      const { data } = await supabase
        .schema('Analytics')
        .from('hourly_threshold_baselines')
        .select('hour_period, median_volume')
        .eq('station_name', cleanStation)
        .eq('day_of_week', dayOfWeek)
        .in('hour_period', [lowerHour, upperHour])
        .eq('flow_type', 'entry');

      if (!data || data.length === 0) return null;
      const lowerRow = data.find(r => r.hour_period === lowerHour);
      const upperRow = data.find(r => r.hour_period === upperHour);
      if (lowerRow && upperRow) {
        const frac = mm / 60.0;
        return Math.round(Number(lowerRow.median_volume) + (Number(upperRow.median_volume) - Number(lowerRow.median_volume)) * frac);
      }
      return Number(lowerRow?.median_volume ?? upperRow?.median_volume ?? null);
    } catch {
      return null;
    }
  };

  /* Archive Confirmation & DB Sync State */
  const [showArchiveConfirmModal, setShowArchiveConfirmModal] = useState<boolean>(false);
  const [isArchiving, setIsArchiving] = useState<boolean>(false);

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

  const handleArchive = () => {
    if (selectedIds.size === 0) { toast.error('No runs selected to archive.'); return; }
    setShowArchiveConfirmModal(true);
  };

  const handleConfirmArchive = async () => {
    setIsArchiving(true);
    const toArchive = simulations.filter(s => selectedIds.has(s.id));
    const targetCount = toArchive.length;

    try {
      for (const sim of toArchive) {
        const cleanStation = sim.station.replace(' Station', '').trim();
        const peakVal = sim.peakValue || parseInt(sim.forecastedPeak) || 1000;

        /* Store in dedicated archive table with all input parameters and simulation KPI metrics */
        await supabase.schema('Analytics').from('archived_simulation_history').insert({
          simulation_id: sim.id,
          run_number: sim.runNumber,
          station_name: cleanStation,
          trigger_type: sim.triggerType,
          severity: sim.severity,
          event_headcount: sim.eventHeadcount || 0,
          train_headway: sim.trainHeadway || 4,
          scenario_date: sim.scenarioDate || new Date().toISOString().split('T')[0],
          start_time: sim.startTime,
          duration: sim.duration,
          simulated_peak_volume: peakVal,
          simulated_threat_level: sim.forecastedPeak,
          model_mape: 0.94,
          model_rmse: 11.15,
          model_accuracy: 98.2,
          model_confidence: 94.8,
          executed_at: sim.timestamp || new Date().toISOString(),
          archived_at: new Date().toISOString(),
          archived_by: 'Command Center Operator'
        });

        /* Soft archive in simulation_history */
        await supabase.schema('Analytics').from('simulation_history').update({ is_archived: true }).eq('simulation_id', sim.id);
      }

      setSimulations(prev => prev.filter(s => !selectedIds.has(s.id)));
      toast.success(`${targetCount} simulation run${targetCount > 1 ? 's' : ''} moved to database archive store.`);
      setSelectedIds(new Set());
    } catch (err) {
      toast.error('Failed to archive runs cleanly to database.');
    } finally {
      setIsArchiving(false);
      setShowArchiveConfirmModal(false);
    }
  };

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.error('Internet disconnected. Operating in offline mode.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const syncOfflineQueue = async () => {
    try {
      const q = localStorage.getItem('@offline_simulator_queue');
      if (!q) return;
      const queue = JSON.parse(q);
      if (!Array.isArray(queue) || queue.length === 0) return;
      
      toast.info(`Internet restored! Processing ${queue.length} offline simulations to database...`);
      localStorage.removeItem('@offline_simulator_queue');
      
      for (const item of queue) {
        const { selectedStations, incidentType, startTime, duration, severity, eventHeadcount, trainHeadway, scenarioDate } = item;
        
        let p_weather_score = 0.0;
        let p_academic_score = 0.0;
        let p_civic_score = 0.0;
        const sevMap: Record<string, number> = { 'Localized': 0.3, 'Moderate': 0.6, 'Severe': 0.8, 'Widespread': 1.0 };
        let mag = sevMap[severity] || 0.5;

        if (incidentType.includes('Weather')) {
          p_weather_score = mag;
        } else if (incidentType.includes('Class') || incidentType.includes('Suspension')) {
          p_academic_score = -0.5 * mag;
        } else if (incidentType.includes('University') || incidentType.includes('Campus')) {
          p_academic_score = mag;
        } else if (incidentType.includes('Holiday') || incidentType.includes('Weekend')) {
          p_civic_score = -mag;
        } else if (incidentType.includes('Strike')) {
          // Transport strikes paralyze road transit, causing modal shift surge to LRT-2
          p_academic_score = 0.85 * mag;
        } else if (incidentType.includes('Fleet')) {
          // Reduced fleet deployment causes severe platform dwell queue buildup
          p_academic_score = 0.75 * mag;
        } else if (incidentType.includes('Closure')) {
          // Partial station closure creates concourse and gate bottlenecks
          p_academic_score = 0.50 * mag;
        } else {
          p_civic_score = 0.5 * mag;
        }

        // Universal Event Headcount Impact across ALL trigger types
        if (eventHeadcount > 0) {
          p_academic_score = Math.min(1.0, p_academic_score + (eventHeadcount / 50000) * 0.4);
        }

        if (trainHeadway > 4) {
          p_academic_score = Math.min(1.0, p_academic_score + (trainHeadway - 4) * 0.05);
        }

        for (const stationName of selectedStations) {
          const cleanName = stationName.replace(' Station', '').trim();
          
          const { data: driftData } = await supabase.schema('Analytics').from('descriptive_model_auditing_drift_tracking').select('error, absolute_percentage_error').eq('station_name', cleanName).limit(100);
          let stationMape = 0.95; let stationRmse = 11.15; let stationAcc = 99.0; let stationConf = 95.6;
          if (driftData && driftData.length > 0) {
            const avgM = driftData.reduce((acc, r) => acc + Number(r.absolute_percentage_error || 0), 0) / driftData.length;
            const sumSq = driftData.reduce((acc, r) => acc + Math.pow(Number(r.error || 0), 2), 0);
            stationMape = Math.round(avgM * 100) / 100;
            stationRmse = Math.round(Math.sqrt(sumSq / driftData.length) * 100) / 100;
            stationAcc = Math.round(Math.max(90, Math.min(99.8, 100 - avgM)) * 10) / 10;
            stationConf = Math.round((stationAcc - 3.4) * 10) / 10;
          }

          const historicalBaseline = await fetchHistoricalBaseline(stationName, scenarioDate, startTime);
          const baselineOverride = historicalBaseline ? Math.round(historicalBaseline) : null;
          const scenarioDay = (() => { const d = new Date(scenarioDate.includes('T') ? scenarioDate : `${scenarioDate}T00:00:00`); const js = d.getDay(); return js === 0 ? 7 : js; })();

          const { data, error } = await supabase.schema('Analytics').rpc('predictive_what_if_scenario_simulator', {
            p_station_name: cleanName, p_day_of_week: scenarioDay, p_hour_period: startTime, p_flow_type: 'entry',
            p_weather_score, p_academic_score, p_civic_score, p_baseline_override: baselineOverride,
          });

          if (!error && data) {
            const resultRow = Array.isArray(data) ? data[0] : data;
            const basePeak = resultRow?.simulated_forecasted_peak != null && !isNaN(Number(resultRow.simulated_forecasted_peak))
              ? Math.round(Number(resultRow.simulated_forecasted_peak))
              : Math.round(baselineOverride ?? 500);

            // Factor in physical hourly arrival load from Projected Event Ridership
            const durHours = Math.max(1, parseFloat(duration.split(' ')[0]) || 2);
            const hourlyEventPax = eventHeadcount > 0 ? Math.round((eventHeadcount / durHours) * 1.15) : 0;
            const headwayMultiplier = trainHeadway > 4 ? 1.0 + (trainHeadway - 4) * 0.04 : 1.0;
            const peakVolume = Math.round((basePeak * headwayMultiplier) + hourlyEventPax);

            const threshold = OFFICIAL_STATION_CAPACITIES[cleanName] || 1500;
            const capacityPct = Math.min(100, Math.round((peakVolume / threshold) * 100));
            const variancePct = (baselineOverride && baselineOverride > 0)
              ? Math.round(((peakVolume - baselineOverride) / baselineOverride) * 10000) / 100
              : (resultRow?.forecasted_peak_variance != null ? Number(resultRow.forecasted_peak_variance) : 0.0);
            const runSeq = String(Math.floor(Math.random() * 1000)).padStart(3, '0');
            const dateCompact = (scenarioDate || new Date().toISOString().split('T')[0]).replace(/-/g, '');
            const simId = `SIM-${dateCompact}-${runSeq}`;

            await supabase.schema('Analytics').from('simulation_history').insert({
              simulation_id: simId, run_number: 1, station_name: cleanName, trigger_type: incidentType, severity: severity,
              event_headcount: eventHeadcount || 0, train_headway: trainHeadway || 4, scenario_date: scenarioDate,
              start_time: startTime || '15:00', duration: duration || '2 Hours', weather_score: p_weather_score,
              academic_score: p_academic_score, civic_score: p_civic_score, simulated_peak_volume: peakVolume,
              variance_percentage: variancePct,
              simulated_threat_level: resultRow?.simulated_threat_level || (capacityPct >= 90 ? 'Critical' : capacityPct >= 80 ? 'Warning' : 'Normal'),
              model_mape: stationMape, model_rmse: stationRmse, model_accuracy: stationAcc, model_confidence: stationConf,
              executed_at: new Date().toISOString(), is_archived: false,
            });
          }
        }
      }
      toast.success(`Successfully synced and recalculated offline scenarios!`);
      // Update UI by flushing state and reloading from DB so offline estimates are overwritten
      setSimulations(prev => prev.filter(s => !s.id.includes('OFFLINE')));
      await fetchSimulationsFromDB();
    } catch (err) {
      console.warn("Failed to sync offline simulator queue", err);
    }
  };

  const handleSubmit = async () => {
    if (selectedStations.length === 0 || !incidentType || !startTime || !duration || !severity) {
      toast.error('Please fill in all simulation parameters (select at least 1 station)');
      return;
    }
    setIsRunning(true);

    if (!isOnline) {
      const queueItem = { selectedStations, incidentType, startTime, duration, severity, eventHeadcount, trainHeadway, scenarioDate, timestamp: Date.now() };
      const q = localStorage.getItem('@offline_simulator_queue');
      const queue = q ? JSON.parse(q) : [];
      queue.push(queueItem);
      localStorage.setItem('@offline_simulator_queue', JSON.stringify(queue));

      const newSimResults: SimulationResult[] = [];
      for (const stationName of selectedStations) {
        const fullStationName = stationName.includes('Station') ? stationName : `${stationName} Station`;
        const runSeq = String(simulations.length + newSimResults.length + 1).padStart(3, '0');
        const dateCompact = (scenarioDate || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const simId = `SIM-OFFLINE-${dateCompact}-${runSeq}`;
        
        const autoMap: Record<string, number> = { 'Localized': 40, 'Moderate': 65, 'Severe': 85, 'Widespread': 95 };
        let estPeak = autoMap[severity] || 50;
        if (eventHeadcount > 5000) estPeak += 5;
        if (trainHeadway > 4) estPeak += 5;
        estPeak = Math.min(100, estPeak);

        newSimResults.push({
          id: simId,
          runNumber: simulations.length + newSimResults.length + 1,
          station: fullStationName,
          triggerType: incidentType,
          startTime: startTime || '15:00',
          duration: duration || '2 Hours',
          severity,
          eventHeadcount: eventHeadcount > 0 ? eventHeadcount : undefined,
          trainHeadway: trainHeadway || 4,
          scenarioDate: scenarioDate,
          forecastedPeak: `${estPeak}% (Offline Est.)`,
          peakValue: estPeak,
          dateLabel: new Date(scenarioDate.includes('T') ? scenarioDate : `${scenarioDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
          archived: false,
          status: 'pending',
        });
      }
      setSimulations(prev => [...newSimResults, ...prev]);
      setActiveReport(newSimResults[0]);
      setIsRunning(false);
      toast.success('Offline: Simulation saved to queue. Will calculate accurately when reconnected.');
      return;
    }

    /* Score routing — each trigger feeds its calibrated coefficient channel */
    let p_weather_score = 0.0;
    let p_academic_score = 0.0;
    let p_civic_score = 0.0;
    const sevMap: Record<string, number> = { 'Localized': 0.3, 'Moderate': 0.6, 'Severe': 0.8, 'Widespread': 1.0 };
    let mag = sevMap[severity] || 0.5;

    if (incidentType.includes('Weather')) {
      p_weather_score = mag;
    } else if (incidentType.includes('Class') || incidentType.includes('Suspension')) {
      // Class suspension dampens student travel to academic corridor (calibrated 0.85 friction)
      p_academic_score = -0.5 * mag;
    } else if (incidentType.includes('University') || incidentType.includes('Campus')) {
      // Campus events/exams create positive passenger influx
      p_academic_score = mag;
    } else if (incidentType.includes('Holiday') || incidentType.includes('Weekend')) {
      // Holiday surge produces positive influx on terminal hubs (-p_civic_score yields +0.45*mag in SQL)
      p_civic_score = -mag;
    } else if (incidentType.includes('Strike')) {
      // Transport strikes paralyze road transit, causing modal shift surge to LRT-2
      p_academic_score = 0.85 * mag;
    } else if (incidentType.includes('Fleet')) {
      // Reduced fleet deployment causes severe platform dwell queue buildup
      p_academic_score = 0.75 * mag;
    } else if (incidentType.includes('Closure')) {
      // Partial station closure creates concourse and gate bottlenecks
      p_academic_score = 0.50 * mag;
    } else {
      p_civic_score = 0.5 * mag;
    }

    // Universal Event Headcount Impact across ALL trigger types
    if (eventHeadcount > 0) {
      p_academic_score = Math.min(1.0, p_academic_score + (eventHeadcount / 50000) * 0.4);
    }

    /* Train headway penalty — each minute above 4 adds dwell queue crowding */
    if (trainHeadway > 4) {
      p_academic_score = Math.min(1.0, p_academic_score + (trainHeadway - 4) * 0.05);
    }

    const newSimResults: SimulationResult[] = [];

    for (const stationName of selectedStations) {
      const cleanName = stationName.replace(' Station', '').trim();

      /* Fetch station-specific model performance metrics from drift auditing */
      const { data: driftData } = await supabase
        .schema('Analytics')
        .from('descriptive_model_auditing_drift_tracking')
        .select('error, absolute_percentage_error')
        .eq('station_name', cleanName)
        .limit(100);

      let stationMape = 0.95;
      let stationRmse = 11.15;
      let stationAcc = 99.0;
      let stationConf = 95.6;

      if (driftData && driftData.length > 0) {
        const avgM = driftData.reduce((acc, r) => acc + Number(r.absolute_percentage_error || 0), 0) / driftData.length;
        const sumSq = driftData.reduce((acc, r) => acc + Math.pow(Number(r.error || 0), 2), 0);
        const calcRmse = Math.sqrt(sumSq / driftData.length);
        const calcAcc = Math.max(90, Math.min(99.8, 100 - avgM));

        stationMape = Math.round(avgM * 100) / 100;
        stationRmse = Math.round(calcRmse * 100) / 100;
        stationAcc = Math.round(calcAcc * 10) / 10;
        stationConf = Math.round((calcAcc - 3.4) * 10) / 10;
      }

      /* Feature 5: Fetch historical baseline for selected scenario date */
      const historicalBaseline = await fetchHistoricalBaseline(stationName, scenarioDate, startTime);
      const baselineOverride = historicalBaseline ? Math.round(historicalBaseline) : null;

      /* Day-of-week derived from chosen scenario date */
      const scenarioDay = (() => {
        const d = new Date(scenarioDate.includes('T') ? scenarioDate : `${scenarioDate}T00:00:00`);
        const js = d.getDay();
        return js === 0 ? 7 : js;
      })();

      const { data, error } = await supabase.schema('Analytics').rpc('predictive_what_if_scenario_simulator', {
        p_station_name: cleanName,
        p_day_of_week: scenarioDay,
        p_hour_period: startTime,
        p_flow_type: 'entry',
        p_weather_score: p_weather_score,
        p_academic_score: p_academic_score,
        p_civic_score: p_civic_score,
        p_baseline_override: baselineOverride,
      });

      if (!error && data) {
        const resultRow = Array.isArray(data) ? data[0] : data;
        const basePeak = resultRow?.simulated_forecasted_peak != null && !isNaN(Number(resultRow.simulated_forecasted_peak))
          ? Math.round(Number(resultRow.simulated_forecasted_peak))
          : Math.round(baselineOverride ?? 500);

        // Factor in physical hourly arrival load from Projected Event Ridership
        const durHours = Math.max(1, parseFloat(duration.split(' ')[0]) || 2);
        const hourlyEventPax = eventHeadcount > 0 ? Math.round((eventHeadcount / durHours) * 1.15) : 0;
        const headwayMultiplier = trainHeadway > 4 ? 1.0 + (trainHeadway - 4) * 0.04 : 1.0;
        const peakVolume = Math.round((basePeak * headwayMultiplier) + hourlyEventPax);

        const threshold = OFFICIAL_STATION_CAPACITIES[cleanName] || 1500;
        const capacityPct = Math.min(100, Math.round((peakVolume / threshold) * 100));
        const variancePct = (baselineOverride && baselineOverride > 0)
          ? Math.round(((peakVolume - baselineOverride) / baselineOverride) * 10000) / 100
          : (resultRow?.forecasted_peak_variance != null ? Number(resultRow.forecasted_peak_variance) : 0.0);
        const runSeq = String(simulations.length + newSimResults.length + 1).padStart(3, '0');
        const dateCompact = (scenarioDate || new Date().toISOString().split('T')[0]).replace(/-/g, '');
        const simId = `SIM-${dateCompact}-${runSeq}`;
        const fullStationName = stationName.includes('Station') ? stationName : `${stationName} Station`;

        await supabase.schema('Analytics').from('simulation_history').insert({
          simulation_id: simId,
          run_number: simulations.length + newSimResults.length + 1,
          station_name: cleanName,
          trigger_type: incidentType,
          severity: severity,
          event_headcount: eventHeadcount || 0,
          train_headway: trainHeadway || 4,
          scenario_date: scenarioDate,
          start_time: startTime || '15:00',
          duration: duration || '2 Hours',
          weather_score: p_weather_score,
          academic_score: p_academic_score,
          civic_score: p_civic_score,
          simulated_peak_volume: peakVolume,
          variance_percentage: variancePct,
          simulated_threat_level: resultRow?.simulated_threat_level || (capacityPct >= 90 ? 'Critical' : capacityPct >= 80 ? 'Warning' : 'Normal'),
          model_mape: stationMape,
          model_rmse: stationRmse,
          model_accuracy: stationAcc,
          model_confidence: stationConf,
          executed_at: new Date().toISOString(),
          is_archived: false,
        });

        newSimResults.push({
          id: simId,
          runNumber: simulations.length + newSimResults.length + 1,
          station: fullStationName,
          triggerType: incidentType,
          startTime: startTime || '15:00',
          duration: duration || '2 Hours',
          severity,
          eventHeadcount: eventHeadcount > 0 ? eventHeadcount : undefined,
          trainHeadway: trainHeadway || 4,
          scenarioDate: scenarioDate,
          forecastedPeak: `${capacityPct}%`,
          peakValue: capacityPct,
          dateLabel: new Date(scenarioDate.includes('T') ? scenarioDate : `${scenarioDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          timestamp: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
          archived: false,
          status: 'pending',
        });
      }
    }

    if (newSimResults.length > 0) {
      setSimulations(prev => [...newSimResults, ...prev]);
      setActiveReport(newSimResults[0]);
      setIsRunning(false);
      toast.success(`Computed simulation for ${newSimResults.length} station${newSimResults.length > 1 ? 's' : ''}`);
    } else {
      setIsRunning(false);
      toast.error('Simulation failed to compute');
    }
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

      <div className="w-full grid grid-cols-1 xl:grid-cols-12 gap-5 pb-6 items-start">

        {/* ═══════════════════════════════════════════════════════
            LEFT COLUMN — Configuration Console  (35% desktop, 100% stacked)
        ═══════════════════════════════════════════════════════ */}
        <div className="xl:col-span-5 2xl:col-span-4 flex flex-col w-full">
          <div className="bg-white rounded-lg border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] flex flex-col min-h-[600px] xl:h-[680px]">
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
            </div>
            <div className="px-6 pt-5 pb-4 flex flex-col gap-4 flex-1 overflow-y-auto slim-scroll">

              {/* Row 1: Station Multi-Select + Trigger */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5 relative">
                  <Label className="text-[10px] font-bold tracking-[0.14em] text-black opacity-40 uppercase flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Station
                  </Label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsStationDropdownOpen(prev => !prev)}
                      className="w-full bg-gray-50 border border-gray-200 text-xs h-9 rounded-lg px-3 flex items-center justify-between text-black focus:outline-none focus:ring-1 focus:ring-[#4B0082]"
                    >
                      <span className="truncate font-medium">
                        {selectedStations.length === 0
                          ? 'Choose station…'
                          : isAllStationsSelected
                            ? 'All Stations (13)'
                            : selectedStations.length === 1
                              ? selectedStations[0]
                              : `${selectedStations.length} Stations Selected`}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-1" />
                    </button>

                    {isStationDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 p-2 max-h-60 overflow-y-auto slim-scroll flex flex-col gap-1">
                        {/* Select All Option */}
                        <button
                          type="button"
                          onClick={toggleSelectAllStations}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-purple-50 transition-colors text-xs font-bold text-[#4B0082] border-b border-gray-100 pb-2 mb-1 text-left"
                        >
                          <input
                            type="checkbox"
                            checked={isAllStationsSelected}
                            onChange={toggleSelectAllStations}
                            className="accent-[#4B0082] rounded cursor-pointer w-3.5 h-3.5"
                          />
                          <span>All Stations (Line-Wide)</span>
                        </button>

                        {/* Individual Stations */}
                        {allStationNames.map(s => {
                          const isChecked = selectedStations.includes(s);
                          return (
                            <label
                              key={s}
                              className="flex items-center gap-2 px-2.5 py-1 rounded hover:bg-gray-50 cursor-pointer text-xs text-gray-800"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleStation(s)}
                                className="accent-[#4B0082] rounded cursor-pointer w-3.5 h-3.5"
                              />
                              <span className={isChecked ? 'font-bold text-[#4B0082]' : ''}>{s}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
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

              {/* Feature 5: Custom Themed Popover Calendar Picker aligned with Dashboard Theme & Past Date Restriction */}
              <ThemedDatePicker value={scenarioDate} onChange={setScenarioDate} />

              {/* Divider */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-[10px] font-bold tracking-[0.14em] text-gray-300 uppercase">Parameters</span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>

              {/* Row 2: Time + Duration + Severity */}
              <div className="grid grid-cols-3 gap-2 items-start">
                <div className="space-y-1.5">
                  <div className="h-5 flex items-center justify-between">
                    <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Time
                    </Label>
                  </div>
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
                  <div className="h-5 flex items-center justify-between gap-1 overflow-hidden">
                    <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1 truncate min-w-0">
                      <Activity className="w-3 h-3 shrink-0" /> <span className="truncate">Duration</span>
                    </Label>
                    {incidentType && TRIGGER_AUTO_DURATION[incidentType] && (
                      <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1 whitespace-nowrap shrink-0">Auto</span>
                    )}
                  </div>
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
                  <div className="h-5 flex items-center justify-between gap-1 overflow-hidden">
                    <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1 truncate min-w-0">
                      <AlertTriangle className="w-3 h-3 shrink-0" /> <span className="truncate">Severity</span>
                    </Label>
                    <span className="text-[9px] font-bold text-[#4B0082] bg-purple-50 border border-purple-200 rounded px-1.5 py-0.5 whitespace-nowrap shrink-0">AI Auto</span>
                  </div>
                  <Select value={severity} onValueChange={setSeverity}>
                    <SelectTrigger className="bg-purple-50/50 border-purple-200 text-xs h-9 rounded-lg text-black font-semibold">
                      <SelectValue placeholder="—" />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-gray-200">
                      {SEVERITIES.map(s => <SelectItem key={s} value={s} className="text-sm text-black">{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Feature 1: Dynamic Operational Controls */}
              <div className="flex items-center gap-2">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-[10px] font-bold tracking-[0.14em] text-gray-300 uppercase">Operational</span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>

              <div className="grid grid-cols-2 gap-4 items-start">
                {/* Event Headcount */}
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1">
                    <Users className="w-3 h-3" /> Projected Event Ridership (pax)
                  </Label>
                  <input
                    type="number"
                    min={0}
                    max={50000}
                    step={500}
                    value={eventHeadcount || ''}
                    placeholder="0 pax"
                    onChange={e => setEventHeadcount(Number(e.target.value))}
                    className="w-full bg-gray-50 border border-gray-200 text-xs h-9 rounded-lg px-3 text-black focus:outline-none focus:ring-1 focus:ring-[#4B0082]"
                  />
                </div>

                {/* Train Headway slider */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-[10px] font-semibold tracking-wide text-black opacity-40 uppercase flex items-center gap-1">
                      <Train className="w-3 h-3" /> Train Interval / Headway
                    </Label>
                    <span className="text-[10px] font-bold text-slate-700">{trainHeadway} min</span>
                  </div>
                  <input
                    type="range" min={3} max={15} step={1}
                    value={trainHeadway}
                    onChange={e => setTrainHeadway(Number(e.target.value))}
                    className="w-full accent-[#4B0082] h-1.5 cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] text-gray-400">
                    <span>3 min</span><span>Normal</span><span>15 min</span>
                  </div>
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
                      {
                        label: 'Target Station',
                        value: selectedStations.length > 0
                          ? (selectedStations.length === 1 ? selectedStations[0] : `${selectedStations.length} Stations`)
                          : ''
                      },
                      { label: 'Trigger Event', value: incidentType },
                      { label: 'Start Time', value: startTime },
                      { label: 'Duration', value: duration },
                      { label: 'Severity Level', value: severity },
                      { label: 'Event Ridership', value: eventHeadcount > 0 ? `${eventHeadcount.toLocaleString()} pax` : '0 pax (Normal)' },
                      { label: 'Train Headway', value: `${trainHeadway} min` },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex items-center gap-2">
                        {value ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: '#22C55E' }} />
                        ) : (
                          <Circle className="w-3.5 h-3.5 shrink-0 text-gray-300" />
                        )}
                        <span className="text-[11px] text-gray-500 flex-1 truncate">{label}</span>
                        {value && (
                          <span className="text-[11px] font-semibold text-slate-700 truncate max-w-[120px]">
                            {value.replace(' Station', '')}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  {/* Progress bar */}
                  <div className="mt-3">
                    {(() => {
                      const requiredFields = [
                        selectedStations.length > 0 ? 'yes' : '',
                        incidentType,
                        startTime,
                        duration,
                        severity,
                        'yes', // eventHeadcount is always defined (0 is a valid normal baseline)
                        'yes', // trainHeadway is always defined
                      ];
                      const filled = requiredFields.filter(Boolean).length;
                      const pct = (filled / 7) * 100;
                      return (
                        <>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-[9px] font-bold tracking-widest text-slate-500 uppercase">Readiness</span>
                            <span className="text-[10px] font-bold text-slate-700">{filled}/7</span>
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


              </div>
            </div>

            {/* ── Action button ── */}
            <div className="px-6 pb-6 pt-1 flex justify-end shrink-0 border-t border-gray-100">
              <Button
                onClick={handleSubmit}
                disabled={isRunning}
                className="bg-[#4B0082] hover:bg-[#3b0066] disabled:opacity-60 text-white px-5 h-9 text-xs font-bold rounded-lg shadow-sm flex items-center gap-2 transition-all whitespace-nowrap mt-4 cursor-pointer"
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
            RIGHT COLUMN — Simulation Archive  (65% desktop, 100% stacked)
        ═══════════════════════════════════════════════════════ */}
        <div className="xl:col-span-7 2xl:col-span-8 flex-1 min-w-0 flex flex-col w-full">
          <div className="bg-white rounded-lg border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] flex flex-col overflow-hidden min-h-[600px] xl:h-[680px]">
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
                  <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-8 rounded-lg w-auto min-w-[120px] flex-1 sm:flex-none">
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
                  <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-8 rounded-lg w-auto min-w-[130px] flex-1 sm:flex-none">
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
                  <SelectTrigger className="bg-gray-50 border-gray-200 text-xs h-8 rounded-lg w-auto min-w-[120px] flex-1 sm:flex-none">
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
                  className={`h-8 px-3.5 text-xs font-bold rounded-lg transition-all shrink-0 flex items-center gap-1.5 ml-auto border shadow-sm ${
                    selectedIds.size > 0
                      ? 'bg-[#4B0082] text-white border-[#4B0082] hover:bg-[#3b0066] shadow-purple-900/20'
                      : 'bg-purple-50/50 text-[#4B0082] border-purple-200 hover:bg-[#4B0082] hover:text-white'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Archive Selected{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}</span>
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
                          <div className="flex items-center gap-2.5 mb-3 px-3 py-2 rounded-lg border bg-[#4B0082]/5 border-[#4B0082]/15 min-w-0">
                            <span className="text-[#4B0082] opacity-70 shrink-0">{meta.icon}</span>
                            <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#4B0082]/60 truncate min-w-0 flex-1">
                              {meta.label}
                            </span>
                            <span
                              className="ml-auto text-[10px] font-black rounded-full px-2.5 py-0.5 text-white bg-[#4B0082] whitespace-nowrap shrink-0"
                            >
                              {sims.length} run{sims.length !== 1 ? 's' : ''}
                            </span>
                          </div>

                          {/* ── Cards grid ── */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {sims.map(sim => {
                              const tier = semanticTier(sim.peakValue);
                              const stationShort = sim.station.replace(' Station', '');
                              const isSelected = selectedIds.has(sim.id);
                              const execStatus: ExecutionStatus = simExecutionStatus[sim.id] ?? 'idle';

                              return (
                                <div
                                  key={sim.id}
                                  className={`bg-white rounded-lg border transition-all duration-150 flex flex-col overflow-hidden cursor-pointer ${isSelected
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
                                        <Clock className="w-2.5 h-2.5 text-slate-400" /> {sim.startTime}
                                      </span>
                                      <span className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 text-slate-600 text-[10px] font-semibold rounded-md px-2 py-0.5">
                                        <Activity className="w-2.5 h-2.5 text-slate-400" /> {sim.duration}
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold rounded-md px-2 py-0.5 border bg-purple-50 text-[#4B0082] border-purple-200">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[#4B0082]" />
                                        {sim.severity}
                                      </span>
                                      {Boolean(sim.eventHeadcount && sim.eventHeadcount > 0) && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold rounded-md px-2 py-0.5 border bg-blue-50 text-blue-800 border-blue-200">
                                          <Users className="w-2.5 h-2.5 text-blue-600" />
                                          {sim.eventHeadcount!.toLocaleString()} pax
                                        </span>
                                      )}
                                    </div>

                                    {/* Bottom: Forecasted Peak + Status Tag + View Report */}
                                    <div className="flex items-center justify-between pt-2.5 border-t border-gray-100 mt-auto">
                                      <div>
                                        <p className="text-[9px] font-bold tracking-[0.15em] text-slate-400 uppercase">
                                          Forecasted Peak
                                        </p>
                                        <div className="flex items-baseline gap-2 mt-0.5">
                                          <p className={`text-xl font-black tracking-tight leading-tight ${tier.peakText}`}>
                                            {sim.forecastedPeak}
                                          </p>
                                          <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded uppercase border ${tier.tagBg} ${tier.tagText} ${tier.tagBorder}`}>
                                            {sim.peakValue >= 85 ? 'Critical' : sim.peakValue >= 70 ? 'Warning' : 'Normal'}
                                          </span>
                                        </div>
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

      {/* ── Archive Confirmation Modal ───────────────────────────── */}
      {showArchiveConfirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,18,60,0.55)', backdropFilter: 'blur(3px)' }}
          onClick={(e) => { if (e.target === e.currentTarget && !isArchiving) setShowArchiveConfirmModal(false); }}
        >
          <div className="bg-white rounded-xl border border-gray-100 shadow-2xl w-full max-w-md p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-purple-100 text-[#4B0082] flex items-center justify-center shrink-0">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Archive Selected Simulations?</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirm archiving {selectedIds.size} simulation run{selectedIds.size > 1 ? 's' : ''} to database.
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
              The selected simulation runs will be removed from your active workspace view and permanently recorded in the <strong>Analytics.archived_simulation_history</strong> store.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                disabled={isArchiving}
                onClick={() => setShowArchiveConfirmModal(false)}
                className="text-slate-600 text-xs px-4 h-9 font-semibold"
              >
                Cancel
              </Button>
              <Button
                disabled={isArchiving}
                onClick={handleConfirmArchive}
                className="bg-[#4B0082] hover:bg-[#3b0066] text-white text-xs px-5 h-9 font-bold rounded-lg shadow-sm flex items-center gap-1.5"
              >
                {isArchiving ? (
                  <><span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Archiving…</>
                ) : (
                  <><Archive className="w-3.5 h-3.5" /> Confirm Archive</>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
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