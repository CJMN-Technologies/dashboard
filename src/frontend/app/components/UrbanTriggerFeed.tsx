import { useState, useEffect } from 'react';
import { Smartphone, HardHat, Radio, Building2, GraduationCap, CheckCircle2, CloudLightning } from 'lucide-react';
import { supabase } from '../../../backend/supabase';

export function UrbanTriggerFeed() {
  const [triggers, setTriggers] = useState<any[]>([]);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [activeSourceFilter, setActiveSourceFilter] = useState('ALL');

  useEffect(() => {
    const fetchTriggers = async () => {
      const { data, error } = await supabase.schema('Analytics').from('descriptive_live_event_feed').select('*').order('time', { ascending: false });
      if (!error && data) {
        setTriggers(data);
        setLastUpdate(new Date());
      } else if (error) {
        console.error("Error fetching live feed:", error);
      }
    };

    fetchTriggers();
    const interval = setInterval(fetchTriggers, 10000);
    return () => clearInterval(interval);
  }, []);

  const getBadgeStyle = (urgency: string) => {
    switch (urgency) {
      case 'high':
      case 'critical':
        return { backgroundColor: '#FF0000', color: '#FFFFFF' };
      case 'medium':
      case 'warning':
        return { backgroundColor: '#FFBF00', color: '#000000' };
      case 'low':
      case 'informational':
        return { backgroundColor: '#87CEEB', color: '#000000' };
      case 'resolved':
      default:
        return { backgroundColor: '#C0C0C0', color: '#000000' };
    }
  };

  const getBadgeLabel = (urgency: string) => {
    switch (urgency) {
      case 'high':
      case 'critical':
        return 'CRITICAL';
      case 'medium':
      case 'warning':
        return 'WARNING';
      case 'low':
      case 'informational':
        return 'LOW';
      case 'resolved':
      default:
        return 'RESOLVED';
    }
  };

  const getSourceMeta = (sourceType?: string) => {
    switch (sourceType) {
      case 'mobile-app':
        return {
          Icon: Smartphone,
          label: 'Mobile App',
          chipBg: 'bg-indigo-50',
          chipBorder: 'border-indigo-200',
          chipText: 'text-indigo-700',
          cardAccent: '',
          cardBg: '',
          dotColor: '#6366F1',
        };
      case 'ground-staff':
        return {
          Icon: HardHat,
          label: 'Ground Staff',
          chipBg: 'bg-amber-50',
          chipBorder: 'border-amber-200',
          chipText: 'text-amber-700',
          cardAccent: '',
          cardBg: '',
          dotColor: '#F59E0B',
        };
      case 'lgu':
        return {
          Icon: Building2,
          label: 'LGU',
          chipBg: 'bg-blue-50',
          chipBorder: 'border-blue-200',
          chipText: 'text-blue-700',
          cardAccent: '',
          cardBg: '',
          dotColor: '#3B82F6',
        };
      case 'institution':
        return {
          Icon: GraduationCap,
          label: 'Academic',
          chipBg: 'bg-purple-50',
          chipBorder: 'border-purple-200',
          chipText: 'text-purple-700',
          cardAccent: '',
          cardBg: '',
          dotColor: '#A855F7',
        };
      case 'pagasa':
        return {
          Icon: CloudLightning,
          label: 'Weather',
          chipBg: 'bg-sky-50',
          chipBorder: 'border-sky-200',
          chipText: 'text-sky-700',
          cardAccent: '',
          cardBg: '',
          dotColor: '#0EA5E9',
        };
      default:
        return {
          Icon: Radio,
          label: 'Station',
          chipBg: 'bg-gray-50',
          chipBorder: 'border-gray-200',
          chipText: 'text-gray-500',
          cardAccent: '',
          cardBg: '',
          dotColor: '#94A3B8',
        };
    }
  };

  // Fixed source filter chips
  const SOURCE_TYPES = [
    { key: 'mobile-app', label: 'Mobile App', dotColor: '#6366F1' },
    { key: 'lgu',        label: 'LGU',        dotColor: '#3B82F6' },
    { key: 'pagasa',     label: 'Weather',    dotColor: '#0EA5E9' },
    { key: 'institution',label: 'Academic',   dotColor: '#A855F7' },
  ];

  return (
    <div className="h-[950px] bg-white rounded-[8px] border border-[#F2F2F2] p-6 flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.06)] urban-trigger-feed font-['Inter']">

      {/* Header */}
      <div className="mb-4 shrink-0">

        {/* Row 1: Title + timestamp */}
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#2F4F4F] shrink-0 bg-[#00000000]" />
            <h2 className="text-[14px] text-[#2F4F4F] tracking-widest uppercase font-bold whitespace-nowrap">
              Live Event Feed
            </h2>
          </div>
          <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap shrink-0">
            Updated: {lastUpdate.toLocaleTimeString()}
          </span>
        </div>

        {/* Row 2: Urgency filters */}
        <div className="flex items-center justify-center gap-2 w-full mb-2">
          {(['ALL', 'CRITICAL', 'WARNING', 'LOW'] as const).map(filter => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`
                flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-['Inter'] font-semibold transition-all border shrink-0
                ${activeFilter === filter
                  ? 'bg-[#2F4F4F] text-white border-[#2F4F4F]'
                  : 'bg-white text-[#2F2F2F] border-gray-200 hover:bg-gray-50'
                }
              `}
            >
              {filter !== 'ALL' && (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0 block"
                  style={{
                    backgroundColor: filter === 'CRITICAL' ? '#FF0000' :
                                    filter === 'WARNING' ? '#FFBF00' : '#87CEEB'
                  }}
                />
              )}
              <span className="leading-none tracking-wide">{filter}</span>
            </button>
          ))}
        </div>

        {/* Row 3: Source filters — subtle, secondary */}
        <div className="flex items-center justify-center gap-1.5 flex-wrap mb-3">
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mr-1 shrink-0">
            Sources:
          </span>
          {SOURCE_TYPES.map(src => (
            <button
              key={src.key}
              onClick={() => setActiveSourceFilter(activeSourceFilter === src.key ? 'ALL' : src.key)}
              className={`
                inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[10px] font-semibold transition-all border shrink-0 cursor-pointer
                ${activeSourceFilter === src.key
                  ? 'bg-slate-700 text-white border-slate-700 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-400 hover:text-slate-800 shadow-sm'
                }
              `}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0 block"
                style={{ backgroundColor: src.dotColor }}
              />
              {src.label}
            </button>
          ))}
        </div>

        {/* Short Description */}
        <p className="text-[11px] text-slate-500 leading-relaxed text-center px-4 mb-1">
          Real-time aggregated data from mobile users, LGU advisories, and official agencies to identify and validate capacity triggers.
        </p>
      </div>

      {/* Feed list */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-2 event-feed-scroll">
        <div className="space-y-3">
          {[...triggers]
            .filter(t => {
              const urgencyMatch = activeFilter === 'ALL' || getBadgeLabel(t.urgency) === activeFilter;
              const sourceMatch =
                activeSourceFilter === 'ALL' ||
                t.source_type === activeSourceFilter;
              const validSource = t.source_type === 'mobile-app' || t.source_type === 'lgu' || t.source_type === 'pagasa' || t.source_type === 'institution';
              return urgencyMatch && sourceMatch && validSource;
            })
            .sort((a, b) => {
              const urgencyWeight: Record<string, number> = {
                critical: 3, high: 3,
                warning: 2, medium: 2,
                low: 1, informational: 1
              };
              const aWeight = urgencyWeight[a.urgency.toLowerCase()] || 0;
              const bWeight = urgencyWeight[b.urgency.toLowerCase()] || 0;
              return bWeight - aWeight;
            })
            .map((trigger, index) => {
              const meta = getSourceMeta(trigger.source_type);
              const isMobileOrGround = trigger.source_type === 'mobile-app' || trigger.source_type === 'ground-staff';
              const showSourceChip = trigger.source_type === 'mobile-app' || trigger.source_type === 'lgu' || trigger.source_type === 'pagasa' || trigger.source_type === 'institution';

              return (
                <div
                  key={`trigger-${trigger.trigger_id || index}-${trigger.time}`}
                  className={`rounded-[8px] border border-[#E5E7EB] p-4 transition-all cursor-default shadow-sm hover:shadow-md ${meta.cardAccent} ${meta.cardBg}`}
                >
                  {/* Top row: message as title + urgency badge */}
                  <div className="flex items-start justify-between mb-2 gap-3">
                    <p className="text-[13px] font-bold text-slate-900 leading-snug flex-1">
                      {trigger.message}
                    </p>
                    <span
                      className="px-2.5 py-1 rounded-[4px] text-[10px] tracking-widest uppercase font-bold shrink-0"
                      style={getBadgeStyle(trigger.urgency)}
                    >
                      {getBadgeLabel(trigger.urgency)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap mb-2">
                    {showSourceChip && (
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-bold uppercase tracking-wider shrink-0 ${meta.chipBg} ${meta.chipBorder} ${meta.chipText}`}>
                        <meta.Icon className="w-2.5 h-2.5" />
                        {meta.label}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 font-semibold truncate">
                      {trigger.source_type === 'mobile-app'
                        ? trigger.source.replace(/^Mobile App \(/, '').replace(/\)$/, '')
                        : trigger.source_type === 'pagasa'
                        ? 'Weather API'
                        : trigger.source}
                    </span>
                    {trigger.source_type === 'ground-staff' && (
                      <CheckCircle2 className="w-3 h-3 shrink-0" style={{ color: '#16A34A' }} />
                    )}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 font-mono font-semibold">
                      {new Date(trigger.time).toLocaleTimeString()}
                    </span>
                    {trigger.station_name && (
                      <span className="text-[9px] font-mono font-bold text-indigo-400/80 tracking-widest uppercase">
                        · {trigger.station_name}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}