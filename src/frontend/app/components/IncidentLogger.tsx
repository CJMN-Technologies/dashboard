import React, { useEffect, useState } from 'react';
import { supabase } from '../../../backend/supabase';
import { fetchWithCache } from '../utils/fetchWithCache';
import { toast } from 'sonner';
import { AlertCircle, CheckCircle2, Clock, MapPin, Search, ShieldAlert, CheckCircle, Activity, Camera, X } from 'lucide-react';
import { Button } from './ui/button';

export interface GroundIncident {
  id: string;
  reporter_username: string;
  station_name: string;
  incident_type: string;
  description: string;
  severity: string;
  photo_url: string;
  status: 'pending' | 'acknowledged' | 'resolved';
  created_at: string;
}

export function IncidentLogger() {
  const [incidents, setIncidents] = useState<GroundIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImageModal, setSelectedImageModal] = useState<string | null>(null);

  const fetchIncidents = async () => {
    setLoading(true);
    const { data, error, isCached } = await fetchWithCache('incidents', async () => 
      await supabase.schema('gcs').from('incidents').select('*').order('created_at', { ascending: false })
    );
    
    if (isCached && data) {
      toast.info('Displaying cached incidents. You are currently offline.');
    }
    
    if (data && !error) {
      setIncidents(data as GroundIncident[]);
    } else if (error) {
      toast.error('Failed to load incidents', { description: error.message });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchIncidents();
    
    // Subscribe to realtime changes
    const channel = supabase.channel('gcs_incidents')
      .on('postgres_changes', { event: '*', schema: 'gcs', table: 'incidents' }, () => {
        fetchIncidents();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleAcknowledge = async (id: string) => {
    const { error } = await supabase.schema('gcs').from('incidents').update({ status: 'acknowledged' }).eq('id', id);
    if (error) toast.error('Failed to acknowledge incident');
    else toast.success('Incident Acknowledged');
  };

  const handleResolve = async (id: string) => {
    const { error } = await supabase.schema('gcs').from('incidents').update({ status: 'resolved', resolved_at: new Date().toISOString() }).eq('id', id);
    if (error) toast.error('Failed to resolve incident');
    else toast.success('Incident Resolved');
  };

  const getSeverityColors = (sev: string) => {
    switch(sev.toLowerCase()) {
      case 'critical': return 'bg-red-50 text-red-700 border-red-200';
      case 'warning': return 'bg-amber-50 text-amber-700 border-amber-200';
      default: return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-white rounded-lg border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between shrink-0 bg-gray-50/50">
        <div className="flex items-start gap-3">
          <div className="mt-0.5"><ShieldAlert size={22} className="text-[#4B0082]" /></div>
          <div>
            <h2 className="text-base text-[#4B0082] tracking-widest leading-tight uppercase font-bold">
              Operational Incident Control Board
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed mt-1">
              Live audit grid of anomalies and safety incidents reported by ground operations.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white border border-gray-200 rounded-lg flex items-center px-3 py-1.5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse mr-2" />
            <span className="text-[11px] font-bold tracking-widest uppercase text-slate-600">Live Sync</span>
          </div>
          <Button onClick={fetchIncidents} variant="outline" size="sm" className="h-8 text-xs font-semibold text-[#4B0082]">
            Refresh
          </Button>
        </div>
      </div>

      {/* Grid Content */}
      <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
        {loading ? (
          <div className="flex items-center justify-center h-40 text-gray-400">Loading...</div>
        ) : incidents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-gray-400">
            <ShieldAlert className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-sm">No incidents reported yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {incidents.map((inc) => (
              <div key={inc.id} className="bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden hover:shadow-md transition-shadow">
                {/* Card Header */}
                <div className="px-4 py-3 border-b border-gray-50 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                    <MapPin className="w-3.5 h-3.5" />
                    {inc.station_name}
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${getSeverityColors(inc.severity)}`}>
                    {inc.severity}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="text-sm font-bold text-slate-800 mb-2 leading-tight">
                    {inc.incident_type}
                  </h3>
                  <p className="text-xs text-slate-600 mb-4 line-clamp-3">
                    {inc.description}
                  </p>
                  
                  {/* Image Attachment (Click to open in-app modal) */}
                  {inc.photo_url && (
                    <div 
                      onClick={() => setSelectedImageModal(inc.photo_url)}
                      className="mb-4 rounded-md border border-gray-200 overflow-hidden relative group h-28 bg-gray-100 cursor-pointer"
                      title="Click to View Full Photo"
                    >
                      <img src={inc.photo_url} alt="Incident attachment" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-bold">
                        <Camera className="w-4 h-4 text-white" />
                        <span>Click to Expand</span>
                      </div>
                    </div>
                  )}

                  {/* Meta */}
                  <div className="mt-auto grid grid-cols-2 gap-2 border-t border-gray-50 pt-3">
                    <div className="flex flex-col">
                      <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400">Reported By</span>
                      <span className="text-xs font-semibold text-slate-700 truncate">{inc.reporter_username}</span>
                    </div>
                    <div className="flex flex-col text-right">
                      <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400">Time Logged</span>
                      <span className="text-xs font-semibold text-slate-700">{new Date(inc.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-3 bg-gray-50 border-t border-gray-100 flex gap-2">
                  {inc.status === 'pending' ? (
                    <Button 
                      onClick={() => handleAcknowledge(inc.id)}
                      className="w-full bg-[#4B0082] hover:bg-[#3b0066] text-white text-xs font-bold h-9 uppercase tracking-wider"
                    >
                      Acknowledge
                    </Button>
                  ) : inc.status === 'acknowledged' ? (
                    <Button 
                      onClick={() => handleResolve(inc.id)}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold h-9 uppercase tracking-wider"
                    >
                      <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                      Mark Resolved
                    </Button>
                  ) : (
                    <div className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-bold text-emerald-600 uppercase tracking-widest">
                      <CheckCircle2 className="w-4 h-4" />
                      Resolved
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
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