import React from 'react';
import { Bell, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { useGovernance } from '../../context/GovernanceContext';
import { StatusBadge } from '../ui/StatusBadge';

interface GovernanceEventFeedProps {
  isOpen: boolean;
  onClose: () => void;
}

const BASELINE_EVENTS = [
  {
    id: 'EVT-SGR028-01',
    timestamp: '08:59:42 UTC',
    severity: 'NOMINAL',
    domain: 'CD-03 • PQC WORM Ledger',
    summary: 'Merkle-DAG batch #18,492,045 anchored via ML-DSA-65 & SLH-DSA-256s; S3 Object Lock COMPLIANCE verified.',
  },
  {
    id: 'EVT-DORA-02',
    timestamp: '08:58:10 UTC',
    severity: 'NOMINAL',
    domain: 'DORA Art. 19 • Incident SLA',
    summary: '4-hour ESA initial notification readiness verified at 100.0%; mean enclave failover RTO 14.2 min.',
  },
  {
    id: 'EVT-ZTAI-03',
    timestamp: '08:55:04 UTC',
    severity: 'ELEVATED',
    domain: 'CD-09 • GIEN-ZTAI-02 Remediation',
    summary: 'Ephemeral nonce patch rollout at 87% across 48 RTEE enclaves; remaining 6 edge nodes completing canary.',
  },
  {
    id: 'EVT-CFE-04',
    timestamp: '08:50:00 UTC',
    severity: 'VERIFIED',
    domain: 'CD-01 • CFE-1.0 Invariants',
    summary: 'Apalache v0.45 & TLC v2.18 verified CI-001 through CI-024 with zero counterexamples.',
  },
];

export const GovernanceEventFeed: React.FC<GovernanceEventFeedProps> = ({
  isOpen,
  onClose,
}) => {
  const { globalAlerts, acknowledgeGlobalAlert } = useGovernance();

  if (!isOpen) return null;

  return (
    <aside
      aria-label="GIEN Governance Event Feed"
      className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-slate-950 border-l border-slate-800 shadow-2xl flex flex-col font-mono"
    >
      <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-cyan-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
            GIEN Governance &amp; Compliance Event Feed
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close governance event feed"
          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {globalAlerts.map((alert) => (
          <div
            key={alert.id}
            className="bg-slate-900 border border-amber-800/70 rounded-lg p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                <ShieldAlert className="w-3.5 h-3.5" />
                {alert.domain} • {alert.title}
              </span>
              <StatusBadge status={alert.severity} size="sm" />
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">{alert.detail}</p>
            <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
              <span>{alert.timestamp}</span>
              {!alert.acknowledged ? (
                <button
                  type="button"
                  onClick={() => acknowledgeGlobalAlert(alert.id)}
                  className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 hover:bg-cyan-900"
                >
                  Acknowledge
                </button>
              ) : (
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Acknowledged
                </span>
              )}
            </div>
          </div>
        ))}

        {BASELINE_EVENTS.map((evt) => (
          <div
            key={evt.id}
            className="bg-slate-900/70 border border-slate-800 rounded-lg p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-cyan-300 font-semibold">{evt.domain}</span>
              <StatusBadge status={evt.severity} size="sm" />
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">{evt.summary}</p>
            <div className="text-[10px] text-slate-500">{evt.timestamp} • {evt.id}</div>
          </div>
        ))}
      </div>
    </aside>
  );
};
