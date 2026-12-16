import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Cpu,
  HardDrive,
  Radio,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useGovernance } from '../../context/GovernanceContext';
import { telemetryService, TelemetryConnectionState } from '../../services/telemetryService';
import {
  loadLastWormTeeVerification,
  runWormTeeVerificationSweep,
  WORM_TEE_VERIFICATION_EVENT,
  WormTeeVerificationResult,
} from '../../services/wormTeeVerificationWatcher';

export interface SystemicEventLogEntry {
  id: string;
  timestampUtc: string;
  severity: 'CRITICAL' | 'ELEVATED' | 'NOMINAL';
  category: 'GIEN_ALERT' | 'PQC_WORM' | 'TEE_HEARTBEAT';
  source: string;
  title: string;
  detail: string;
}

const CANONICAL_GIEN_EVENTS: SystemicEventLogEntry[] = [
  {
    id: 'EVT-GIEN-01',
    timestampUtc: '2026-12-05T08:59:58Z',
    severity: 'NOMINAL',
    category: 'TEE_HEARTBEAT',
    source: 'TEE-AMD-01 / SEV-SNP',
    title: 'TEE Heartbeat Coherence Verified (PCR_MATCH=TRUE)',
    detail: 'Primary Sovereign Reasoning Node PCR[10]/VMSA quote verified in 1.18 ms; 7/7 hardware nodes nominal.',
  },
  {
    id: 'EVT-GIEN-02',
    timestampUtc: '2026-12-05T08:58:12Z',
    severity: 'CRITICAL',
    category: 'GIEN_ALERT',
    source: 'CD-06 / S_sys Gate',
    title: 'GIEN S_sys Coupling Ceiling Exceeded (0.925 >= 0.850) [SIMULATED]',
    detail: 'PB-01 Tier-1 SCRAM hysteresis armed; cross-institution EAIP RPC bridges partitioned.',
  },
  {
    id: 'EVT-GIEN-03',
    timestampUtc: '2026-12-05T08:54:40Z',
    severity: 'ELEVATED',
    category: 'PQC_WORM',
    source: 's3://omni-sentinel-pqc-worm-audit',
    title: 'AWS S3 Object Lock WORM SLA Watch (COMPLIANCE 10Y)',
    detail: 'Latest sealed batch BATCH-PQC-20261202115520-0012 (ML-DSA-87 FIPS 204); Legal Hold ON; 30m cadence alert active.',
  },
  {
    id: 'EVT-GIEN-04',
    timestampUtc: '2026-12-05T08:47:19Z',
    severity: 'CRITICAL',
    category: 'GIEN_ALERT',
    source: 'CD-02 / GIEN-ZTAI-02',
    title: 'GIEN-ZTAI-02 Sub-Agent Nonce Replay Mitigation at 87% [FICTIONAL]',
    detail: 'Constant-time liboqs-gien v3.1.2-ct rolled out to 12,956 / 14,892 synthetic RTEE nodes; Region-4 density 98.71%.',
  },
  {
    id: 'EVT-GIEN-05',
    timestampUtc: '2026-12-05T08:35:04Z',
    severity: 'NOMINAL',
    category: 'TEE_HEARTBEAT',
    source: 'RTEE-GPU-06 / H100 CC',
    title: 'NVIDIA H100 CC SPDM 1.2 Heartbeat & VRAM Quote Verified',
    detail: 'SPDM RIM digest parity confirmed in 1.42 ms; zero unauthorized enclave memory mappings.',
  },
  {
    id: 'EVT-GIEN-06',
    timestampUtc: '2026-12-05T08:21:30Z',
    severity: 'ELEVATED',
    category: 'GIEN_ALERT',
    source: 'CD-06 / Delta_drift',
    title: 'Cognitive Representation Drift Warning (+0.078 vs 0.050 SLA) [SIMULATED]',
    detail: 'StaR-MoE entropy healthy (H=6.91 bits); CognitiveDriftDetector canary sweep scheduled.',
  },
  {
    id: 'EVT-GIEN-07',
    timestampUtc: '2026-12-05T08:12:00Z',
    severity: 'NOMINAL',
    category: 'PQC_WORM',
    source: 'Merkle-DAG Block #18,492,045',
    title: 'NIST FIPS 204/205 Dual-Signature Merkle Anchor Verified',
    detail: 'ML-DSA-87 + SLH-DSA root digest verified cleanly across 10/12 committed S3 Object Lock batches.',
  },
  {
    id: 'EVT-GIEN-08',
    timestampUtc: '2026-12-05T07:55:11Z',
    severity: 'CRITICAL',
    category: 'GIEN_ALERT',
    source: 'CD-08 / C-SRI',
    title: 'Cross-Institution C-SRI Coupling Alert (0.880 >= 0.800) [SIMULATED]',
    detail: 'Automated liquidity & inference circuit breaker readiness verified against Panel 13 DRILL-047.',
  },
  {
    id: 'EVT-GIEN-09',
    timestampUtc: '2026-12-05T07:38:45Z',
    severity: 'NOMINAL',
    category: 'TEE_HEARTBEAT',
    source: 'VTPM-K8S-07 /swtpm 0.9',
    title: 'Kubernetes Control-Plane vTPM 2.0 Measured Boot Heartbeat',
    detail: 'PCR[0,2,7,11] + OPA Gatekeeper admission digest parity confirmed in 0.58 ms.',
  },
  {
    id: 'EVT-GIEN-10',
    timestampUtc: '2026-12-05T07:18:19Z',
    severity: 'CRITICAL',
    category: 'GIEN_ALERT',
    source: 'omni_sentinel_telemetry_log_auditor',
    title: 'G-SRI Spike Drill Audited (RV-COGNITIVE-DRIFT Score 1.00) [SIMULATED]',
    detail: 'Automated log auditor traced simulated 0.720 G-SRI drill to logit variance and dispatched PQC-signed alert.',
  },
];

