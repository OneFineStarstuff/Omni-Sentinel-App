import React from 'react';
export const MiniLineChart = ({ data, color = '#22d3ee' }: { data: number[], color?: string }) => {
  if (!data || data.length === 0) return null;
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1;
  const points = data.map((val, i) => `${(i / (data.length - 1)) * 80},${24 - ((val - min) / range) * 20 - 2}`).join(' ');
  return (
    <svg width="80" height="24" viewBox="0 0 80 24" className="overflow-visible">
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
