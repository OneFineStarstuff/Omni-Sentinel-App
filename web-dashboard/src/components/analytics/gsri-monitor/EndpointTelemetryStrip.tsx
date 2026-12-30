import React from 'react';
import { Radio, RefreshCw, Server } from 'lucide-react';
import {
  EndpointConnectionMode,
  OMNI_SENTINEL_ENDPOINTS,
} from '../../../services/omniSentinelEndpointClient';
import type { TelemetryConnectionState } from '../../../services/telemetryService';
import { StatusBadge } from '../../ui/StatusBadge';
import { DataSourceBadge, resolveDataSourceKind } from './DataSourceBadge';

interface EndpointTelemetryStripProps {
  endpointMode: EndpointConnectionMode;
  wsState: TelemetryConnectionState;
  wsEnabled: boolean;
  pollIntervalMs: number;
  isPollingEndpoints: boolean;
  lastEndpointSyncUtc: string;
  endpointLatencyMs: number;
  activeTelemetryEndpoint: string;
  activeAttestationEndpoint: string;
  onPollIntervalChange: (ms: number) => void;
  onToggleWs: () => void;
  onPollNow: () => void;
}

export const EndpointTelemetryStrip: React.FC<EndpointTelemetryStripProps> = ({
  endpointMode,
  wsState,
  wsEnabled,
  pollIntervalMs,
  isPollingEndpoints,
  lastEndpointSyncUtc,
  endpointLatencyMs,
  activeTelemetryEndpoint,
  activeAttestationEndpoint,
  onPollIntervalChange,
  onToggleWs,
  onPollNow,
}) => {
  const sourceKind = resolveDataSourceKind(endpointMode, wsState === 'CONNECTED');

  return (
    <div
      data-testid="omni-sentinel-endpoint-architecture"
      className="bg-slate-900 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-3"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Server className="w-4 h-4 text-cyan-400" />
          <span className="font-bold uppercase tracking-wider text-slate-100">
            Omni-Sentinel Endpoint Telemetry &amp; TEE Attestation Pipeline
          </span>
          <DataSourceBadge source={sourceKind} />
          <StatusBadge
            status={
              endpointMode === 'LIVE_API'
                ? 'VERIFIED'
                : endpointMode === 'DAEMON_SNAPSHOT'
                ? 'NOMINAL'
                : 'WARNING'
            }
            text={
              endpointMode === 'LIVE_API'
                ? 'LIVE ENDPOINT STREAM'
                : endpointMode === 'DAEMON_SNAPSHOT'
                ? 'VARDATA DAEMON SNAPSHOT'
                : 'BASELINE FALLBACK (DAEMON STANDBY)'
            }
            size="sm"
          />
          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400">
            WS Stream:{' '}
            <strong className={wsState === 'CONNECTED' ? 'text-emerald-300' : 'text-slate-300'}>
              {wsState}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Endpoint polling cadence"
            data-testid="endpoint-poll-cadence-select"
            value={pollIntervalMs}
            onChange={(e) => onPollIntervalChange(Number(e.target.value))}
            className="bg-slate-950 border border-slate-700 text-slate-200 px-2.5 py-1.5 rounded text-[11px] min-h-[38px]"
          >
            <option value={5000}>Poll: Every 5s</option>
            <option value={15000}>Poll: Every 15s</option>
            <option value={30000}>Poll: Every 30s</option>
            <option value={0}>Poll: Paused</option>
          </select>
          <button
            type="button"
            data-testid="toggle-ws-push-btn"
            onClick={onToggleWs}
            className={`px-2.5 py-1.5 rounded text-[11px] border flex items-center gap-1.5 min-h-[38px] ${
              wsEnabled
                ? 'bg-emerald-950/60 border-emerald-600 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {wsEnabled ? 'WS Push: ON' : 'Connect WS'}
          </button>
          <button
            type="button"
            data-testid="poll-endpoints-now-btn"
            onClick={onPollNow}
            disabled={isPollingEndpoints}
            className="px-3 py-1.5 rounded bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-700 text-cyan-300 font-bold flex items-center gap-1.5 min-h-[38px] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPollingEndpoints ? 'animate-spin' : ''}`} />
            Poll Endpoints Now
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px]">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
          <span className="text-[10px] text-slate-500 uppercase block">Systemic Telemetry Source</span>
          <span className="text-cyan-300 font-semibold truncate block mt-0.5" title={activeTelemetryEndpoint}>
            {activeTelemetryEndpoint}
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
          <span className="text-[10px] text-slate-500 uppercase block">TEE/TPM Quote Source</span>
          <span className="text-emerald-300 font-semibold truncate block mt-0.5" title={activeAttestationEndpoint}>
            {activeAttestationEndpoint}
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
          <span className="text-[10px] text-slate-500 uppercase block">SSE / Push Bus Contract</span>
          <span className="text-indigo-300 font-semibold truncate block mt-0.5">
            {OMNI_SENTINEL_ENDPOINTS.sseStreamUrl}
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
          <span className="text-[10px] text-slate-500 uppercase block">Last Sync &amp; RTT</span>
          <span className="text-slate-200 font-semibold block mt-0.5">
            {lastEndpointSyncUtc.slice(11, 19)} UTC • {endpointLatencyMs} ms
          </span>
        </div>
      </div>
    </div>
  );
};
