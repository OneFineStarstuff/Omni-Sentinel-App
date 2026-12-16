import React from 'react';
export const CircularGauge = ({ value, color = '#22d3ee' }: { value: number, color?: string }) => {
  const radius = 40;
  const circum = 2 * Math.PI * radius;
  const offset = circum - (value / 100) * circum;
  return (
    <div className="relative flex items-center justify-center">
      <svg className="w-32 h-32 transform -rotate-90">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="#1e293b" strokeWidth="8" />
        <circle cx="64" cy="64" r={radius} fill="none" stroke={color} strokeWidth="8" strokeDasharray={circum} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="text-2xl font-mono font-bold text-slate-100">{value}%</span>
      </div>
    </div>
  );
};
