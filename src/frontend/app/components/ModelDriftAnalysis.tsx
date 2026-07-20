import React, { useEffect, useState } from 'react';
import { supabase } from '../../../backend/supabase';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Area, AreaChart } from 'recharts';
import { Activity, Database, AlertTriangle, TrendingDown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

const LRT2_STATIONS = [
  'Recto', 'Legarda', 'Pureza', 'V. Mapa', 'J. Ruiz', 'Gilmore', 'Betty Go-Belmonte', 'Araneta Center-Cubao', 'Anonas', 'Katipunan', 'Santolan', 'Marikina-Pasig', 'Antipolo'
];

interface DriftData {
  date: string;
  hour_period: string;
  actual_volume: number;
  predicted_volume: number;
  error: number;
  absolute_percentage_error: number;
  time_label: string;
}

export function ModelDriftAnalysis() {
  const [station, setStation] = useState('Recto');
  const [data, setData] = useState<DriftData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    const { data: drift, error } = await supabase
      .schema('Analytics')
      .from('descriptive_model_auditing_drift_tracking')
      .select('*')
      .eq('station_name', station)
      .order('date', { ascending: true })
      .order('hour_period', { ascending: true })
      .limit(24);

    if (drift && !error) {
      const formatted = drift.map((d: any) => ({
        ...d,
        time_label: `${new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${d.hour_period}`,
      }));
      setData(formatted);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [station]);

  const avgMAPE = data.length > 0 ? (data.reduce((acc, curr) => acc + curr.absolute_percentage_error, 0) / data.length).toFixed(2) : 0;
  const isDrifting = Number(avgMAPE) > 15; // Threshold for drift alert

  return (
    <div className="w-full h-full flex flex-col bg-white rounded-lg border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] overflow-hidden font-['Inter']">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between shrink-0 bg-gray-50/50">
        <div className="flex items-start gap-3">
          <div className="mt-0.5"><Database size={22} className="text-[#4B0082]" /></div>
          <div>
            <h2 className="text-base text-[#4B0082] tracking-widest leading-tight uppercase font-bold">
              Model Auditing & Drift Analysis
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed mt-1">
              Trace predictive precision and monitor ML model drift over time.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {isDrifting && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-3 py-1.5 rounded-lg">
              <AlertTriangle className="w-4 h-4 animate-pulse" />
              <span className="text-[10px] font-bold tracking-widest uppercase">Drift Detected</span>
            </div>
          )}
          <Select value={station} onValueChange={setStation}>
            <SelectTrigger className="w-[180px] bg-white border-gray-200">
              <SelectValue placeholder="Select Station" />
            </SelectTrigger>
            <SelectContent>
              {LRT2_STATIONS.map((s) => (
                <SelectItem key={s} value={s}>{s} Station</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="p-6 flex-1 flex flex-col gap-6 overflow-y-auto">
        {/* KPI Cards */}
        <div className="grid grid-cols-3 gap-5">
          <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.15em] text-gray-400 uppercase mb-1">Average MAPE</p>
              <h3 className="text-3xl font-black text-[#4B0082] tracking-tight">{avgMAPE}%</h3>
            </div>
            <Activity className="w-8 h-8 text-[#4B0082]/20" />
          </div>
          <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.15em] text-gray-400 uppercase mb-1">Data Points</p>
              <h3 className="text-3xl font-black text-slate-700 tracking-tight">{data.length}</h3>
            </div>
            <Database className="w-8 h-8 text-slate-200" />
          </div>
          <div className={`border rounded-xl p-5 shadow-sm flex items-center justify-between ${isDrifting ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
            <div>
              <p className={`text-[10px] font-bold tracking-[0.15em] uppercase mb-1 ${isDrifting ? 'text-red-500' : 'text-emerald-600'}`}>Model Health</p>
              <h3 className={`text-xl font-black tracking-tight ${isDrifting ? 'text-red-700' : 'text-emerald-700'}`}>
                {isDrifting ? 'RECALIBRATION NEEDED' : 'OPTIMAL'}
              </h3>
            </div>
            {isDrifting ? <TrendingDown className="w-8 h-8 text-red-300" /> : <Activity className="w-8 h-8 text-emerald-300" />}
          </div>
        </div>

        {/* Charts */}
        <div className="bg-white border border-gray-100 rounded-xl p-6 shadow-sm flex-1 flex flex-col min-h-[400px]">
          <h3 className="text-xs font-bold tracking-[0.1em] text-slate-500 uppercase mb-6">Actual vs Predicted Volume</h3>
          {loading ? (
            <div className="flex-1 flex items-center justify-center text-slate-400">Loading metrics...</div>
          ) : data.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-slate-400">No data available for this station.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorPredicted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4B0082" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#4B0082" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis 
                  dataKey="time_label" 
                  tick={{ fontSize: 10, fill: '#9ca3af' }} 
                  axisLine={false} 
                  tickLine={false} 
                  dy={10} 
                  minTickGap={30}
                />
                <YAxis 
                  tick={{ fontSize: 10, fill: '#9ca3af' }} 
                  axisLine={false} 
                  tickLine={false} 
                  dx={-10}
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }} />
                <Area 
                  type="monotone" 
                  dataKey="predicted_volume" 
                  name="Predicted Volume" 
                  stroke="#4B0082" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorPredicted)" 
                />
                <Line 
                  type="monotone" 
                  dataKey="actual_volume" 
                  name="Actual Volume" 
                  stroke="#E76811" 
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3, fill: '#E76811' }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
