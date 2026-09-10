import { useState, useEffect } from 'react';
import { Smartphone, HardHat, Radio, Building2, GraduationCap, CheckCircle2, CloudLightning, Eye, X } from 'lucide-react';
import { supabase } from '../../../backend/supabase';

export function UrbanTriggerFeed() {
  const [triggers, setTriggers] = useState<any[]>([]);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [activeSourceFilter, setActiveSourceFilter] = useState('ALL');
  const [selectedImageModal, setSelectedImageModal] = useState<string | null>(null);

  useEffect(() => {
    const fetchTriggers = async () => {
      try {
        const [liveFeedRes, incidentsRes] = await Promise.all([
          supabase.schema('Analytics').from('descriptive_live_event_feed').select('*').order('time', { ascending: false }).limit(50),
          supabase.schema('gcs').from('incidents').select('*').order('created_at', { ascending: false }).limit(50)
        ]);

        let mergedTriggers: any[] = [];

        if (liveFeedRes.data) {
          // Requirement: Weather events are always kept (even if low/normal).
          // Academic, Academic Calendar, and LGU events are strictly filtered to Warning and Critical only (low events excluded).
          mergedTriggers = liveFeedRes.data.filter(
            (item: any) => {
              if (item.source === 'Ground Control System' || item.is_cancelled) return false;
              const urg = (item.urgency || '').toLowerCase();
              if (urg === 'resolved') return false;

              const isWeather = (item.source_type || '').toLowerCase() === 'weather' || 
                                (item.source || '').toLowerCase().includes('weather') ||
                                (item.source || '').toLowerCase().includes('open-meteo');

              if (isWeather) return true;

              return urg === 'critical' || urg === 'warning' || urg === 'high';
            }
          );
        } else if (liveFeedRes.error) {
          console.error("Error fetching live feed:", liveFeedRes.error);
        }

        if (incidentsRes.data) {
          const now = new Date().getTime();
          
          const mobileIncidents = incidentsRes.data
            .filter((incident: any) => {
              // 1. If marked as resolved, immediately filter it out from the dashboard
              if (incident.status?.toLowerCase() === 'resolved' || incident.resolved_at !== null) {
                return false;
              }
              // 2. STRICT: Only WARNING and CRITICAL incidents (never low / info)
              const sev = (incident.severity || '').toLowerCase();
              if (sev !== 'critical' && sev !== 'warning' && sev !== 'high' && sev !== 'medium') {
                return false;
              }
              // 3. If duration_hours is set, only show while within the active duration window
              if (incident.duration_hours) {
                const createdAtTime = new Date(incident.created_at).getTime();
                const expirationTime = createdAtTime + (incident.duration_hours * 60 * 60 * 1000);
                return now <= expirationTime;
              }
              // Active non-resolved incident without explicit duration
              return true;
            })
            .map((incident: any) => ({
              trigger_id: incident.id,
              source_type: 'mobile-app',
              source: `Mobile App (${incident.reporter_username})`,
              message: `Station: ${incident.station_name} - ${incident.incident_type}`,
              urgency: ['critical', 'high'].includes((incident.severity || '').toLowerCase()) ? 'critical' : 'warning',
              time: incident.created_at,
              station_name: incident.station_name,
              description: incident.description,
              duration_hours: incident.duration_hours,
              source_url: incident.photo_url
            }));
          mergedTriggers = [...mergedTriggers, ...mobileIncidents];
        }

        // Sort merged array by time descending
        mergedTriggers.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

        setTriggers(mergedTriggers);
        setLastUpdate(new Date());
      } catch (err) {
        console.error("Error fetching live event feed:", err);
      }
    };

    fetchTriggers();
    const interval = setInterval(fetchTriggers, 10000);
    return () => clearInterval(interval);
  }, []);

  const getBadgeStyle = (urgency: string) => {
    switch (urgency?.toLowerCase()) {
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
    switch (urgency?.toLowerCase()) {
      case 'high':
      case 'critical':
        return 'CRITICAL';
      case 'medium':
      case 'warning':
        return 'WARNING';
      case 'low':
      case 'informational':
      case 'resolved':
      default:
        return 'LOW';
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
      case 'academic':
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
      case 'weather':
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

  // Fixed source filter chips aligned with Dashboard theme (#2F4F4F & Inter typography)
  const SOURCE_TYPES = [
    { key: 'mobile-app', label: 'Mobile App', Icon: Smartphone,      iconColor: 'text-indigo-600' },
    { key: 'lgu',        label: 'LGU',        Icon: Building2,       iconColor: 'text-blue-600' },
    { key: 'weather',    label: 'Weather',    Icon: CloudLightning,  iconColor: 'text-sky-600' },
    { key: 'academic',   label: 'Academic',   Icon: GraduationCap,   iconColor: 'text-purple-600' },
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

        {/* Row 2: Urgency filters (Strictly Warning & Critical only) */}
        <div className="flex items-center justify-center gap-2 w-full mb-2">
          {(['ALL', 'CRITICAL', 'WARNING'] as const).map(filter => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`
                flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-[8px] text-[11px] font-['Inter'] font-semibold transition-all border shrink-0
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
                    backgroundColor: filter === 'CRITICAL' ? '#FF0000' : '#FFBF00'
                  }}
                />
              )}
              <span className="leading-none tracking-wide">{filter}</span>
            </button>
          ))}
        </div>

        {/* Row 3: Source filters — aligned 100% with Dashboard theme */}
        <div className="flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto hide-scrollbar mb-3 py-0.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mr-1 shrink-0">
            SOURCES:
          </span>

          {SOURCE_TYPES.map(src => {
            const isActive = activeSourceFilter === src.key;
            return (
              <button
                key={src.key}
                type="button"
                onClick={() => setActiveSourceFilter(isActive ? 'ALL' : src.key)}
                className={`
                  inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-['Inter'] font-semibold transition-all border shrink-0 cursor-pointer shadow-sm
                  ${isActive
                    ? 'bg-[#2F4F4F] text-white border-[#2F4F4F]'
                    : 'bg-white text-[#2F2F2F] border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                  }
                `}
              >
                <src.Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : src.iconColor}`} />
                <span>{src.label}</span>
              </button>
            );
          })}
        </div>

        {/* Short Description */}
        <p className="text-[11px] text-slate-500 leading-relaxed text-center px-4 mb-1">
          Real-time aggregated data from mobile users, LGU advisories, and official agencies to identify and validate capacity triggers.
        </p>
      </div>

      {/* Feed list */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-2 event-feed-scroll">
        <div className="space-y-3">
          {(() => {
            // Group triggers by event signature (source_type + source + cleanMessage + urgency)
            const map = new Map<string, {
              key: string;
              trigger_id: string;
              source_type: string;
              source: string;
              cleanMessage: string;
              urgency: string;
              time: string;
              stations: string[];
              source_url?: string;
              description?: string;
              duration_hours?: number;
            }>();

            triggers.forEach(t => {
              let cleanMessage = t.message || '';
              if (cleanMessage.startsWith('Station: ')) {
                const dashIndex = cleanMessage.indexOf(' - ');
                if (dashIndex !== -1) {
                  cleanMessage = cleanMessage.substring(dashIndex + 3).trim();
                }
              }

              // Defensive LGU vs Academic source normalization
              let resolvedSourceType = (t.source_type || '').toLowerCase();
              const sourceLower = (t.source || '').toLowerCase();
              const isLguSource =
                sourceLower.includes('government') ||
                sourceLower.includes('public information office') ||
                /\bpio\b/.test(sourceLower) ||
                sourceLower.includes('municipality') ||
                sourceLower.includes('mmda') ||
                sourceLower.includes('cainta');
              const isAcademicSource =
                sourceLower.includes('university') ||
                sourceLower.includes('college') ||
                sourceLower.includes('school') ||
                sourceLower.includes('varsitarian') ||
                sourceLower.includes('council') ||
                sourceLower.includes('student');

              if (isLguSource && !isAcademicSource) {
                resolvedSourceType = 'lgu';
              } else if (!resolvedSourceType) {
                resolvedSourceType = isAcademicSource ? 'academic' : 'lgu';
              }

              const groupKey = `${resolvedSourceType}||${t.source}||${cleanMessage}||${t.urgency}`;

              const stationList = t.station_name ? t.station_name.split(',').map((s: string) => s.trim()).filter(Boolean) : [];

              if (!map.has(groupKey)) {
                map.set(groupKey, {
                  key: groupKey,
                  trigger_id: t.trigger_id,
                  source_type: resolvedSourceType,
                  source: t.source || 'Urban Advisory',
                  cleanMessage,
                  urgency: t.urgency || 'warning',
                  time: t.time || new Date().toISOString(),
                  stations: stationList,
                  source_url: t.source_url,
                  description: t.description,
                  duration_hours: t.duration_hours
                });
              } else {
                const existing = map.get(groupKey)!;
                stationList.forEach(st => {
                  if (!existing.stations.includes(st)) {
                    existing.stations.push(st);
                  }
                });
                if (new Date(t.time) > new Date(existing.time)) {
                  existing.time = t.time;
                }
                
                // Prioritize capturing any non-empty source_url and the richest description
                if (!existing.source_url && t.source_url) {
                  existing.source_url = t.source_url;
                }
                if (!existing.description && t.description) {
                  existing.description = t.description;
                  existing.trigger_id = t.trigger_id;
                  if (t.source_url) existing.source_url = t.source_url;
                } else if (existing.description && t.description && t.description.length > existing.description.length) {
                  existing.description = t.description;
                  existing.trigger_id = t.trigger_id;
                  if (t.source_url) existing.source_url = t.source_url;
                }
                if (!existing.duration_hours && t.duration_hours) {
                  existing.duration_hours = t.duration_hours;
                }
              }
            });

            const groupedTriggers = Array.from(map.values());

            return groupedTriggers
              .filter(t => {
                const urgencyMatch = activeFilter === 'ALL' || getBadgeLabel(t.urgency) === activeFilter;
                const sourceMatch =
                  activeSourceFilter === 'ALL' ||
                  t.source_type === activeSourceFilter ||
                  (activeSourceFilter === 'weather' && (t.source_type === 'weather' || t.source_type === 'pagasa')) ||
                  (activeSourceFilter === 'academic' && (t.source_type === 'academic' || t.source_type === 'institution'));
                return urgencyMatch && sourceMatch;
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
                const showSourceChip = true;

                return (
                  <div
                    key={`trigger-${trigger.key || index}-${trigger.time}`}
                    className={`rounded-[8px] border border-[#E5E7EB] p-4 transition-all cursor-default shadow-sm hover:shadow-md ${meta.cardAccent} ${meta.cardBg}`}
                  >
                    {/* Top row: clean message as title + urgency badge */}
                    <div className="flex items-start justify-between mb-2 gap-3">
                      <p className="text-[13px] font-bold text-slate-900 leading-snug flex-1">
                        {trigger.cleanMessage}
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
                      
                      {/* Eye icon: Click to open in-app modal */}
                      {trigger.source_type === 'mobile-app' && trigger.source_url && (
                        <button 
                          type="button"
                          onClick={() => setSelectedImageModal(trigger.source_url!)}
                          className="ml-auto inline-flex items-center justify-center p-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-600 transition-colors cursor-pointer border border-indigo-200"
                          title="Click to View Full Photo"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Incident Details / Description - Only displayed for Mobile App incidents with explicit user input */}
                    {trigger.source_type === 'mobile-app' && trigger.description && trigger.description.trim().length > 0 && (
                      <div className="mt-2 mb-2 p-2 rounded-md bg-slate-50/80 border border-slate-100 text-[11px] text-slate-600 leading-relaxed italic">
                        "{trigger.description.trim()}"
                      </div>
                    )}
                    
                    {/* Duration */}
                    {trigger.duration_hours && (
                      <div className="mt-1 mb-2 text-[10px] text-slate-500 font-semibold">
                        Expected Duration: {trigger.duration_hours} hour{trigger.duration_hours > 1 ? 's' : ''}
                      </div>
                    )}

                    {/* Affected Stations Pill List */}
                    {trigger.stations.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                          Affected Stations ({trigger.stations.length}):
                        </span>
                        {trigger.stations.map((st) => (
                          <span
                            key={st}
                            className="px-2 py-0.5 rounded-[4px] bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700 tracking-wide"
                          >
                            {st}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Footer */}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] text-slate-400 font-mono font-semibold">
                        {new Date(trigger.time).toLocaleTimeString('en-PH', {
                          timeZone: 'Asia/Manila',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </span>
                    </div>
                  </div>
                );
              });
          })()}
        </div>
      </div>

      {/* In-App Photo Viewer Modal */}
      {selectedImageModal && (
        <div 
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedImageModal(null)}
        >
          <div 
            className="bg-white rounded-2xl p-4 max-w-2xl w-full max-h-[85vh] flex flex-col relative shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                📷 Attached Incident Photo
              </span>
              <button 
                type="button"
                onClick={() => setSelectedImageModal(null)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden flex items-center justify-center bg-slate-950 rounded-xl p-2 min-h-[300px]">
              <img 
                src={selectedImageModal} 
                alt="Full resolution incident" 
                className="max-w-full max-h-[65vh] object-contain rounded-lg shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}