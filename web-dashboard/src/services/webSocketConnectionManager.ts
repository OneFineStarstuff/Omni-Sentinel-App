import { telemetry as baselineTelemetry } from '../data/mockData';

export type WsManagerStatus =
  | 'IDLE'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'SUB_SECOND_FALLBACK'
  | 'PAUSED';

export type StreamCadenceMs = 250 | 500 | 1000;

export interface SubSecondTelemetryFrame {
  seq: number;
  timestampUtc: string;
  g_sri: number;
  s_sys: number;
  c_sri: number;
  p_doom_2026: number;
  delta_drift: number;
  rttMs: number;
  source: 'WEBSOCKET' | 'CSPRNG_FALLBACK';
  endpoint: string;
}

export interface WsManagerSnapshot {
  status: WsManagerStatus;
  activeEndpoint: string;
  endpoints: string[];
  cadenceMs: StreamCadenceMs;
  latestFrame: SubSecondTelemetryFrame;
  buffer: SubSecondTelemetryFrame[];
  framesReceived: number;
  framesDropped: number;
  messagesPerSec: number;
  reconnectAttempts: number;
  lastError: string | null;
  connectedSinceUtc: string | null;
}

type SnapshotListener = (snapshot: WsManagerSnapshot) => void;

const MAX_BUFFER = 120;

function readDefaultEndpoints(): string[] {
  let envUrl = '';
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    envUrl = env?.VITE_SENTINEL_WS_URL?.trim() || '';
  } catch {
    envUrl = '';
  }
  const list = [
    envUrl,
    'ws://localhost:8787/ws/telemetry',
    'wss://telemetry.omni-sentinel.local/v2.4/stream',
  ].filter(Boolean);
  return Array.from(new Set(list));
}

function cryptoNoise(): number {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return (arr[0] / 0xffffffff) * 2 - 1;
  }
  return Math.random() * 2 - 1;
}

class WebSocketConnectionManager {
  private endpoints: string[] = readDefaultEndpoints();
  private endpointIndex = 0;
  private status: WsManagerStatus = 'IDLE';
  private cadenceMs: StreamCadenceMs = 500;
  private socket: WebSocket | null = null;
  private fallbackTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private seq = 0;
  private framesReceived = 0;
  private framesDropped = 0;
  private reconnectAttempts = 0;
  private lastError: string | null = null;
  private connectedSinceUtc: string | null = null;
  private windowTicks: number[] = [];
  private lastPingSentAt = 0;
  private listeners = new Set<SnapshotListener>();

  private latestFrame: SubSecondTelemetryFrame = {
    seq: 0,
    timestampUtc: new Date().toISOString(),
    g_sri: baselineTelemetry.g_sri,
    s_sys: baselineTelemetry.s_sys,
    c_sri: baselineTelemetry.c_sri,
    p_doom_2026: baselineTelemetry.p_doom_2026,
    delta_drift: baselineTelemetry.delta_drift,
    rttMs: 8,
    source: 'CSPRNG_FALLBACK',
    endpoint: this.endpoints[0] ?? 'local-csprng',
  };

  private buffer: SubSecondTelemetryFrame[] = [];

  constructor() {
    // Seed initial sub-second ring buffer so charts render instantly
    const now = Date.now();
    for (let i = 24; i >= 1; i--) {
      const wave = Math.sin(i * 0.45) * 0.011;
      const frame: SubSecondTelemetryFrame = {
        seq: ++this.seq,
        timestampUtc: new Date(now - i * this.cadenceMs).toISOString(),
        g_sri: Number(Math.max(0.05, Math.min(0.98, baselineTelemetry.g_sri + wave)).toFixed(4)),
        s_sys: Number(Math.max(0.05, Math.min(0.98, baselineTelemetry.s_sys + wave * 0.7)).toFixed(4)),
        c_sri: baselineTelemetry.c_sri,
        p_doom_2026: baselineTelemetry.p_doom_2026,
        delta_drift: baselineTelemetry.delta_drift,
        rttMs: 8 + Math.round(Math.abs(wave) * 300),
        source: 'CSPRNG_FALLBACK',
        endpoint: this.endpoints[0] ?? 'local-csprng',
      };
      this.buffer.push(frame);
      this.latestFrame = frame;
    }
  }

