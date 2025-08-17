
import React from 'react';
import type { LedgerEntry } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface EquityChartProps {
  data: LedgerEntry[];
}

const CustomTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-gray-800 border border-gray-600 rounded-md p-3 text-sm">
        <p className="label text-gray-300">{`Trade #${label + 1}`}</p>
        <p className="intro text-cyan-400">{`Equity: $${payload[0].value.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`}</p>
        <p className="text-gray-400">{`Timestamp: ${new Date(payload[0].payload.timestamp).toLocaleString()}`}</p>
      </div>
    );
  }
  return null;
};

const EquityChart: React.FC<EquityChartProps> = ({ data }) => {
  if (data.length === 0) {
      return <div className="flex items-center justify-center h-full text-gray-500">No trade data to display.</div>;
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        data={data}
        margin={{
          top: 5,
          right: 30,
          left: 20,
          bottom: 5,
        }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#4A5568" />
        <XAxis 
            dataKey="timestamp" 
            tickFormatter={(tick, index) => `${index + 1}`} 
            stroke="#9CA3AF" 
            label={{ value: 'Trade Number', position: 'insideBottom', offset: -5, fill: '#9CA3AF' }}
        />
        <YAxis 
            stroke="#9CA3AF" 
            domain={['dataMin', 'dataMax']}
            tickFormatter={(tick) => `$${Number(tick).toLocaleString()}`}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ color: '#E5E7EB' }}/>
        <Line type="monotone" dataKey="equity" stroke="#22D3EE" strokeWidth={2} dot={false} name="Equity Curve"/>
      </LineChart>
    </ResponsiveContainer>
  );
};

export default EquityChart;