export const SystemicEventLog: React.FC = () => {
  const { globalAlerts } = useGovernance();
  const [liveEvents, setLiveEvents] = useState<SystemicEventLogEntry[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<
    'ALL' | 'GIEN_ALERT' | 'PQC_WORM' | 'TEE_HEARTBEAT'
  >('ALL');
  const [wsState, setWsState] = useState<TelemetryConnectionState>(() =>
    telemetryService.getConnectionState()
  );
  const [wormTee, setWormTee] = useState<WormTeeVerificationResult>(() =>
    loadLastWormTeeVerification()
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadLocalAlerts = async () => {
    try {
      const res = await fetch('/vardata/alerts.json', { cache: 'no-store' });
      if (res.ok) {
        const parsed = await res.json();
        if (Array.isArray(parsed) && parsed.length > 0) {
          const mapped: SystemicEventLogEntry[] = parsed.slice(0, 5).map((item: any, idx: number) => ({
            id: String(item.alert_id || `ALERT-LIVE-${idx}`),
            timestampUtc: String(item.timestamp || new Date().toISOString()),
            severity:
              String(item.severity).toUpperCase() === 'CRITICAL' ? 'CRITICAL' : 'ELEVATED',
            category: String(item.alert_type || '').includes('TEE')
              ? 'TEE_HEARTBEAT'
              : String(item.alert_type || '').includes('WORM')
              ? 'PQC_WORM'
              : 'GIEN_ALERT',
            source: String(item.alert_type || 'omni_sentinel_monitor'),
            title: String(item.title || 'Critical Systemic Risk Alert'),
            detail: String(
              item.recommended_action ||
                item.details?.identified_risk_vector?.recommended_remediation ||
                'Automated supervisory escalation logged.'
            ),
          }));
          setLiveEvents(mapped);
        }
      }
    } catch {
      // Static canonical stream stays active
    }
  };

  useEffect(() => {
    loadLocalAlerts();
    const unsubStatus = telemetryService.subscribeStatus((state) => setWsState(state));
    const unsubTelemetry = telemetryService.subscribe((data) => {
      const ts = data.timestamp || new Date().toISOString();
      if (data.s_sys >= 0.85 || (data.g_sri ?? 0) >= 0.65) {
        const evt: SystemicEventLogEntry = {
          id: `WS-EVT-${Date.now()}`,
          timestampUtc: ts,
          severity: 'CRITICAL',
          category: 'GIEN_ALERT',
          source: 'ws://telemetry-stream',
          title: `Live Threshold Breach (S_sys=${data.s_sys.toFixed(3)}, G-SRI=${(
            data.g_sri ?? 0
          ).toFixed(3)})`,
          detail: 'Immediate PB-01 containment interlock check triggered from live stream.',
        };
        setLiveEvents((prev) => [evt, ...prev].slice(0, 10));
      }
    });

    const onWormTeeEvent = (evt: Event) => {
      const custom = evt as CustomEvent<WormTeeVerificationResult>;
      if (custom.detail) {
        setWormTee(custom.detail);
      }
    };
    window.addEventListener(WORM_TEE_VERIFICATION_EVENT, onWormTeeEvent);

    return () => {
      unsubStatus();
      unsubTelemetry();
      window.removeEventListener(WORM_TEE_VERIFICATION_EVENT, onWormTeeEvent);
    };
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadLocalAlerts();
      const updated = await runWormTeeVerificationSweep();
      setWormTee(updated);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Merge context alerts + live fetched alerts + canonical events, always capped to last 10 events
  const mergedEvents = useMemo(() => {
    const ctxEvents: SystemicEventLogEntry[] = globalAlerts.map((a) => ({
      id: a.id,
      timestampUtc: a.timestamp,
      severity: a.severity === 'CRITICAL' ? 'CRITICAL' : 'ELEVATED',
      category: a.domain.includes('04') ? 'TEE_HEARTBEAT' : 'GIEN_ALERT',
      source: a.domain,
      title: `${a.title} [FICTIONAL]`,
      detail: a.detail,
    }));

    const combined = [...liveEvents, ...ctxEvents, ...CANONICAL_GIEN_EVENTS];
    const deduped: SystemicEventLogEntry[] = [];
    const seen = new Set<string>();
    for (const item of combined) {
      const key = `${item.id}-${item.title}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    }

    const filtered =
      categoryFilter === 'ALL'
        ? deduped
        : deduped.filter((item) => item.category === categoryFilter);

    return filtered.slice(0, 10);
  }, [liveEvents, globalAlerts, categoryFilter]);

  return (
    <section
      data-testid="systemic-event-log"
      className="bg-slate-900 border border-cyan-900/60 rounded-xl p-6 space-y-4 shadow-xl animate-stream-glow"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Radio className="w-5 h-5 text-cyan-400 animate-pulse-smooth" />
            <h2 className="text-base font-bold text-slate-100 tracking-wide">
              Real-Time Systemic Event Log (Last 10 Critical GIEN, WORM &amp; TEE Events)
            </h2>
            <StatusBadge
              status={wsState === 'CONNECTED' ? 'LIVE' : 'STREAMING'}
              text={wsState === 'CONNECTED' ? 'WS LIVE FEED' : 'ACTIVE POLLING'}
              size="sm"
              live={true}
              testId="event-log-live-badge"
            />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-700/60">
              [FICTIONAL GIEN / SIMULATED STREAM]
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Rolling 10-event telemetry feed unifying critical GIEN alerts, PQC WORM S3 Object Lock status, and hardware TEE heartbeat measurements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          {/* PQC WORM Status Pill */}
          <div
            data-testid="event-log-worm-status"
            className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 text-[11px] font-bold ${
              wormTee.worm.wormCompliant
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-amber-950/60 border-amber-700 text-amber-300'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            WORM: {wormTee.worm.latestBatchStatus}
          </div>

          {/* TEE Heartbeat Status Pill */}
          <div
            data-testid="event-log-tee-status"
            className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 text-[11px] font-bold ${
              wormTee.tee.allPcrMatchTrue
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : 'bg-rose-950/70 border-rose-600 text-rose-300'
            }`}
          >
            {wormTee.tee.allPcrMatchTrue ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5" />
            )}
            TEE Heartbeat: {wormTee.tee.verifiedCount}/{wormTee.tee.totalNodes} PCR=TRUE
          </div>

          <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-400">
            Stream: {wsState}
          </span>

          <button
            type="button"
            data-testid="refresh-systemic-event-log-btn"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            SYNC
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: 'All Events (10)' },
              { id: 'GIEN_ALERT', label: 'Critical GIEN Alerts' },
              { id: 'PQC_WORM', label: 'PQC WORM Ledger' },
              { id: 'TEE_HEARTBEAT', label: 'TEE Heartbeats' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                categoryFilter === tab.id
                  ? 'bg-cyan-950 border-cyan-500 text-cyan-300 font-bold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-slate-500">Showing {mergedEvents.length} most recent entries</span>
      </div>

      {/* Event List (Max 10) */}
      <div className="space-y-2.5 font-mono text-xs">
        {mergedEvents.map((evt) => {
          const isCrit = evt.severity === 'CRITICAL';
          const isElev = evt.severity === 'ELEVATED';
          return (
            <div
              key={`${evt.id}-${evt.timestampUtc}`}
              className={`rounded-lg p-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isCrit
                  ? 'bg-rose-950/20 border-rose-800/70'
                  : isElev
                  ? 'bg-amber-950/20 border-amber-800/60'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 shrink-0">
                  {evt.category === 'PQC_WORM' ? (
                    <HardDrive className="w-4 h-4 text-cyan-400" />
                  ) : evt.category === 'TEE_HEARTBEAT' ? (
                    <Cpu className="w-4 h-4 text-emerald-400" />
                  ) : isCrit ? (
                    <AlertOctagon className="w-4 h-4 text-rose-400" />
                  ) : isElev ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Activity className="w-4 h-4 text-cyan-400" />
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300 border border-slate-700">
                      {evt.category}
                    </span>
                    <span className="font-bold text-slate-100">{evt.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{evt.detail}</p>
                </div>
              </div>

              <div className="flex sm:flex-col items-end justify-between shrink-0 gap-1">
                <StatusBadge status={evt.severity} size="sm" />
                <span className="text-[10px] text-slate-500">
                  {evt.source} • {evt.timestampUtc.slice(0, 19).replace('T', ' ')}Z
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
