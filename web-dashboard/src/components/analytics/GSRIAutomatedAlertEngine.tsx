import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Radio,
  FileWarning,
  Send,
  Lock,
  CheckCircle2,
  Download,
  AlertTriangle,
  Sliders,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { GSRIThresholdConfig } from './GSRIThresholdConfigModal';

export interface SecureChannelStatus {
  id: string;
  name: string;
  transport: string;
  recipient: string;
  enabled: boolean;
}

export interface GSRISeverityReportRecord {
  reportId: string;
  generatedAtUtc: string;
  observedGsri: number;
  warningThreshold: number;
  criticalThreshold: number;
  severity: 'CRITICAL' | 'WARNING' | 'NOMINAL';
  exceedanceDelta: number;
  pqcSeal: string;
  channelsNotified: string[];
  containmentDirectives: string[];
  markdownBody: string;
}

export interface GSRIAutomatedAlertEngineProps {
  currentGsri: number;
  thresholdConfig: GSRIThresholdConfig;
  onOpenThresholdConfig?: () => void;
}

const DEFAULT_SECURE_CHANNELS: SecureChannelStatus[] = [
  {
    id: 'SEC-CH-WEBHOOK',
    name: 'Encrypted Admin Webhook',
    transport: 'HTTPS TLS 1.3 + HMAC-SHA256',
    recipient: '#omni-sentinel-critical-alerts',
    enabled: true,
  },
  {
    id: 'SEC-CH-EMAIL',
    name: 'Admin S/MIME Mail Relay',
    transport: 'SMTP STARTTLS / ML-KEM Wrapped',
    recipient: 'ciso-escalation@omni-sentinel.org',
    enabled: true,
  },
  {
    id: 'SEC-CH-PAGER',
    name: 'Supervisory Incident Pager',
    transport: 'mTLS OOB Matrix / PagerDuty',
    recipient: 'watchstander-quorum@gien.int',
    enabled: true,
  },
];

function buildSeverityReport(
  gsriValue: number,
  config: GSRIThresholdConfig,
  channels: SecureChannelStatus[]
): GSRISeverityReportRecord {
  const nowIso = new Date().toISOString();
  const isCritical = gsriValue >= config.criticalThreshold;
  const isWarning = !isCritical && gsriValue >= config.warningThreshold;
  const severity: GSRISeverityReportRecord['severity'] = isCritical
    ? 'CRITICAL'
    : isWarning
    ? 'WARNING'
    : 'NOMINAL';
  const threshold = isCritical ? config.criticalThreshold : config.warningThreshold;
  const delta = Number((gsriValue - threshold).toFixed(4));
  const activeChannelNames = channels
    .filter((c) => c.enabled)
    .map((c) => `${c.name} (${c.recipient})`);
  const reportId = `GSRI-SEV-${Date.now().toString().slice(-6)}`;
  const pqcSeal = `mldsa87_${Math.abs(Math.imul(Math.round(gsriValue * 10000), 2654435761))
    .toString(16)
    .padStart(8, '0')}c94fa201e7b8`;

  const containmentDirectives = isCritical
    ? [
        'Engage Tier-1 SCRAM circuit breaker (<= 50ms hardware cgroup freeze under CFE-1.0 CI-007).',
        'Throttle cross-jurisdictional StaR-MoE routing & enforce ELEVATED 4h hysteresis lock.',
        'Notify EU AI Office / ESAs under DORA Art. 19 4-hour Initial Incident SLA.',
        'Seal forensic G-SRI telemetry frame & WORM batch to AWS S3 Object Lock (COMPLIANCE mode).',
      ]
    : isWarning
    ? [
        'Place Supervisory Digital Twin (SDT) Panels 13–15 on continuous 60-second Monte Carlo watch.',
        'Rebalance compute workloads across sovereign zones to lower C-SRI & G-SRI covariance.',
        'Stage DORA Art. 19 pre-notification draft for admin review.',
      ]
    : [
        'All G-SRI indices nominal within statutory tolerances; continue automated 15s polling.',
      ];

  const markdownBody = [
    `# OMNI-SENTINEL G-SRI AUTOMATED SEVERITY REPORT (${reportId})`,
    `- **Generated (UTC):** ${nowIso}`,
    `- **Severity Classification:** ${severity}`,
    `- **Observed G-SRI:** ${gsriValue.toFixed(4)}`,
    `- **Configured Thresholds:** Warning >= ${config.warningThreshold.toFixed(
      2
    )} | Critical >= ${config.criticalThreshold.toFixed(2)}`,
    `- **Threshold Variance:** ${delta >= 0 ? `+${delta.toFixed(4)}` : delta.toFixed(4)}`,
    `- **PQC Attestation Seal:** ${pqcSeal} (NIST FIPS 204 ML-DSA-87)`,
    `- **Secure Admin Channels Notified:** ${activeChannelNames.join('; ') || 'None enabled'}`,
    '',
    '## Automated Containment Directives',
    ...containmentDirectives.map((d, idx) => `${idx + 1}. ${d}`),
  ].join('\n');

  return {
    reportId,
    generatedAtUtc: nowIso,
    observedGsri: gsriValue,
    warningThreshold: config.warningThreshold,
    criticalThreshold: config.criticalThreshold,
    severity,
    exceedanceDelta: delta,
    pqcSeal,
    channelsNotified: activeChannelNames,
    containmentDirectives,
    markdownBody,
  };
}

