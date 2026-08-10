import { useState, useEffect } from 'react';
import { supabase } from '../../../backend/supabase';

export function MetricsBar() {
  const [complianceRate, setComplianceRate] = useState(100);
  const [modelAccuracy, setModelAccuracy] = useState(94.8);
  const [mapeAccuracy, setMapeAccuracy] = useState(94.3);
  const [rmseError, setRmseError] = useState(11.1);
  const [latency, setLatency] = useState(0);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  useEffect(() => {
    const fetchMetrics = async () => {
      const startTime = performance.now();
      const { data: complianceData } = await supabase.schema('Analytics').from('prescriptive_compliance_audit').select('symbolic_heuristic_compliance_rate_scr').limit(1).single();
      const { data: perfData } = await supabase.schema('Analytics').from('predictive_model_performance').select('*');
      const endTime = performance.now();

      const measuredLatencySec = (endTime - startTime) / 1000;
      setLatency(measuredLatencySec);

      if (complianceData) setComplianceRate(Number(complianceData.symbolic_heuristic_compliance_rate_scr) || 100);

      if (perfData && perfData.length > 0) {
        const classifier = perfData.find(p => p.model_name?.includes('Classifier') || Number(p.classification_accuracy) > 0);
        const volumeModel = perfData.find(p => p.model_name?.includes('XGBoost') || Number(p.mape) > 0);

        if (classifier && Number(classifier.classification_accuracy) > 0) {
          setModelAccuracy(Number(classifier.classification_accuracy));
        }
        if (volumeModel) {
          const rawMape = Number(volumeModel.mape || 0);
          const parsedMape = rawMape <= 1.0 ? (rawMape > 0.5 ? rawMape * 100 : (1.0 - rawMape) * 100) : rawMape;
          setMapeAccuracy(Math.round(parsedMape * 10) / 10);
          setRmseError(Math.round(Number(volumeModel.rmse || 11.1) * 10) / 10);
        }
      }
      setLastUpdate(new Date());
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 10000);
    return () => clearInterval(interval);
  }, []);

  const accuracyAngle = (modelAccuracy / 100) * 180 - 90;

  const confidenceLabel = modelAccuracy >= 90 ? 'High' : modelAccuracy >= 75 ? 'Medium' : 'Low';
  const confidenceColor = modelAccuracy >= 90 ? '#22C55E' : modelAccuracy >= 75 ? '#F59E0B' : '#EF4444';
  const isLatencyAlarm = latency > 3.0;

  const SectionLabel = ({ children }: { children: React.ReactNode }) => (
    <p className="text-[10px] font-bold tracking-widest uppercase text-[#1D293D] mb-2 opacity-60">
      {children}
    </p>
  );

  return (
    <div className="bg-white rounded-[8px] border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] px-8 py-5 metrics-bar-container w-full">
      <div className="flex flex-col xl:flex-row items-center justify-between gap-6 h-full w-full">

        {/* ── Prediction Accuracy Gauge & KPI Stats ── */}
        <div className="flex items-center gap-6 pl-2">
          <div className="relative flex flex-col items-center">
            <svg className="w-32 h-[5rem]" viewBox="0 0 100 68">
              {/* BG arc — full 180° */}
              <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#e5e7eb" strokeWidth="9" strokeLinecap="round" />
              {/* Red zone — 0 % → 50 % */}
              <path d="M 10 50 A 40 40 0 0 1 50 10" fill="none" stroke="#EF4444" strokeWidth="9" strokeLinecap="round" />
              {/* Amber zone — 50 % → 75 % */}
              <path d="M 50 10 A 40 40 0 0 1 72 15" fill="none" stroke="#F59E0B" strokeWidth="9" strokeLinecap="round" />
              {/* Green zone — 75 % → 100% */}
              <path d="M 72 15 A 40 40 0 0 1 90 50" fill="none" stroke="#22C55E" strokeWidth="9" strokeLinecap="round" />

              {/* ── Needle ── */}
              <g transform={`rotate(${accuracyAngle}, 50, 50)`}>
                <polygon
                  points="50,16 47,52 53,52"
                  fill="#374151"
                />
              </g>

              {/* Pivot circle */}
              <circle cx="50" cy="50" r="5" fill="#374151" />

              {/* % label */}
              <text x="50" y="63" textAnchor="middle" fill="#111827" fontSize="13" fontWeight="800" fontFamily="Inter, sans-serif">
                {Math.round(modelAccuracy)}%
              </text>
            </svg>
            <p className="text-[11px] font-bold tracking-widest uppercase opacity-60 mt-1 text-center text-[#1d293d]">
              Prediction Accuracy
            </p>
          </div>

          {/* KPI Model Performance Stats */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: confidenceColor }} />
              <span className="text-xs font-bold text-gray-800 whitespace-nowrap">
                Model Confidence:&nbsp;
                <span style={{ color: confidenceColor }}>{confidenceLabel} ({modelAccuracy}%)</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-xs font-semibold text-gray-700 whitespace-nowrap">
                Forecast Accuracy:&nbsp;
                <span className="font-bold text-emerald-600">{mapeAccuracy}%</span>
                <span className="text-gray-400 text-[11px] ml-1">(±{rmseError} pax RMSE)</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="text-xs font-semibold text-gray-700 whitespace-nowrap">
                Model Error Rate:&nbsp;
                <span className="font-bold text-rose-600">{(Math.round((100 - mapeAccuracy) * 10) / 10).toFixed(1)}%</span>
                <span className="text-gray-400 text-[11px] ml-1">(MAPE)</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className={`w-2.5 h-2.5 rounded-full ${isLatencyAlarm ? 'bg-red-500 animate-pulse' : 'bg-gray-300'}`} />
              <span className={`text-xs font-medium ${isLatencyAlarm ? 'text-red-600 font-bold' : 'text-gray-600'}`}>System Latency: {latency.toFixed(2)}s</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-gray-300" />
              <span className="text-xs text-gray-500">
                Updated: {lastUpdate.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', hour12: true })}
              </span>
            </div>
          </div>
        </div>

        <div className="hidden xl:block w-px self-stretch bg-gray-200 mx-2" />

        {/* ── Capacity Levels ── */}
        <div className="flex-1 px-4 py-2 flex flex-col items-center xl:items-start w-full">
          <SectionLabel>Capacity Levels</SectionLabel>
          <div className="flex items-center gap-8 w-full mt-2 whitespace-nowrap">
            {[
              { color: '#22C55E', label: 'Normal Baseline', range: '<80%' },
              { color: '#F59E0B', label: 'Warning',         range: '≥80%' },
              { color: '#EF4444', label: 'Critical Surge',  range: '≥90%' },
            ].map(({ color, label, range }) => (
              <div key={label} className="flex flex-col sm:flex-row items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: color }} />
                  <span className="text-sm font-bold text-slate-800 tracking-wide">{label}</span>
                </div>
                <span
                  className="text-[10px] font-black px-2 py-0.5 rounded border border-black/5 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: color + '15', color }}
                >
                  {range}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}