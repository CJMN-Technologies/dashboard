import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../../backend/supabase';
import { fetchWithCache } from '../utils/fetchWithCache';
import { AlertTriangle, AlertCircle, Info, CheckCircle2, ShieldAlert, UserCheck, Loader2, CheckCheck, Archive, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from './ui/button';

type SubstepTask = {
  taskName: string;
  label: string;
};

type ActionProtocol = {
  id: string;
  title: string;
  description: string;
  substeps: string[];
  substepTasks: SubstepTask[];
};

type StationData = {
  id: string;
  name: string;
  status: 'urgent' | 'warning' | 'normal';
  statusText: string;
  protocols: ActionProtocol[];
};

type ExecutionStatus = 'idle' | 'pending' | 'executed';

const STATIONS: StationData[] = [
  { id: 'recto', name: 'Recto', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'legarda', name: 'Legarda', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'pureza', name: 'Pureza', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'vmapa', name: 'V. Mapa', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'jruiz', name: 'J. Ruiz', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'gilmore', name: 'Gilmore', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'baletedrive', name: 'Betty Go-Belmonte', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'cubao', name: 'Araneta Center-Cubao', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'anonas', name: 'Anonas', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'katipunan', name: 'Katipunan', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'santolan', name: 'Santolan', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'marikinapasig', name: 'Marikina-Pasig', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
  { id: 'antipolo', name: 'Antipolo', status: 'normal', statusText: 'No Active Alerts', protocols: [] },
];

/* ── Per-Card Execution Pipeline ───────────────────────────────── */
function CardExecPipeline({ status, completedCount, totalCount }: { status: ExecutionStatus; completedCount: number; totalCount: number; }) {
  if (status === 'idle') return null;
  const allDone = completedCount === totalCount && totalCount > 0;
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${status}-${completedCount}`}
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        exit={{ opacity: 0, height: 0 }}
        transition={{ duration: 0.2 }}
        className={`overflow-hidden border-t ${
          allDone ? 'border-green-200 bg-green-50' : 'border-[#4B0082]/15 bg-[#4B0082]/5'
        }`}
      >
        <div className="px-3 py-2 flex items-center gap-2">
          <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
            allDone ? 'bg-green-500' : 'bg-[#4B0082]'
          }`}>
            <CheckCheck className="w-2.5 h-2.5 text-white" />
          </div>
          <span className={`text-[9px] font-bold uppercase tracking-wide ${
            allDone ? 'text-green-600' : 'text-[#4B0082]'
          }`}>
            {allDone
              ? 'All Tasks Completed by Ground Staff'
              : `Sent to Ground Control — ${completedCount}/${totalCount} completed`}
          </span>
        </div>
        {/* Progress bar */}
        {totalCount > 0 && (
          <div className="px-3 pb-2">
            <div className="w-full h-1 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  allDone ? 'bg-green-500' : 'bg-[#4B0082]'
                }`}
                style={{ width: `${(completedCount / totalCount) * 100}%` }}
              />
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

export function ActionPanel({ refreshSignal }: { refreshSignal?: number } = {}) {
  const [stations, setStations] = useState<StationData[]>(STATIONS);
  const [selectedStationId, setSelectedStationId] = useState<string>(STATIONS[0].id);
  const [expandedProtocols, setExpandedProtocols] = useState<Record<string, boolean>>({});
  const [protocolExecStatus, setProtocolExecStatus] = useState<Record<string, ExecutionStatus>>({});
  const [archivedProtocols, setArchivedProtocols] = useState<Set<string>>(new Set());
  const [taskCompletionMap, setTaskCompletionMap] = useState<Record<string, boolean>>({});

  const fetchStatusData = useCallback(async () => {
    const { data: statusData } = await fetchWithCache('protocol_task_status', async () => 
      await supabase.schema('Analytics').from('protocol_task_status').select('*')
    );
    if (statusData) {
      const newExecStatus: Record<string, ExecutionStatus> = {};
      const newCompletionMap: Record<string, boolean> = {};
      (statusData as any[]).forEach((row: any) => {
        const key = `${row.station_name}::${row.task_name}::${row.active_action}`;
        if (row.acknowledged) {
          // Build a protocol-level key to match the protocol id format
          const stationEntry = STATIONS.find(s => s.name === row.station_name);
          if (stationEntry) {
            const protocolId = `${stationEntry.id}-${(row.active_action || 'Standard Protocol').replace(/\s+/g, '-')}`;
            newExecStatus[protocolId] = 'pending';
          }
        }
        newCompletionMap[key] = !!row.completed;
      });
      setProtocolExecStatus(prev => ({ ...prev, ...newExecStatus }));
      setTaskCompletionMap(newCompletionMap);
    }
  }, []);

  const fetchProtocols = useCallback(async () => {
    const [{ data: checklistData }, { data: routeMapData }] = await Promise.all([
      fetchWithCache('active_checklists', async () => await supabase.schema('Analytics').from('prescriptive_active_checklists').select('*')),
      fetchWithCache('route_map', async () => await supabase.schema('Analytics').from('predictive_topological_route_map').select('*'))
    ]);

    const data = (checklistData as any[]) || [];

    if (data || routeMapData) {
      const newStations = STATIONS.map(st => {
         const stationData = data.filter(d => d.station_name === st.name || d.station_name.includes(st.name.split('-')[0]) || st.name.includes(d.station_name));
         
         const protocolMap = new Map<string, ActionProtocol>();
         stationData.forEach(d => {
           const title = d.active_action || 'Standard Protocol';
           const desc = d.active_context && d.active_context !== 'General' 
              ? `Action suggested due to active event: ${d.active_context}`
              : 'Action suggested based on standard baseline operating parameters';
           const step = `${d.task_name}: ${d.action_details}`;
           
           if (!protocolMap.has(title)) {
             protocolMap.set(title, {
               id: `${st.id}-${title.replace(/\s+/g, '-')}`,
               title: title,
               description: desc,
               substeps: [],
               substepTasks: []
             });
           }
           
           const proto = protocolMap.get(title)!;
           // Deduplicate tasks to prevent UI duplication and batch insert constraint failures
           if (!proto.substepTasks.some(t => t.taskName === d.task_name)) {
             proto.substeps.push(step);
             proto.substepTasks.push({ taskName: d.task_name, label: step });
           }
         });
         
         const protocols = Array.from(protocolMap.values());
         
         let maxUtil = 0;
         stationData.forEach(d => {
           if (d.capacity_utilization > maxUtil) maxUtil = d.capacity_utilization;
         });
         
         // Cross-reference with predictive_topological_route_map across all flow directions (entry/exit) using normalized string matching
         const cleanStr = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
         const stationRouteRows = (routeMapData as any[])?.filter(r => {
           const rClean = cleanStr(r.station_name || '');
           const rIdClean = cleanStr(r.station_id || '');
           const stClean = cleanStr(st.name || '');
           const stIdClean = cleanStr(st.id || '');
           return rClean === stClean || rIdClean === stIdClean || stClean.includes(rClean) || rClean.includes(stClean);
         }) || [];

         let isRouteCritical = false;
         let isRouteWarning = false;
         let maxRouteCapacity = 0;

         stationRouteRows.forEach(r => {
           if (r.status_classification === 'Critical') isRouteCritical = true;
           if (r.status_classification === 'Warning') isRouteWarning = true;
           const cap = Number(r.capacity_percentage || 0);
           if (cap > maxRouteCapacity) maxRouteCapacity = cap;
         });

         let status: 'urgent' | 'warning' | 'normal' = 'normal';
         let statusText = 'No Active Alerts';

         if (maxUtil >= 90 || isRouteCritical || maxRouteCapacity >= 90) {
           status = 'urgent';
           statusText = 'Critical Surge';
         } else if (maxUtil >= 80 || isRouteWarning || maxRouteCapacity >= 80) {
           status = 'warning';
           statusText = 'Elevated Load';
         } else if (protocols.length > 0) {
           statusText = 'Active Protocols';
         }
         
         return { ...st, protocols, status, statusText };
      });
      setStations(newStations);
    }
  }, []);

  const refreshData = useCallback(() => {
    fetchProtocols();
    fetchStatusData();
  }, [fetchProtocols, fetchStatusData]);

  // Sync with Node Map refresh signal whenever topological route map updates
  useEffect(() => {
    if (refreshSignal && refreshSignal > 0) {
      refreshData();
    }
  }, [refreshSignal, refreshData]);

  useEffect(() => {
    refreshData();

    // Realtime subscription for completion updates from mobile app
    const channel = supabase.channel('protocol_status_changes')
      .on('postgres_changes', { event: '*', schema: 'Analytics', table: 'protocol_task_status' }, () => {
        fetchStatusData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchStatusData]);

  const selectedStation = stations.find(s => s.id === selectedStationId) || stations[0];
  const visibleProtocols = selectedStation.protocols.filter(p => !archivedProtocols.has(p.id));

  const toggleProtocol = (id: string) => {
    setExpandedProtocols(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAcknowledge = async (protocolId: string) => {
    // Prevent double-click
    if ((protocolExecStatus[protocolId] ?? 'idle') !== 'idle') return;

    const station = selectedStation;
    const protocol = station.protocols.find(p => p.id === protocolId);
    if (!protocol || protocol.substepTasks.length === 0) return;

    // Mark as pending immediately for responsive UI
    setProtocolExecStatus(prev => ({ ...prev, [protocolId]: 'pending' }));

    const rows = protocol.substepTasks.map(t => ({
      station_name: station.name,
      task_name: t.taskName,
      active_action: protocol.title,
      acknowledged: true,
      acknowledged_at: new Date().toISOString(),
      completed: false,
    }));

    const { error } = await supabase
      .schema('Analytics')
      .from('protocol_task_status')
      .upsert(rows, { onConflict: 'station_name,task_name,active_action', ignoreDuplicates: false });

    // If duplicate key error (23505), rows already exist — that's fine
    if (error && error.code !== '23505') {
      // Revert on real error
      setProtocolExecStatus(prev => ({ ...prev, [protocolId]: 'idle' }));
    }
  };

  const handleArchive = async (protocolId: string) => {
    // 1. Hide locally immediately for snappy UI
    setArchivedProtocols(prev => {
      const next = new Set(prev);
      next.add(protocolId);
      return next;
    });

    const station = selectedStation;
    const protocol = station.protocols.find(p => p.id === protocolId);
    if (!protocol) return;

    // 2. Delete from database so mobile app and other dashboards clear the task
    await supabase
      .schema('Analytics')
      .from('prescriptive_active_checklists')
      .delete()
      .eq('station_name', station.name)
      .eq('active_action', protocol.title);

    await supabase
      .schema('Analytics')
      .from('protocol_task_status')
      .delete()
      .eq('station_name', station.name)
      .eq('active_action', protocol.title);
  };

  const handleMarkExecuted = (protocolId: string) => {
    setProtocolExecStatus(prev => ({ ...prev, [protocolId]: 'executed' }));
  };

  // Derive station-level status from its protocols
  const stationProtocolStatuses = visibleProtocols.map(p => protocolExecStatus[p.id] ?? 'idle');
  const anyPending = stationProtocolStatuses.some(s => s === 'pending');
  const allExecuted = visibleProtocols.length > 0 && stationProtocolStatuses.every(s => s === 'executed');
  const currentExecStatus: ExecutionStatus = allExecuted ? 'executed' : anyPending ? 'pending' : 'idle';

  const getStatusColors = (status: string) => {
    switch (status) {
      case 'urgent':
        return { bg: 'bg-red-500', text: 'text-red-600', lightBg: 'bg-red-50', icon: AlertTriangle };
      case 'warning':
        return { bg: 'bg-yellow-400', text: 'text-yellow-700', lightBg: 'bg-yellow-50', icon: AlertCircle };
      default:
        return { bg: 'bg-green-500', text: 'text-green-600', lightBg: 'bg-green-50', icon: CheckCircle2 };
    }
  };

  const urgentCount = stations.filter(s => s.status === 'urgent').length;
  const warningCount = stations.filter(s => s.status === 'warning').length;
  const normalCount = stations.filter(s => s.status === 'normal').length;

  return (
    <div className="h-full bg-white rounded-lg border border-[#F2F2F2] p-3 flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.06)] action-panel-content">
      
      {/* Header & Global Ticker */}
      <div className="shrink-0 mb-3">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base text-[#4B0082] tracking-widest flex items-center gap-2 uppercase" style={{ fontWeight: 600 }}>
            <ShieldAlert className="w-5 h-5" />
            Recommended Actions
          </h2>
        </div>
        <p className="text-[11px] text-gray-500 font-medium">
          Automated protocol suggestions prioritized by station capacity, passenger surge levels, and real-time urban triggers.
        </p>
      </div>

      {/* Main Content: Split View (30/70) */}
      <div className="flex-1 min-h-0 flex gap-3 overflow-hidden">
        
        {/* Left Side: Station List (30%) */}
        <div className="w-[30%] flex flex-col min-h-0 border border-gray-200 rounded-lg overflow-hidden bg-white">
          <div className="bg-gray-100 border-b border-gray-200 px-2 py-1.5 shrink-0 flex items-center justify-between">
            <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">Stations</span>
            <span className="text-[9px] font-bold text-gray-400">{stations.length} Total</span>
          </div>
          <div className="flex-1 overflow-y-auto slim-scroll">
            {stations.map((station) => {
              const colors = getStatusColors(station.status);
              const isSelected = selectedStationId === station.id;
              const visibleStationProtocols = station.protocols.filter(p => !archivedProtocols.has(p.id));
              const stationStatuses = visibleStationProtocols.map(p => protocolExecStatus[p.id] ?? 'idle');
              const stationExec: ExecutionStatus = stationStatuses.every(s => s === 'executed') && visibleStationProtocols.length > 0
                ? 'executed'
                : stationStatuses.some(s => s === 'pending') ? 'pending' : 'idle';
              
              return (
                <button
                  key={station.id}
                  onClick={() => setSelectedStationId(station.id)}
                  className={`w-full flex items-center text-left border-b border-gray-100 transition-colors relative hover:bg-gray-50 group px-2 py-1.5
                    ${isSelected ? 'bg-purple-50/50' : 'bg-white'}
                  `}
                >
                  <div className={`w-1.5 h-full absolute left-0 top-0 ${colors.bg}`} />
                  <div className="pl-2 pr-1 flex-1 min-w-0 flex flex-col overflow-hidden">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className={`text-[11px] font-bold truncate min-w-0 flex-1 ${isSelected ? 'text-[#4B0082]' : 'text-gray-800'}`}>
                        {station.name}
                      </span>
                      {(() => {
                        // Calculate station-level completion
                        const allTasks = visibleStationProtocols.flatMap(p => p.substepTasks || []);
                        const doneTasks = allTasks.filter(t => {
                          const key = `${station.name}::${t.taskName}::${visibleStationProtocols.find(p => p.substepTasks?.includes(t))?.title}`;
                          return taskCompletionMap[key];
                        }).length;
                        const allComplete = allTasks.length > 0 && doneTasks === allTasks.length;
                        if (allComplete) return <span className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />;
                        if (stationExec === 'pending') return <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 animate-pulse" />;
                        if (doneTasks > 0) return <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />;
                        return null;
                      })()}
                    </div>
                    <span className={`text-[9px] font-semibold truncate ${colors.text}`}>
                      {station.statusText}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Detail Panel (70%) */}
        <div className="w-[70%] flex flex-col min-h-0 border border-gray-200 rounded overflow-hidden bg-white">
          <motion.div 
            key={selectedStation.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col h-full"
          >
            {/* Context Header */}
            <div className={`px-4 py-2.5 border-b border-gray-200 flex items-center justify-between shrink-0 ${getStatusColors(selectedStation.status).lightBg}`}>
              <div className="flex items-center gap-2">
                {(() => {
                  const Icon = getStatusColors(selectedStation.status).icon;
                  return <Icon className={`w-4 h-4 ${getStatusColors(selectedStation.status).text}`} />;
                })()}
                <div>
                  <h3 className="font-bold text-gray-900 text-sm leading-none">{selectedStation.name}</h3>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${getStatusColors(selectedStation.status).text}`}>
                    {selectedStation.statusText}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {visibleProtocols.length > 0 && (
                  <Button
                    onClick={() => visibleProtocols.forEach(p => {
                      if ((protocolExecStatus[p.id] ?? 'idle') === 'idle') handleAcknowledge(p.id);
                    })}
                    disabled={currentExecStatus !== 'idle'}
                    className={`text-[10px] h-7 px-4 font-bold tracking-wide shadow-sm transition-all rounded-md ${
                      currentExecStatus === 'idle'
                        ? 'bg-[#4B0082] hover:bg-[#3a0066] text-white border-none'
                        : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                    }`}
                  >
                    {currentExecStatus === 'idle' ? (
                      <span>Acknowledge All</span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <CheckCheck className="w-3 h-3" />
                        Acknowledged
                      </span>
                    )}
                  </Button>
                )}
              </div>
            </div>

            {/* Inner layout: section label + scrollable 2-col grid */}
            <div className="flex flex-col flex-1 min-h-0 bg-gray-50/50">

              {/* Section label */}
              <div className="shrink-0 px-3 pt-2.5 pb-1.5 border-b border-gray-100">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Prescriptive Protocols
                </h4>
              </div>

              {visibleProtocols.length > 0 ? (
                <div className="flex-1 min-h-0 overflow-y-auto slim-scroll px-3 py-2">
                  <div className="grid grid-cols-2 gap-2 items-start">
                    {visibleProtocols.map((protocol, index) => {
                      const isExpanded = expandedProtocols[protocol.id];
                      const execStatus = protocolExecStatus[protocol.id] ?? 'idle';
                      const statusColor = getStatusColors(selectedStation.status);
                      // Count completed tasks for this protocol
                      const completedCount = protocol.substepTasks.filter(t => {
                        const key = `${selectedStation.name}::${t.taskName}::${protocol.title}`;
                        return taskCompletionMap[key];
                      }).length;
                      const totalCount = protocol.substepTasks.length;

                      return (
                        <div key={protocol.id} className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden flex flex-col">
                          
                          {/* Card Header */}
                          <div className="px-3 pt-2.5 pb-2 border-b border-gray-100 flex flex-col gap-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest">Protocol</span>
                              <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${statusColor.lightBg} ${statusColor.text}`}>
                                #{String(index + 1).padStart(2, '0')}
                              </span>
                            </div>
                            <p className="text-[11px] font-bold text-gray-900 leading-snug">{protocol.title}</p>
                            <p className="text-[9.5px] text-gray-500 leading-tight mt-1 mb-0.5 italic">
                              {protocol.description}
                            </p>
                          </div>

                          {/* Tags */}
                          <div className="px-3 py-1.5 flex items-center gap-1.5 border-b border-gray-100 flex-wrap">
                            <span className="text-[8px] font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full">
                              {protocol.substeps.length} Steps
                            </span>
                            <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${
                              selectedStation.status === 'urgent'
                                ? 'bg-red-100 text-red-600'
                                : selectedStation.status === 'warning'
                                ? 'bg-yellow-100 text-yellow-700'
                                : 'bg-green-100 text-green-600'
                            }`}>
                              {selectedStation.status === 'urgent' ? '● Urgent' : selectedStation.status === 'warning' ? '● Warning' : '● Normal'}
                            </span>
                            {execStatus !== 'idle' && (
                              <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${
                                completedCount === totalCount && totalCount > 0
                                  ? 'bg-green-100 text-green-600'
                                  : completedCount > 0
                                  ? 'bg-amber-100 text-amber-600'
                                  : 'bg-purple-100 text-purple-600'
                              }`}>
                                {completedCount === totalCount && totalCount > 0
                                  ? '✓ All Done'
                                  : `${completedCount}/${totalCount} Done`}
                              </span>
                            )}
                          </div>

                          {/* Collapsible substeps */}
                          <AnimatePresence>
                            {isExpanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden bg-purple-50/30"
                              >
                                <ul className="px-3 pt-2 pb-1.5 space-y-1.5">
                                  {protocol.substepTasks.map((task, i) => {
                                    const taskKey = `${selectedStation.name}::${task.taskName}::${protocol.title}`;
                                    const isTaskDone = taskCompletionMap[taskKey];
                                    return (
                                    <li key={i} className="flex items-start gap-1.5">
                                      <div className={`w-3.5 h-3.5 rounded flex items-center justify-center text-[8px] font-bold shrink-0 mt-0.5 ${
                                        isTaskDone ? 'bg-green-100 text-green-600' : 'bg-[#4B0082]/10 text-[#4B0082]'
                                      }`}>
                                        {isTaskDone ? '✓' : i + 1}
                                      </div>
                                      <span className={`text-[10px] font-medium leading-tight ${
                                        isTaskDone ? 'text-green-600 line-through' : 'text-gray-700'
                                      }`}>{task.label}</span>
                                    </li>
                                  );})}
                                </ul>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* View Steps toggle */}
                          <button
                            onClick={() => toggleProtocol(protocol.id)}
                            className="w-full flex items-center justify-center gap-1 px-3 py-1.5 border-t border-gray-100 hover:bg-gray-50 transition-colors text-[#4B0082]"
                          >
                            <span className="text-[9px] font-bold uppercase tracking-wider">
                              {isExpanded ? 'Collapse' : 'View Steps'}
                            </span>
                            <svg
                              className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>

                          {/* Per-card Action Buttons */}
                          <div className="px-3 pb-2.5 pt-1.5 border-t border-gray-100 bg-gray-50/50 flex gap-2">
                            <Button
                              onClick={() => handleAcknowledge(protocol.id)}
                              disabled={execStatus !== 'idle'}
                              className={`flex-[2] text-[10px] font-bold uppercase tracking-wide transition-colors flex items-center justify-center gap-1.5 rounded-lg py-1.5 h-auto ${
                                execStatus === 'idle'
                                  ? 'border border-[#4B0082]/30 text-[#4B0082] hover:bg-[#4B0082] hover:text-white bg-transparent'
                                  : 'border border-gray-200 text-gray-400 bg-gray-100 cursor-not-allowed'
                              }`}
                            >
                              {execStatus === 'idle' ? (
                                <span>Acknowledge</span>
                              ) : (
                                <span className="flex items-center gap-1">
                                  <CheckCheck className="w-3 h-3" />
                                  Acknowledged
                                </span>
                              )}
                            </Button>
                            
                            <Button
                              onClick={() => handleArchive(protocol.id)}
                              className="flex-1 text-[10px] font-bold uppercase tracking-wide transition-colors flex items-center justify-center gap-1.5 rounded-lg py-1.5 h-auto border border-[#4B0082]/30 text-[#4B0082] hover:bg-[#4B0082] hover:text-white bg-transparent"
                            >
                              <Archive className="w-3 h-3" />
                              Archive
                            </Button>
                          </div>

                          {/* Per-card execution pipeline */}
                          <CardExecPipeline
                            status={execStatus}
                            completedCount={completedCount}
                            totalCount={totalCount}
                          />

                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center bg-white border border-gray-200 rounded m-3 p-8 text-center">
                  <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-3" />
                  <p className="text-sm font-bold text-gray-600 mb-1">No Active Protocols Required</p>
                  <p className="text-[11px] text-gray-400 font-medium">This station is operating within normal parameters. No intervention needed at this time.</p>
                </div>
              )}

            </div>
          </motion.div>
        </div>

      </div>

      {/* Quick Stats Footer */}
      <div className="mt-3 pt-2 border-t border-gray-200 grid grid-cols-3 gap-2 shrink-0">
        <div className="bg-red-50 border border-red-200 rounded p-1.5 text-center flex items-center justify-center gap-2">
          <span className="text-[10px] text-red-600 font-bold uppercase tracking-wider">Urgent</span>
          <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">{urgentCount}</span>
        </div>
        <div className="bg-yellow-50 border border-yellow-200 rounded p-1.5 text-center flex items-center justify-center gap-2">
          <span className="text-[10px] text-yellow-700 font-bold uppercase tracking-wider">Warning</span>
          <span className="bg-yellow-400 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">{warningCount}</span>
        </div>
        <div className="bg-green-50 border border-green-200 rounded p-1.5 text-center flex items-center justify-center gap-2">
          <span className="text-[10px] text-green-600 font-bold uppercase tracking-wider">Normal</span>
          <span className="bg-green-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">{normalCount}</span>
        </div>
      </div>
    </div>
  );
}