  public getSnapshot(): WsManagerSnapshot {
    const cutoff = Date.now() - 2000;
    this.windowTicks = this.windowTicks.filter((t) => t >= cutoff);
    const messagesPerSec = Number((this.windowTicks.length / 2).toFixed(1));
    return {
      status: this.status,
      activeEndpoint: this.endpoints[this.endpointIndex] ?? 'local-csprng',
      endpoints: [...this.endpoints],
      cadenceMs: this.cadenceMs,
      latestFrame: this.latestFrame,
      buffer: this.buffer,
      framesReceived: this.framesReceived,
      framesDropped: this.framesDropped,
      messagesPerSec,
      reconnectAttempts: this.reconnectAttempts,
      lastError: this.lastError,
      connectedSinceUtc: this.connectedSinceUtc,
    };
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    if (this.status === 'IDLE') {
      this.start();
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private recordFrame(frame: SubSecondTelemetryFrame): void {
    this.latestFrame = frame;
    this.framesReceived += 1;
    this.windowTicks.push(Date.now());
    this.buffer = [...this.buffer.slice(-(MAX_BUFFER - 1)), frame];
    this.emit();
  }

  private clearTimers(): void {
    if (this.fallbackTimer !== null) {
      window.clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private closeSocket(): void {
    if (this.socket) {
      try {
        this.socket.onopen = null;
        this.socket.onmessage = null;
        this.socket.onerror = null;
        this.socket.onclose = null;
        if (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING) {
          this.socket.close();
        }
      } catch {
        // Ignore teardown exceptions
      }
      this.socket = null;
    }
  }

  private startFallbackStream(): void {
    if (this.fallbackTimer !== null || this.status === 'PAUSED') return;
    this.status = 'SUB_SECOND_FALLBACK';
    this.connectedSinceUtc = this.connectedSinceUtc ?? new Date().toISOString();
    this.emit();

    this.fallbackTimer = window.setInterval(() => {
      const prev = this.latestFrame;
      const n = cryptoNoise();
      const gsriNext = prev.g_sri + (baselineTelemetry.g_sri - prev.g_sri) * 0.12 + n * 0.0085;
      const ssysNext = prev.s_sys + (baselineTelemetry.s_sys - prev.s_sys) * 0.15 + n * 0.006;
      const driftNext = prev.delta_drift + (baselineTelemetry.delta_drift - prev.delta_drift) * 0.16 + n * 0.0018;
      this.recordFrame({
        seq: ++this.seq,
        timestampUtc: new Date().toISOString(),
        g_sri: Number(Math.max(0.04, Math.min(0.99, gsriNext)).toFixed(4)),
        s_sys: Number(Math.max(0.04, Math.min(0.99, ssysNext)).toFixed(4)),
        c_sri: Number(Math.max(0.05, Math.min(0.99, prev.c_sri + n * 0.003)).toFixed(4)),
        p_doom_2026: Number(Math.max(0.001, Math.min(10, prev.p_doom_2026 + n * 0.0004)).toFixed(4)),
        delta_drift: Number(Math.max(0.001, Math.min(0.4, driftNext)).toFixed(4)),
        rttMs: Math.max(4, Math.round(7 + Math.abs(n) * 9)),
        source: 'CSPRNG_FALLBACK',
        endpoint: this.endpoints[this.endpointIndex] ?? 'local-csprng',
      });
    }, this.cadenceMs);
  }

  public start(forceUrl?: string): void {
    if (forceUrl && /^wss?:\/\//i.test(forceUrl.trim())) {
      const clean = forceUrl.trim();
      if (!this.endpoints.includes(clean)) {
        this.endpoints = [clean, ...this.endpoints];
      }
      this.endpointIndex = this.endpoints.indexOf(clean);
    }

    this.clearTimers();
    this.closeSocket();

    const target = this.endpoints[this.endpointIndex];
    const hasEnvWs = (() => {
      try {
        const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
        return Boolean(env?.VITE_SENTINEL_WS_URL?.trim());
      } catch {
        return false;
      }
    })();

    // Attempt live WebSocket only when explicitly targeted or configured via env to avoid background console noise
    if (!forceUrl && !hasEnvWs) {
      this.lastError = null;
      this.startFallbackStream();
      return;
    }

    if (!target || typeof window === 'undefined' || !('WebSocket' in window)) {
      this.startFallbackStream();
      return;
    }

    this.status = this.reconnectAttempts > 0 ? 'RECONNECTING' : 'CONNECTING';
    this.emit();

    try {
      const ws = new WebSocket(target);
      this.socket = ws;

      ws.onopen = () => {
        this.clearTimers();
        this.status = 'CONNECTED';
        this.lastError = null;
        this.reconnectAttempts = 0;
        this.connectedSinceUtc = new Date().toISOString();
        this.emit();

        this.heartbeatTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            this.lastPingSentAt = performance.now();
            try {
              ws.send(JSON.stringify({ type: 'PING', ts: Date.now() }));
            } catch {
              this.framesDropped += 1;
            }
          }
        }, 4000);
      };

      ws.onmessage = (evt) => {
        if (typeof evt.data !== 'string') return;
        try {
          const data = JSON.parse(evt.data) as Record<string, unknown>;
          if (data.type === 'PONG') {
            const rtt = Math.max(1, Math.round(performance.now() - this.lastPingSentAt));
            this.latestFrame = { ...this.latestFrame, rttMs: rtt };
            this.emit();
            return;
          }
          const prev = this.latestFrame;
          const num = (k: string, fb: number) =>
            typeof data[k] === 'number' && Number.isFinite(data[k] as number) ? (data[k] as number) : fb;
          this.recordFrame({
            seq: ++this.seq,
            timestampUtc: typeof data.timestampUtc === 'string' ? data.timestampUtc : new Date().toISOString(),
            g_sri: Number(Math.max(0, Math.min(1, num('g_sri', prev.g_sri))).toFixed(4)),
            s_sys: Number(Math.max(0, Math.min(1, num('s_sys', prev.s_sys))).toFixed(4)),
            c_sri: Number(Math.max(0, Math.min(1, num('c_sri', prev.c_sri))).toFixed(4)),
            p_doom_2026: Number(Math.max(0, num('p_doom_2026', prev.p_doom_2026)).toFixed(4)),
            delta_drift: Number(Math.max(0, num('delta_drift', prev.delta_drift)).toFixed(4)),
            rttMs: Math.max(1, Math.round(num('rttMs', prev.rttMs))),
            source: 'WEBSOCKET',
            endpoint: target,
          });
        } catch {
          this.framesDropped += 1;
        }
      };

      ws.onerror = () => {
        this.lastError = `Endpoint unreachable (${target}); sub-second CSPRNG fallback active.`;
        this.startFallbackStream();
      };

      ws.onclose = () => {
        if (this.status === 'PAUSED') return;
        this.socket = null;
        this.startFallbackStream();
        if (this.reconnectAttempts < 4) {
          this.reconnectAttempts += 1;
          const backoff = Math.min(16000, 1000 * Math.pow(2, this.reconnectAttempts));
          this.reconnectTimer = window.setTimeout(() => {
            if (this.status !== 'PAUSED') {
              this.endpointIndex = (this.endpointIndex + 1) % this.endpoints.length;
              this.start(this.endpoints[this.endpointIndex]);
            }
          }, backoff);
        }
      };
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'WebSocket initialization failed.';
      this.startFallbackStream();
    }
  }

  public pause(): void {
    this.clearTimers();
    this.closeSocket();
    this.status = 'PAUSED';
    this.emit();
  }

  public setCadence(cadenceMs: StreamCadenceMs): void {
    this.cadenceMs = cadenceMs;
    if (this.status === 'SUB_SECOND_FALLBACK') {
      this.clearTimers();
      this.startFallbackStream();
    } else {
      this.emit();
    }
  }

  public reconnect(customUrl?: string): void {
    this.reconnectAttempts = 0;
    this.lastError = null;
    this.start(customUrl);
  }
}

export const wsConnectionManager = new WebSocketConnectionManager();
