import React from 'react';
import { StatusBadge } from './StatusBadge';

export const KPICard = ({ label, value, status, suffix = '', isBreach }: any) => {
  const isSysCard = label === 'S_sys' && isBreach;
  const isPulsing = isBreach && (status === 'AMBER' || status === 'CRITICAL' || status === 'RED');
  const breachClass = isSysCard || isPulsing ? 'border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] border-2 animate-pulse ring-2 ring-red-500' : 'border-slate-800';
  return (
    <div className={`bg-slate-900 border p-4 rounded-xl flex flex-col justify-between ${status === 'AMBER' && !isBreach && !isSysCard ? 'glow-cyan' : ''} ${breachClass}`}>
      <div className="text-xs font-mono uppercase tracking-widest text-slate-400">{label}</div>
      <div className="mt-2 flex items-end gap-3"><span className="text-2xl font-mono font-medium text-slate-100">{value}{suffix}</span><StatusBadge status={status} size="sm" /></div>
    </div>
  );
};
