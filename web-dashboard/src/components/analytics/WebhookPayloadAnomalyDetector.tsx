import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Radar, ShieldCheck, Zap } from 'lucide-react';
import {
  loadLocalWebhookAuditLogs,
  persistWebhookAuditLog,
  toInspectableDeliveryRecord,
  WEBHOOK_AUDIT_UPDATED_EVENT,
  type WebhookAuditLogEntry,
} from '../../services/firestoreWebhookAuditService';
import type { WebhookTestDeliveryResponse } from '../../services/vardataApiService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface WebhookPayloadAnomalyDetectorProps {
  onInspectRecord: (record: WebhookTestDeliveryResponse) => void;
}

interface DetectedAnomaly {
  id: string;
  entry: WebhookAuditLogEntry;
  metric: 'PAYLOAD_SIZE' | 'LATENCY' | 'BURST_RATE' | 'HTTP_ERROR';
  severity: 'CRITICAL' | 'WARNING';
  zScore: number;
  observedLabel: string;
  baselineLabel: string;
  detail: string;
}

interface ChartBarDatum {
  id: string;
  label: string;
  maxZ: number;
  payloadZ: number;
  latencyZ: number;
  isAnomaly: boolean;
}

const UTF8_ENCODER = new TextEncoder();

function meanAndStd(values: number[]): { mean: number; std: number } {
  if (values.length === 0) return { mean: 0, std: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / Math.max(1, values.length);
  return { mean, std: Math.sqrt(variance) };
}

function calcZ(value: number, mean: number, std: number): number {
  if (std <= 0.0001) return Math.abs(value - mean) > 0 ? 0 : 0;
  return Math.abs(value - mean) / std;
}

export const WebhookPayloadAnomalyDetector: React.FC<WebhookPayloadAnomalyDetectorProps> = ({
  onInspectRecord,
}) => {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<WebhookAuditLogEntry[]>(() => loadLocalWebhookAuditLogs());
  const [zThreshold, setZThreshold] = useState<number>(2.5);
  const [errorRateGate, setErrorRateGate] = useState<number>(15);

  useEffect(() => {
    const sync = () => setLogs(loadLocalWebhookAuditLogs());
    window.addEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
    const id = window.setInterval(sync, 2500);
    return () => {
      window.removeEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, sync);
      window.clearInterval(id);
    };
  }, []);

  const analysis = useMemo(() => {
    const recent = logs.slice(0, 60);
    const sizes = recent.map((e) => UTF8_ENCODER.encode(e.requestPayloadJson || '').length);
    const latencies = recent.map((e) => Math.max(0, Number(e.latencyMs) || 0));

    const sizeStats = meanAndStd(sizes);
    const latencyStats = meanAndStd(latencies);

    const errorCount = recent.filter((e) => {
      const s = e.deliveryStatus.toUpperCase();
      return s.startsWith('FAILED') || s.startsWith('BLOCKED') || s === 'INVALID' || e.httpStatus >= 400;
    }).length;
    const errorRatePct = recent.length > 0 ? (errorCount / recent.length) * 100 : 0;

    // Minute-bucket burst check
    const buckets = new Map<number, number>();
    for (const entry of recent) {
      const ms = Date.parse(entry.timestampUtc);
      if (Number.isNaN(ms)) continue;
      const b = Math.floor(ms / 60000);
      buckets.set(b, (buckets.get(b) ?? 0) + 1);
    }
    const bucketCounts = Array.from(buckets.values());
    const burstStats = meanAndStd(bucketCounts);

    const anomalies: DetectedAnomaly[] = [];
    const bars: ChartBarDatum[] = [];

    if (recent.length >= 3) {
      for (let i = 0; i < recent.length; i += 1) {
        const entry = recent[i];
        const sizeVal = sizes[i];
        const latVal = latencies[i];
        const sizeZ = calcZ(sizeVal, sizeStats.mean, sizeStats.std);
        const latZ = calcZ(latVal, latencyStats.mean, latencyStats.std);
        const maxZ = Math.max(sizeZ, latZ);

        bars.push({
          id: entry.id,
          label: entry.deliveryId.slice(-6),
          maxZ: Number(maxZ.toFixed(2)),
          payloadZ: Number(sizeZ.toFixed(2)),
          latencyZ: Number(latZ.toFixed(2)),
          isAnomaly: maxZ >= zThreshold,
        });

        if (sizeZ >= zThreshold) {
          anomalies.push({
            id: `${entry.id}-size`,
            entry,
            metric: 'PAYLOAD_SIZE',
            severity: sizeZ >= zThreshold + 1 ? 'CRITICAL' : 'WARNING',
            zScore: sizeZ,
            observedLabel: `${sizeVal} B`,
            baselineLabel: `μ=${Math.round(sizeStats.mean)} B (σ=${Math.round(sizeStats.std)})`,
            detail: `Incoming payload byte size deviated ${sizeZ.toFixed(2)}σ from rolling baseline.`,
          });
        }
        if (latZ >= zThreshold) {
          anomalies.push({
            id: `${entry.id}-lat`,
            entry,
            metric: 'LATENCY',
            severity: latZ >= zThreshold + 1 ? 'CRITICAL' : 'WARNING',
            zScore: latZ,
            observedLabel: `${latVal} ms`,
            baselineLabel: `μ=${Math.round(latencyStats.mean)} ms (σ=${Math.round(latencyStats.std)})`,
            detail: `Delivery latency spiked ${latZ.toFixed(2)}σ beyond rolling baseline.`,
          });
        }
      }
    }

    const burstHigh =
      bucketCounts.length >= 3 &&
      Math.max(...bucketCounts) > burstStats.mean + zThreshold * Math.max(1, burstStats.std);
    const errorRateBreached = recent.length >= 3 && errorRatePct >= errorRateGate;

    return {
      sampleCount: recent.length,
      sizeStats,
      latencyStats,
      errorRatePct,
      errorRateBreached,
      burstHigh,
      peakBurst: bucketCounts.length > 0 ? Math.max(...bucketCounts) : 0,
      anomalies: anomalies.sort((a, b) => b.zScore - a.zScore),
      bars: bars.slice(0, 18).reverse(),
    };
  }, [logs, zThreshold, errorRateGate]);

  const handleInjectSimulatedOutlier = () => {
    const nowIso = new Date().toISOString();
    const oversizedPayload = JSON.stringify({
      event: 'G_SRI_THRESHOLD_EXCEEDED',
      simulated_anomaly_probe: true,
      note: 'Oversized synthetic webhook payload for statistical Z-score detector verification.',
      padding_trace: 'X'.repeat(3200),
      observed_gsri: 0.84,
    });
    const fakeEntry: WebhookAuditLogEntry = {
      id: `anom_sim_${Date.now()}`,
      deliveryId: `ANOM-${Date.now().toString().slice(-6)}`,
      entryType: 'DELIVERY',
      destinationKind: 'SLACK',
      eventType: 'G_SRI_THRESHOLD_EXCEEDED',
      deliveryStatus: 'FAILED_SIMULATED_SPIKE',
      httpStatus: 503,
      hmacVerified: false,
      hmacMode: 'SIMULATED_OUTLIER',
      hmacSignaturePrefix: 'sha256=simulated_outlier',
      nonce: `anom-nonce-${Date.now().toString(36)}`,
      latencyMs: 2450,
      requestPayloadJson: oversizedPayload,
      redactedHeadersJson: JSON.stringify({ 'X-Simulated-Outlier': 'true' }),
      timestampUtc: nowIso,
      firestoreSynced: false,
    };
    void persistWebhookAuditLog(fakeEntry, null);
    showToast('Injected simulated oversized / high-latency outlier payload into local audit cache.', {
      title: 'Anomaly Probe Recorded',
      variant: 'WARNING',
    });
  };

  const overallStatus =
    analysis.anomalies.some((a) => a.severity === 'CRITICAL') || analysis.errorRateBreached
      ? 'CRITICAL'
      : analysis.anomalies.length > 0 || analysis.burstHigh
      ? 'WARNING'
      : 'COMPLIANT';

  return (
    <section
      data-testid="webhook-anomaly-detector-panel"
      className="bg-slate-900 border border-amber-800/50 rounded-xl p-5 space-y-4 font-mono text-xs"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Radar className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-200">
              Real-Time Webhook Payload Anomaly Detection (Statistical Z-Score)
            </h2>
            <StatusBadge
              status={overallStatus}
              text={
                analysis.sampleCount < 3
                  ? 'WARMING UP'
                  : overallStatus === 'COMPLIANT'
                  ? 'BASELINE NOMINAL'
                  : `${analysis.anomalies.length} ANOMAL${analysis.anomalies.length === 1 ? 'Y' : 'IES'}`
              }
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Continuously evaluates payload byte size, delivery latency, burst rate, and error ratio against rolling mean/stddev thresholds.
          </p>
        </div>

        <button
          type="button"
          data-testid="inject-anomaly-outlier-btn"
          onClick={handleInjectSimulatedOutlier}
          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900/80 border border-amber-600/70 text-amber-200 font-bold flex items-center gap-1.5 shrink-0"
        >
          <Zap className="w-3.5 h-3.5" /> Simulate Outlier Spike
        </button>
      </div>

      {/* Controls & Statistical Baselines */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span className="uppercase">Z-Score Threshold</span>
            <strong className="text-amber-300">{zThreshold.toFixed(1)}σ</strong>
          </div>
          <input
            type="range"
            min={1.0}
            max={4.0}
            step={0.1}
            aria-label="Z-Score anomaly threshold"
            data-testid="anomaly-zscore-slider"
            value={zThreshold}
            onChange={(e) => setZThreshold(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span className="uppercase">Error Rate Gate</span>
            <strong className={analysis.errorRateBreached ? 'text-rose-300' : 'text-emerald-300'}>
              {errorRateGate}%
            </strong>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={5}
            aria-label="Error rate alert threshold"
            data-testid="anomaly-error-rate-slider"
            value={errorRateGate}
            onChange={(e) => setErrorRateGate(Number(e.target.value))}
            className="w-full accent-rose-500 cursor-pointer"
          />
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-0.5">
          <span className="text-[10px] text-slate-500 uppercase block">Size Baseline (n={analysis.sampleCount})</span>
          <strong className="text-cyan-300 text-sm">μ {Math.round(analysis.sizeStats.mean)} B</strong>
          <span className="text-[10px] text-slate-400 block">σ {Math.round(analysis.sizeStats.std)} B</span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-0.5">
          <span className="text-[10px] text-slate-500 uppercase block">Latency / Error Rate</span>
          <strong className="text-cyan-300 text-sm">μ {Math.round(analysis.latencyStats.mean)} ms</strong>
          <span
            className={`text-[10px] block ${
              analysis.errorRateBreached ? 'text-rose-300 font-bold' : 'text-slate-400'
            }`}
          >
            Errors: {analysis.errorRatePct.toFixed(1)}% • Peak: {analysis.peakBurst}/m
          </span>
        </div>
      </div>

      {/* Z-Score Chart */}
      {analysis.bars.length > 0 && (
        <div className="h-44 w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analysis.bars} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 9 }} stroke="#334155" />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} stroke="#334155" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  fontSize: '10px',
                }}
                formatter={(value: unknown) => [`${Number(value ?? 0).toFixed(2)}σ`, 'Max Z-Score']}
              />
              <ReferenceLine
                y={zThreshold}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{ value: `${zThreshold.toFixed(1)}σ`, fill: '#fbbf24', fontSize: 10, position: 'insideTopRight' }}
              />
              <Bar dataKey="maxZ" radius={[3, 3, 0, 0]}>
                {analysis.bars.map((bar) => (
                  <Cell
                    key={bar.id}
                    fill={bar.isAnomaly ? '#f43f5e' : '#22d3ee'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Alerts List */}
      {analysis.sampleCount < 3 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-[11px] text-slate-400">
          Need at least <strong className="text-slate-200">3 webhook records</strong> to establish statistical mean/stddev baselines. Send tests above or click <strong className="text-amber-300">Simulate Outlier Spike</strong>.
        </div>
      ) : analysis.anomalies.length === 0 && !analysis.errorRateBreached && !analysis.burstHigh ? (
        <div className="rounded-lg border border-emerald-800/60 bg-emerald-950/20 px-3.5 py-2.5 flex items-center gap-2 text-[11px] text-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          All recent payloads sit within {zThreshold.toFixed(1)}σ of baseline and error rate is below {errorRateGate}%.
        </div>
      ) : (
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {analysis.errorRateBreached && (
            <div className="rounded-lg border border-rose-700/70 bg-rose-950/30 px-3 py-2 flex items-center gap-2 text-[11px] text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                <strong>ERROR RATE BREACH:</strong> Rolling error ratio {analysis.errorRatePct.toFixed(1)}% exceeds gate ({errorRateGate}%).
              </span>
            </div>
          )}
          {analysis.anomalies.slice(0, 8).map((item) => (
            <div
              key={item.id}
              data-testid={`anomaly-alert-${item.id}`}
              className="rounded-lg border border-slate-800 bg-slate-950/90 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge status={item.severity} text={`${item.metric} ${item.zScore.toFixed(2)}σ`} size="sm" />
                  <strong className="text-slate-100">{item.entry.deliveryId}</strong>
                  <span className="text-amber-300 font-bold">{item.observedLabel}</span>
                  <span className="text-[10px] text-slate-500">vs {item.baselineLabel}</span>
                </div>
                <p className="text-[10px] text-slate-400 truncate">{item.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => onInspectRecord(toInspectableDeliveryRecord(item.entry))}
                className="min-h-[30px] px-2.5 rounded bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-700/70 text-cyan-200 text-[10px] font-bold shrink-0"
              >
                Inspect
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
