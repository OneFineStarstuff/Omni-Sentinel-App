import React from 'react';
import { telemetry } from '../../data/mockData';
export const BottomStatusBar = () => (
  <div className="h-8 bg-slate-950 border-t border-slate-800 flex items-center px-4 text-xs font-mono text-slate-500 shrink-0 overflow-x-auto whitespace-nowrap">
    <div className="flex items-center gap-6">
      <div className="flex items-center gap-2"><span>S_sys:</span><span className="text-amber-400">{telemetry.s_sys.toFixed(3)}</span></div>
      <div className="flex items-center gap-2"><span>p(doom)_kernel [2026–2035]:</span><span className="text-emerald-400">{telemetry.p_doom_2026.toFixed(4)}%</span></div>
      <div className="flex items-center gap-2"><span>Δ_OSCAL:</span><span className="text-emerald-400">{telemetry.delta_oscal > 0 ? '+' : ''}{telemetry.delta_oscal.toFixed(3)}</span></div>
      <div className="h-3 w-px bg-slate-700"></div>
      <div className="flex items-center gap-2"><span>COMPUTE MODE:</span><span className="text-amber-400 bg-amber-900/20 px-1 rounded">ELEVATED (32%)</span></div>
    </div>
    <div className="ml-auto flex items-center gap-2">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
      CONNECTION: WSS // SECURE // PQC-ENCRYPTED
    </div>
  </div>
);