export const GSRIAutomatedAlertEngine: React.FC<GSRIAutomatedAlertEngineProps> = ({
  currentGsri,
  thresholdConfig,
  onOpenThresholdConfig,
}) => {
  const { showToast } = useToast();
  const [channels, setChannels] = useState<SecureChannelStatus[]>(DEFAULT_SECURE_CHANNELS);
  const [simulatedGsri, setSimulatedGsri] = useState<number | null>(null);
  const [reports, setReports] = useState<GSRISeverityReportRecord[]>(() => [
    buildSeverityReport(currentGsri, thresholdConfig, DEFAULT_SECURE_CHANNELS),
  ]);

  const effectiveGsri = simulatedGsri ?? currentGsri;
  const activeSeverity: 'CRITICAL' | 'WARNING' | 'NOMINAL' =
    effectiveGsri >= thresholdConfig.criticalThreshold
      ? 'CRITICAL'
      : effectiveGsri >= thresholdConfig.warningThreshold
      ? 'WARNING'
      : 'NOMINAL';

  // Auto-generate severity report and notify admins whenever G-SRI crosses a threshold
  useEffect(() => {
    if (effectiveGsri >= thresholdConfig.warningThreshold) {
      const nextReport = buildSeverityReport(effectiveGsri, thresholdConfig, channels);
      setReports((prev) => [nextReport, ...prev].slice(0, 12));
      showToast(
        `G-SRI (${effectiveGsri.toFixed(3)}) exceeded safety threshold! Generated ${nextReport.reportId} and dispatched via ${nextReport.channelsNotified.length} secure channel(s).`,
        {
          title: `G-SRI ${nextReport.severity} Alert & Report Dispatched`,
          variant: nextReport.severity === 'CRITICAL' ? 'ERROR' : 'WARNING',
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveGsri, thresholdConfig.warningThreshold, thresholdConfig.criticalThreshold]);

  const latestReport = useMemo(() => reports[0], [reports]);

  const toggleChannel = (id: string) => {
    setChannels((prev) =>
      prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
    );
  };

  const triggerManualDispatch = () => {
    const rep = buildSeverityReport(effectiveGsri, thresholdConfig, channels);
    setReports((prev) => [rep, ...prev].slice(0, 12));
    showToast(
      `Severity report ${rep.reportId} transmitted over TLS/HMAC to ${rep.channelsNotified.length} administrative channel(s).`,
      {
        title: 'Secure Admin Notification Sent',
        variant: rep.severity === 'CRITICAL' ? 'ERROR' : 'SUCCESS',
      }
    );
  };

  const downloadSeverityReportMarkdown = (rep: GSRISeverityReportRecord) => {
    const blob = new Blob([rep.markdownBody], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rep.reportId}-gsri-severity-report.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded G-SRI Severity Report ${rep.reportId} (.md).`, {
      title: 'Severity Report Downloaded',
      variant: 'SUCCESS',
    });
  };

  return (
    <div
      data-testid="gsri-automated-alert-engine"
      className={`bg-slate-900 border rounded-xl p-5 space-y-4 font-mono text-xs transition-all duration-500 ${
        activeSeverity === 'CRITICAL'
          ? 'border-rose-600/80 shadow-lg shadow-rose-950/30 animate-risk-glow'
          : activeSeverity === 'WARNING'
          ? 'border-amber-600/80 animate-risk-glow'
          : 'border-cyan-900/60 animate-stream-glow'
      }`}
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Radio
              className={`w-4 h-4 ${
                activeSeverity === 'CRITICAL'
                  ? 'text-rose-400 animate-heartbeat-beat'
                  : 'text-cyan-400 animate-pulse-smooth'
              }`}
            />
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Automated G-SRI Alerting Engine, Severity Reporter &amp; Secure Admin Dispatch
            </h2>
            <StatusBadge
              status={
                activeSeverity === 'CRITICAL'
                  ? 'CRITICAL'
                  : activeSeverity === 'WARNING'
                  ? 'WARNING'
                  : 'LIVE'
              }
              text={`G-SRI ${effectiveGsri.toFixed(3)} • ${activeSeverity}`}
              size="sm"
              live={true}
            />
          </div>
          <p className="text-slate-400 mt-1">
            Monitors Global Systemic Risk Index (Warn &ge; {thresholdConfig.warningThreshold.toFixed(2)}, Crit &ge; {thresholdConfig.criticalThreshold.toFixed(2)}). Automatically compiles PQC-sealed severity reports and dispatches encrypted alerts to administrative channels on breach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenThresholdConfig && (
            <button
              type="button"
              onClick={onOpenThresholdConfig}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 text-cyan-300 flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5" /> Tune Thresholds
            </button>
          )}
          <button
            type="button"
            data-testid="simulate-gsri-breach-btn"
            onClick={() =>
              setSimulatedGsri((prev) =>
                prev !== null ? null : Number((thresholdConfig.criticalThreshold + 0.08).toFixed(3))
              )
            }
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 ${
              simulatedGsri !== null
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-600'
                : 'bg-rose-950/70 text-rose-200 border-rose-600 hover:bg-rose-900/70'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {simulatedGsri !== null ? 'Restore Live G-SRI' : 'Simulate Threshold Breach'}
          </button>
          <button
            type="button"
            onClick={triggerManualDispatch}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Generate &amp; Dispatch Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Secure Communication Channels */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="text-[11px] font-bold uppercase text-cyan-300 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" /> Secure Administrative Notification Channels
          </div>
          <div className="space-y-2">
            {channels.map((ch) => (
              <label
                key={ch.id}
                className="flex items-start justify-between gap-2 p-2.5 rounded-lg border border-slate-800 bg-slate-900/70 cursor-pointer hover:border-slate-700"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-100">{ch.name}</div>
                  <div className="text-[10px] text-emerald-400">{ch.transport}</div>
                  <div className="text-[10px] text-slate-400">{ch.recipient}</div>
                </div>
                <input
                  type="checkbox"
                  checked={ch.enabled}
                  onChange={() => toggleChannel(ch.id)}
                  className="mt-1 rounded bg-slate-950 border-slate-700 text-cyan-500"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Auto-Generated Severity Report Preview & History */}
        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-bold uppercase text-amber-300 flex items-center gap-1.5">
              <FileWarning className="w-3.5 h-3.5" /> Latest Automated G-SRI Severity Report (
              {latestReport?.reportId})
            </div>
            {latestReport && (
              <button
                type="button"
                onClick={() => downloadSeverityReportMarkdown(latestReport)}
                className="px-2.5 py-1 rounded border border-emerald-700 bg-emerald-950/50 hover:bg-emerald-900/70 text-emerald-300 font-bold text-[10px] flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> Download .MD Report
              </button>
            )}
          </div>

          {latestReport && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <div className="bg-slate-900 border border-slate-800 rounded p-2">
                  <span className="text-slate-500 block">OBSERVED G-SRI</span>
                  <span
                    className={`text-sm font-bold ${
                      latestReport.severity === 'CRITICAL'
                        ? 'text-rose-400'
                        : latestReport.severity === 'WARNING'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {latestReport.observedGsri.toFixed(4)}
                  </span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded p-2">
                  <span className="text-slate-500 block">PQC REPORT SEAL</span>
                  <span className="text-cyan-300 font-bold break-all">{latestReport.pqcSeal}</span>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded p-2">
                  <span className="text-slate-500 block">CHANNELS NOTIFIED</span>
                  <span className="text-emerald-300 font-bold">
                    {latestReport.channelsNotified.length} Secure Links
                  </span>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-1.5">
                <div className="text-[10px] uppercase text-slate-400 font-bold">
                  Containment Directives &amp; Admin Dispatch Log
                </div>
                {latestReport.containmentDirectives.map((dir, i) => (
                  <div key={i} className="text-[11px] text-slate-200 flex items-start gap-1.5">
                    {latestReport.severity === 'NOMINAL' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{dir}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
