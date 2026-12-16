import React from 'react';
import { useKillSwitchManager } from '../../hooks/useKillSwitchManager';

export const EmergencyOverlay = () => {
  const { isBreach } = useKillSwitchManager();

  if (!isBreach) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-center bg-red-950/20">
      <div className="absolute inset-0 animate-pulse bg-red-900/10 pointer-events-none" />
      <div className="bg-red-950/90 border border-red-500 p-8 rounded-xl shadow-2xl shadow-red-900/50 flex flex-col items-center gap-4 animate-bounce">
        <h1 className="text-4xl font-mono font-bold text-red-500 tracking-widest uppercase text-center">Tier 1 Containment Breach</h1>
        <div className="text-red-400 font-mono text-lg animate-pulse tracking-widest text-center">&gt;&gt; KILL-SWITCH ENGAGED &lt;&lt;</div>
        <div className="text-red-300 font-mono text-sm text-center">ELEVATED MODE FORCED ACROSS ALL PANELS</div>
      </div>
    </div>
  );
};
