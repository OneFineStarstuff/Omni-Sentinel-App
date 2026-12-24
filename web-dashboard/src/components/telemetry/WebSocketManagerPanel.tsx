import React, { useEffect, useState } from 'react';
import {
  Activity,
  Gauge,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  StreamCadenceMs,
  wsConnectionManager,
  WsManagerSnapshot,
} from '../../services/webSocketConnectionManager';
import { StatusBadge } from '../ui/StatusBadge';

export const WebSocketManagerPanel: React.FC = () => {
  const [snap, setSnap] = useState<WsManagerSnapshot>(() => wsConnectionManager.getSnapshot());
  const [urlInput, setUrlInput] = useState<string>(snap.activeEndpoint);

  useEffect(() => {
    const unsub = wsConnectionManager.subscribe(setSnap);
    return unsub;
  }, []);

  const isLive = snap.status === 'CONNECTED' || snap.status === 'SUB_SECOND_FALLBACK';
  const latestGsri = snap.latestFrame.g_sri;
  const recent = snap.buffer.slice(-36);
  const minVal = Math.min(...recent.map((f) => f.g_sri), 0.15);
  const maxVal = Math.max(...recent.map((f) => f.g_sri), minVal + 0.05);

  return (
    <section
      data-testid="websocket-connection-manager-panel"
      className="cockpit-hud-card neon-glow-cyan bg-slate-900 border border-cyan-800/60 rounded-xl p-4 font-mono text-xs space-y-3"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {snap.status === 'PAUSED' ? (
            <WifiOff className="w-4 h-4 text-slate-400" />
          ) : snap.status === 'CONNECTED' ? (
            <Wifi className="w-4 h-4 text-emerald-400 animate-pulse" />
          ) : (
            <Radio className="w-4 h-4 text-cyan-400 animate-pulse" />
          )}
          <span className="font-bold uppercase tracking-wider text-slate-100 terminal-accent-text">
            WebSocket Connection Manager
          </span>
          <StatusBadge
            status={
              snap.status === 'CONNECTED'
                ? 'VERIFIED'
                : snap.status === 'SUB_SECOND_FALLBACK'
                ? 'NOMINAL'
                : snap.status === 'PAUSED'
                ? 'WARNING'
                : 'INFO'
            }
            text={
              snap.status === 'SUB_SECOND_FALLBACK'
                ? `SUB-SEC FALLBACK (${snap.cadenceMs}ms)`
                : snap.status
            }
            size="sm"
            live={isLive}
          />
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-cyan-400" />
            RTT: <strong className="text-cyan-200">{snap.latestFrame.rttMs}ms</strong>
          </span>
          <span className="text-[11px] text-slate-400">
            Rate: <strong className="text-emerald-300">{snap.messagesPerSec.toFixed(1)} msg/s</strong>
          </span>
          <span className="text-[11px] text-slate-500">
            Frames: {snap.framesReceived.toLocaleString()} (drop: {snap.framesDropped})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800" role="group" aria-label="Streaming cadence">
            {([250, 500, 1000] as StreamCadenceMs[]).map((ms) => (
              <button
                key={ms}
                type="button"
                data-testid={`ws-cadence-${ms}ms`}
                onClick={() => wsConnectionManager.setCadence(ms)}
                className={`px-2 py-1 rounded text-[10px] font-bold transition-all ${
                  snap.cadenceMs === ms
                    ? 'bg-cyan-900/70 text-cyan-200 border border-cyan-500/80 shadow-[0_0_10px_rgba(34,211,238,0.28)]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ms === 1000 ? '1.0s' : `${ms}ms`}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="ws-manager-toggle-btn"
            onClick={() => (isLive ? wsConnectionManager.pause() : wsConnectionManager.reconnect())}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5"
          >
            {isLive ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3 text-emerald-400" />}
            {isLive ? 'Pause' : 'Start'}
          </button>
        </div>
      </div>

      {/* Endpoint bar + live sub-second G-SRI sparkbars */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <input
            type="text"
            aria-label="WebSocket endpoint URL"
            data-testid="ws-manager-endpoint-input"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="ws://localhost:8787/ws/telemetry"
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-[11px] text-cyan-200 flex-1 min-w-0"
          />
          <button
            type="button"
            data-testid="ws-manager-connect-btn"
            onClick={() => wsConnectionManager.reconnect(urlInput)}
            className="px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white font-bold flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3 h-3" /> Connect
          </button>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="bg-slate-950 border border-cyan-900/70 rounded-lg px-3 py-1.5 flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-[10px] text-slate-400">G-SRI</span>
            <span
              data-testid="ws-manager-live-gsri"
              className={`text-sm font-bold terminal-telemetry-readout ${
                latestGsri >= 0.6
                  ? 'text-rose-400'
                  : latestGsri >= 0.45
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              }`}
            >
              {latestGsri.toFixed(4)}
            </span>
          </div>

          <div
            aria-label="Sub-second G-SRI waveform bars"
            className="hidden sm:flex items-end gap-[2px] h-8 px-2 py-1 bg-slate-950 border border-slate-800 rounded-lg"
          >
            {recent.map((frame) => {
              const norm = (frame.g_sri - minVal) / (maxVal - minVal);
              const pct = Math.max(16, Math.min(100, Math.round(norm * 100)));
              const tone =
                frame.g_sri >= 0.6
                  ? 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.6)]'
                  : frame.g_sri >= 0.45
                  ? 'bg-amber-400'
                  : 'bg-cyan-400 shadow-[0_0_4px_rgba(34,211,238,0.45)]';
              return (
                <span
                  key={frame.seq}
                  className={`w-1 rounded-t-sm transition-all duration-150 ${tone}`}
                  style={{ height: `${pct}%` }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {snap.lastError && (
        <div className="text-[10px] text-amber-300/90 bg-amber-950/30 border border-amber-800/60 rounded-lg px-3 py-1.5">
          {snap.lastError}
        </div>
      )}
    </section>
  );
};

export default WebSocketManagerPanel;
