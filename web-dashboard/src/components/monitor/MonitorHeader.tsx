import React from 'react';
import { Activity, ShieldCheck, Volume2 } from 'lucide-react';
import type { TelemetryConnectionState } from '../../services/telemetryService';
import { DataSourceBadge, type DataSourceKind } from '../analytics/gsri-monitor/DataSourceBadge';

export interface MonitorHeaderProps {
  dataSourceKind: DataSourceKind;
  wsState: TelemetryConnectionState;
  audibleEnabled: boolean;
  onToggleWs: () => void;
  onVerifyWormTee: () => void;
  onToggleAudible: () => void;
  onRestoreNominal: () => void;
}

export const MonitorHeader: React.FC<MonitorHeaderProps> = React.memo(
  ({
    dataSourceKind,
    wsState,
    audibleEnabled,
    onToggleWs,
    onVerifyWormTee,
    onToggleAudible,
    onRestoreNominal,
  }) => {
    return (
      <header
        data-testid="monitor-header"
        className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
      >
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
              <Activity className="text-cyan-400 shrink-0" />
              OMNI-SENTINEL G-SRI, TEE/TPM &amp; PQC WORM MONITOR
            </h1>
            <DataSourceBadge source={dataSourceKind} />
            <button
              type="button"
              data-testid="header-ws-live-indicator"
              onClick={onToggleWs}
              title="Toggle live WebSocket cluster telemetry feed"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[10px] font-mono font-bold uppercase tracking-wider transition-colors min-h-[36px] ${
                wsState === 'CONNECTED'
                  ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-300 animate-neon-pulse-emerald'
                  : wsState === 'CONNECTING'
                  ? 'border-amber-500/60 bg-amber-950/50 text-amber-300'
                  : wsState === 'UNAVAILABLE'
                  ? 'border-rose-500/60 bg-rose-950/50 text-rose-300'
                  : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:border-cyan-600/60 hover:text-cyan-300'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  wsState === 'CONNECTED'
                    ? 'bg-emerald-400 animate-pulse'
                    : wsState === 'CONNECTING'
                    ? 'bg-amber-400 animate-ping'
                    : wsState === 'UNAVAILABLE'
                    ? 'bg-rose-400'
                    : 'bg-slate-500'
                }`}
              />
              {wsState === 'CONNECTED'
                ? 'WS LIVE'
                : wsState === 'CONNECTING'
                ? 'WS CONNECTING'
                : wsState === 'UNAVAILABLE'
                ? 'WS UNAVAILABLE'
                : 'WS STANDBY'}
            </button>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Automated surveillance for G-SRI thresholds, 7-node TEE/TPM PCR_MATCH verification, ZKP compliance proofs, and AWS S3 Object Lock WORM storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="verify-worm-tee-btn"
            onClick={onVerifyWormTee}
            className="bg-cyan-950/60 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 px-3 py-1.5 rounded text-xs font-mono transition-colors min-h-[42px] flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> VERIFY WORM &amp; TEE
          </button>
          <button
            type="button"
            data-testid="toggle-audible-alerts-btn"
            onClick={onToggleAudible}
            className={`px-3 py-1.5 rounded text-xs font-mono border transition-colors flex items-center gap-1.5 min-h-[42px] ${
              audibleEnabled
                ? 'border-cyan-500 bg-cyan-950/40 text-cyan-400'
                : 'border-slate-700 bg-slate-800 text-slate-400'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" /> {audibleEnabled ? 'AUDIBLE: ON' : 'AUDIBLE: OFF'}
          </button>
          <button
            type="button"
            data-testid="restore-nominal-btn"
            onClick={onRestoreNominal}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono transition-colors min-h-[42px]"
          >
            RESTORE NOMINAL
          </button>
        </div>
      </header>
    );
  }
);

MonitorHeader.displayName = 'MonitorHeader';
