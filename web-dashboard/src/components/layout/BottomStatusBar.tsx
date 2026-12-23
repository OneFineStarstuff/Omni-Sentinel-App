import React, { useEffect, useState } from 'react';
import { telemetry } from '../../data/mockData';
import { wsConnectionManager, WsManagerSnapshot } from '../../services/webSocketConnectionManager';

export const BottomStatusBar: React.FC = () => {
  const [snap, setSnap] = useState<WsManagerSnapshot>(() => wsConnectionManager.getSnapshot());

  useEffect(() => {
    const unsub = wsConnectionManager.subscribe(setSnap);
    return unsub;
  }, []);

  const isLive = snap.status === 'CONNECTED' || snap.status === 'SUB_SECOND_FALLBACK';
  const gsri = snap.latestFrame.g_sri;
  const ssys = snap.latestFrame.s_sys;

  return (
    <div
      data-testid="bottom-status-bar"
      className="h-8 bg-slate-950 border-t border-cyan-900/50 flex items-center px-4 text-xs font-mono text-slate-400 shrink-0 overflow-x-auto whitespace-nowrap shadow-[0_-4px_16px_rgba(6,182,212,0.08)]"
    >
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-1.5">
          <span>S_sys:</span>
          <span className="text-amber-300 font-bold terminal-telemetry-readout">{ssys.toFixed(3)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span>G-SRI:</span>
          <span
            className={`font-bold terminal-telemetry-readout ${
              gsri >= 0.6 ? 'text-rose-400' : gsri >= 0.45 ? 'text-amber-300' : 'text-cyan-300'
            }`}
          >
            {gsri.toFixed(4)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span>p(doom)_kernel:</span>
          <span className="text-emerald-400 font-bold">{snap.latestFrame.p_doom_2026.toFixed(4)}%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span>Δ_OSCAL:</span>
          <span className="text-emerald-400">
            {telemetry.delta_oscal > 0 ? '+' : ''}
            {telemetry.delta_oscal.toFixed(3)}
          </span>
        </div>
        <div className="h-3 w-px bg-slate-700" />
        <div className="flex items-center gap-1.5">
          <span>CADENCE:</span>
          <span className="text-cyan-300 bg-cyan-950/60 border border-cyan-800/70 px-1.5 rounded text-[10px] font-bold">
            {snap.cadenceMs}ms • {snap.latestFrame.rttMs}ms RTT
          </span>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2 text-[11px]">
        <span
          className={`h-2 w-2 rounded-full ${
            snap.status === 'CONNECTED'
              ? 'bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse'
              : isLive
              ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse'
              : 'bg-amber-400'
          }`}
        />
        <span className="terminal-accent-text text-cyan-200 font-semibold">
          {snap.status === 'CONNECTED'
            ? 'WSS // LIVE // PQC-ENCRYPTED'
            : snap.status === 'SUB_SECOND_FALLBACK'
            ? `SUB-SEC TELEMETRY (${snap.messagesPerSec.toFixed(1)} msg/s)`
            : `WS: ${snap.status}`}
        </span>
      </div>
    </div>
  );
};
