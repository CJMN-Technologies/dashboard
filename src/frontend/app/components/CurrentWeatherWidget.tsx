import React, { useEffect, useState } from 'react';
import { supabase } from '../../../backend/supabase';
import { Cloud, Droplets, Wind, ThermometerSun, AlertCircle } from 'lucide-react';

export function CurrentWeatherWidget() {
  const [weather, setWeather] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWeather = async () => {
      const { data, error } = await supabase
        .schema('Analytics')
        .from('current_weather_feed')
        .select('*')
        .limit(1)
        .single();
      
      if (!error && data) {
        setWeather(data);
      }
      setLoading(false);
    };

    fetchWeather();
    
    // Poll every 5 minutes
    const interval = setInterval(fetchWeather, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-lg border border-[#F2F2F2] p-4 flex items-center justify-center shadow-[0_8px_30px_rgba(0,0,0,0.06)] h-[120px]">
        <div className="text-sm text-gray-400 font-['Inter']">Fetching Weather API...</div>
      </div>
    );
  }

  if (!weather) {
    return (
      <div className="bg-white rounded-lg border border-[#F2F2F2] p-4 flex items-center justify-center shadow-[0_8px_30px_rgba(0,0,0,0.06)] h-[120px]">
        <div className="text-sm text-gray-400 flex items-center gap-2 font-['Inter']">
          <AlertCircle className="w-4 h-4" /> No weather data available
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[8px] border border-[#F2F2F2] shadow-[0_8px_30px_rgba(0,0,0,0.06)] p-5 font-['Inter'] flex flex-col justify-between shrink-0">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Cloud className="w-4 h-4 text-[#0EA5E9]" />
          <h2 className="text-[13px] text-[#2F4F4F] tracking-widest uppercase font-bold">
            Live Weather Conditions
          </h2>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-white bg-[#0EA5E9] px-2 py-0.5 rounded-full">
          {weather.trigger_category || 'Clear'}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-gray-400">
            <ThermometerSun className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Temp</span>
          </div>
          <span className="text-lg font-black text-gray-800">{weather.temperature_temp_max}°C</span>
        </div>

        <div className="flex flex-col gap-1 border-l pl-4 border-gray-100">
          <div className="flex items-center gap-1.5 text-gray-400">
            <Droplets className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Humidity</span>
          </div>
          <span className="text-lg font-black text-gray-800">{weather.humidity}%</span>
        </div>

        <div className="flex flex-col gap-1 border-l pl-4 border-gray-100">
          <div className="flex items-center gap-1.5 text-gray-400">
            <Wind className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Wind</span>
          </div>
          <span className="text-lg font-black text-gray-800">{weather.wind_speed} m/s</span>
        </div>

        <div className="flex flex-col gap-1 border-l pl-4 border-gray-100">
          <div className="flex items-center gap-1.5 text-gray-400">
            <Cloud className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Rainfall</span>
          </div>
          <span className="text-lg font-black text-gray-800">{weather.rainfall_mm} mm</span>
        </div>
      </div>
    </div>
  );
}
