import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { TrendingUp, Users, Monitor, AlertCircle } from "lucide-react";

const hourlyData = [
  { time: '12 AM', predicted: 0, historical: 0 },
  { time: '1 AM', predicted: 0, historical: 0 },
  { time: '2 AM', predicted: 0, historical: 0 },
  { time: '3 AM', predicted: 0, historical: 0 },
  { time: '4 AM', predicted: 0, historical: 0 },
  { time: '5 AM', predicted: 0, historical: 0 },
  { time: '6 AM', predicted: 0, historical: 0 },
  { time: '7 AM', predicted: 0, historical: 0 },
  { time: '8 AM', predicted: 0, historical: 0 },
  { time: '9 AM', predicted: 0, historical: 0 },
  { time: '10 AM', predicted: 0, historical: 0 },
  { time: '11 AM', predicted: 0, historical: 0 },
  { time: '12 PM', predicted: 0, historical: 0 },
  { time: '1 PM', predicted: 0, historical: 0 },
  { time: '2 PM', predicted: 0, historical: 0 },
  { time: '3 PM', predicted: 0, historical: 0 },
  { time: '4 PM', predicted: 0, historical: 0 },
  { time: '5 PM', predicted: 0, historical: 0 },
  { time: '6 PM', predicted: 0, historical: 0 },
  { time: '7 PM', predicted: 0, historical: 0 },
  { time: '8 PM', predicted: 0, historical: 0 },
  { time: '9 PM', predicted: 0, historical: 0 },
  { time: '10 PM', predicted: 0, historical: 0 },
  { time: '11 PM', predicted: 0, historical: 0 },
];

export function PassengerVolumeForecast() {
  const formatYAxis = (tickItem: number) => {
    return `${tickItem / 1000}k`;
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl w-full p-6 shadow-sm mx-auto flex flex-col gap-6 font-sans">
      {/* Header Section */}
      <div className="flex items-center justify-between border-b border-gray-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#800080]/10 rounded-lg">
            <TrendingUp className="w-5 h-5 text-[#800080]" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">Station Hourly Forecast</h2>
        </div>
        <button className="px-4 py-2 bg-gray-50 hover:bg-gray-100 text-sm font-semibold text-gray-700 rounded-lg transition-colors border border-gray-200 shadow-sm">
          24 Hours
        </button>
      </div>

      {/* Content Area */}
      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left Column: Vertical Text Panel */}
        <div className="w-full lg:w-1/4 flex flex-col gap-4">
          <div className="bg-[#001848]/5 border border-[#001848]/10 rounded-xl p-5 flex flex-col gap-1">
            <div className="flex items-center gap-2 text-[#001848]/70 mb-2">
              <Users className="w-4 h-4" />
              <span className="text-sm font-semibold uppercase tracking-wider">Current Staff</span>
            </div>
            <span className="text-3xl font-bold text-[#001848]">0</span>
          </div>

          <div className="bg-[#001848]/5 border border-[#001848]/10 rounded-xl p-5 flex flex-col gap-1">
            <div className="flex items-center gap-2 text-[#001848]/70 mb-2">
              <Monitor className="w-4 h-4" />
              <span className="text-sm font-semibold uppercase tracking-wider">Active Monitors</span>
            </div>
            <span className="text-3xl font-bold text-[#001848]">0</span>
          </div>

          <div className="bg-[#E76811]/10 border border-[#E76811]/20 rounded-xl p-5 flex flex-col gap-1">
            <div className="flex items-center gap-2 text-[#E76811] mb-2">
              <AlertCircle className="w-4 h-4" />
              <span className="text-sm font-semibold uppercase tracking-wider">Trigger Event</span>
            </div>
            <span className="text-lg font-bold text-gray-900 leading-tight mt-1">
              No Active Event
              <span className="block text-sm font-medium text-[#E76811]/80 mt-1">0 Pax</span>
            </span>
          </div>
        </div>

        {/* Right Column: Bar Chart */}
        <div className="w-full lg:w-3/4 h-[420px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={hourlyData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              barGap={0}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
              <XAxis 
                dataKey="time" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#6B7280', fontSize: 11 }} 
                dy={10}
                interval="preserveStartEnd"
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#6B7280', fontSize: 11 }} 
                tickFormatter={formatYAxis}
              />
              <Tooltip 
                cursor={{ fill: '#F3F4F6' }}
                contentStyle={{ borderRadius: '8px', border: '1px solid #E5E7EB', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                formatter={(value: number) => [`${value.toLocaleString()} pax`, undefined]}
              />
              <Legend 
                verticalAlign="top" 
                height={40} 
                iconType="circle"
                wrapperStyle={{ fontSize: '13px', color: '#374151', paddingBottom: '10px' }}
              />
              <Bar 
                dataKey="historical" 
                name="Historical Average" 
                fill="#001848" 
                fillOpacity={0.4} 
                radius={[2, 2, 0, 0]} 
              />
              <Bar 
                dataKey="predicted" 
                name="Predicted Surge" 
                fill="#E76811" 
                radius={[2, 2, 0, 0]} 
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
