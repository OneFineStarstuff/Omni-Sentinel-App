export type TelemetryData = {
  s_sys: number;
  g_sri?: number;
  c_sri?: number;
  cgr_i?: number;
  ccr_i?: number;
  a_sri?: number;
  p_sri?: number;
  p_doom: number;
  p_doom_2026?: number;
  delta_drift: number;
  delta_prop?: number;
  delta_oscal?: number;
  tee_pcr_match?: 'TRUE' | 'FALSE';
  timestamp: string;
};

export type TelemetryConnectionState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'UNAVAILABLE';

type TelemetryCallback = (data: TelemetryData) => void;
type StatusCallback = (state: TelemetryConnectionState) => void;

class TelemetryService {
  private ws: WebSocket | null = null;
  private listeners: Set<TelemetryCallback> = new Set();
  private statusListeners: Set<StatusCallback> = new Set();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private isConnecting = false;
  private connectionState: TelemetryConnectionState = 'DISCONNECTED';
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private lastNotifyMs = 0;
  private readonly minNotifyIntervalMs = 250;
  private endpointUrl = 'ws://localhost:8080/telemetry';
  private framesReceived = 0;

  private setConnectionState(state: TelemetryConnectionState) {
    this.connectionState = state;
    this.statusListeners.forEach((cb) => cb(state));
  }

  public getConnectionState(): TelemetryConnectionState {
    return this.connectionState;
  }

  public getEndpointUrl(): string {
    return this.endpointUrl;
  }

  public getFramesReceived(): number {
    return this.framesReceived;
  }

  public subscribeStatus(callback: StatusCallback) {
    this.statusListeners.add(callback);
    callback(this.connectionState);
    return () => {
      this.statusListeners.delete(callback);
    };
  }

  public connect(url: string = this.endpointUrl) {
    this.endpointUrl = url;
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) return;

    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.isConnecting = true;
    this.setConnectionState('CONNECTING');
    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.isConnecting = false;
        this.setConnectionState('CONNECTED');
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as TelemetryData;
          this.framesReceived += 1;
          this.notifyListeners(data);
        } catch {
          // Ignore malformed frame safely
        }
      };

      this.ws.onclose = () => {
        this.ws = null;
        this.isConnecting = false;
        this.attemptReconnect(url);
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch {
      this.isConnecting = false;
      this.attemptReconnect(url);
    }
  }

  private attemptReconnect(url: string) {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      this.setConnectionState('CONNECTING');
      const timeout = Math.min(1000 * 2 ** this.reconnectAttempts, 8000);
      if (this.reconnectTimer !== null) {
        clearTimeout(this.reconnectTimer);
      }
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        this.connect(url);
      }, timeout);
    } else {
      this.setConnectionState('UNAVAILABLE');
    }
  }

  public subscribe(callback: TelemetryCallback) {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  /** Allows deterministic WebSocket frame injection for QA & offline failover drills. */
  public pushSyntheticFrame(frame: Partial<TelemetryData>) {
    this.framesReceived += 1;
    const normalized: TelemetryData = {
      s_sys: frame.s_sys ?? 0.284,
      g_sri: frame.g_sri ?? 0.34,
      c_sri: frame.c_sri ?? 0.92,
      cgr_i: frame.cgr_i ?? 0.142,
      ccr_i: frame.ccr_i ?? 0.14,
      a_sri: frame.a_sri ?? 0.08,
      p_sri: frame.p_sri ?? 0.025,
      p_doom: frame.p_doom ?? 0.082,
      p_doom_2026: frame.p_doom_2026 ?? frame.p_doom ?? 0.082,
      delta_drift: frame.delta_drift ?? 0.012,
      delta_prop: frame.delta_prop ?? 0.004,
      delta_oscal: frame.delta_oscal ?? 0.007,
      tee_pcr_match: frame.tee_pcr_match ?? 'TRUE',
      timestamp: frame.timestamp ?? new Date().toISOString(),
    };
    this.lastNotifyMs = 0;
    this.notifyListeners(normalized);
  }

  private notifyListeners(data: TelemetryData) {
    const now = Date.now();
    if (now - this.lastNotifyMs < this.minNotifyIntervalMs) {
      return;
    }
    this.lastNotifyMs = now;
    this.listeners.forEach((listener) => listener(data));
  }

  public disconnect() {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = 0;
    this.listeners.clear();
    this.isConnecting = false;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.setConnectionState('DISCONNECTED');
  }
}

export const telemetryService = new TelemetryService();
