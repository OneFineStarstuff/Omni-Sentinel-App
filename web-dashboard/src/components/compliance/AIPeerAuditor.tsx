import React, { useState } from 'react';
import {
  GitCompare,
  ArrowRight,
  TrendingDown,
  CheckCircle2,
  AlertTriangle,
  History,
  RotateCcw,
  Sparkles,
  Download
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface AuditSnapshotComparison {
  frameworkCode: string;
  frameworkName: string;
  historicalDate: string;
  historicalScore: number;
  currentScore: number;
  scoreDelta: number;
  detectedDriftType: 'SILENT_DRIFT' | 'POLICY_REGRESSION' | 'IMPROVEMENT' | 'STABLE';
  remedyAction: string;
}

const COMPARISON_DATA: AuditSnapshotComparison[] = [
  {
    frameworkCode: 'EU-AIA-ART9',
    frameworkName: 'EU AI Act Risk Management',
    historicalDate: '30 Days Ago (2026-10-12)',
    historicalScore: 99.2,
    currentScore: 98.4,
    scoreDelta: -0.8,
    detectedDriftType: 'SILENT_DRIFT',
    remedyAction: 'Re-align automated risk categorization model cards under Annex IV guidelines.'
  },
  {
    frameworkCode: 'US-FED-SR11',
    frameworkName: 'Federal Reserve Model Risk SR 11-7',
    historicalDate: '30 Days Ago (2026-10-12)',
    historicalScore: 99.0,
    currentScore: 96.5,
    scoreDelta: -2.5,
    detectedDriftType: 'POLICY_REGRESSION',
    remedyAction: 'Re-institute independent validation checkpoints before model execution deployment.'
  },
  {
    frameworkCode: 'DORA-ICT',
    frameworkName: 'DORA Article 12 ICT Resilience',
    historicalDate: '30 Days Ago (2026-10-12)',
    historicalScore: 98.8,
    currentScore: 96.2,
    scoreDelta: -2.6,
    detectedDriftType: 'POLICY_REGRESSION',
    remedyAction: 'Address Region 4 vTPM packet loss and cycle AMD SEV-SNP enclave handles.'
  },
  {
    frameworkCode: 'SEC-17A-4',
    frameworkName: 'SEC Rule 17a-4(f) WORM Retention',
    historicalDate: '30 Days Ago (2026-10-12)',
    historicalScore: 100.0,
    currentScore: 100.0,
    scoreDelta: 0.0,
    detectedDriftType: 'STABLE',
    remedyAction: 'Audit ledger commitments 100% verified under NIST FIPS 204 ML-DSA-87.'
  }
];

export const AIPeerAuditor: React.FC = () => {
  const [comparisons, setComparisons] = useState<AuditSnapshotComparison[]>(COMPARISON_DATA);
  const [isAuditing, setIsAuditing] = useState(false);
  const { showToast } = useToast();

  const handleRunPeerAudit = () => {
    setIsAuditing(true);
    showToast('Executing automated peer audit comparison against historical snapshots...', {
      title: 'Peer Audit Started',
      variant: 'INFO'
    });

    setTimeout(() => {
      setIsAuditing(false);
      showToast('AI Peer Audit completed: 2 policy regressions and 1 silent drift detected.', {
        title: 'Peer Audit Complete',
        variant: 'WARNING'
      });
    }, 1200);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <GitCompare className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              AI Peer Auditor: Side-by-Side Regression &amp; Silent Drift Detector
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Historical Delta Engine
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Autonomous agent performing differential analysis between current compliance postures and baseline historical snapshots to detect policy regression or unflagged silent drift.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRunPeerAudit}
            disabled={isAuditing}
            className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 text-white rounded font-bold transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isAuditing ? 'animate-spin' : ''}`} />
            <span>{isAuditing ? 'AUDITING SNAPSHOTS...' : 'RUN PEER AUDIT'}</span>
          </button>
        </div>
      </div>

      {/* Comparisons Table */}
      <div className="mt-4 space-y-3">
        {comparisons.map((c) => {
          const isRegression = c.detectedDriftType === 'POLICY_REGRESSION';
          const isDrift = c.detectedDriftType === 'SILENT_DRIFT';

          return (
            <div
              key={c.frameworkCode}
              className={`p-3.5 rounded-lg border transition-all ${
                isRegression
                  ? 'bg-red-950/20 border-red-800/80'
                  : isDrift
                  ? 'bg-amber-950/20 border-amber-800/80'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2 border-b border-slate-800/60">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white text-xs">{c.frameworkName}</span>
                  <span className="text-[10px] text-slate-500">({c.frameworkCode})</span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isRegression
                        ? 'bg-red-950 text-red-300 border border-red-800'
                        : isDrift
                        ? 'bg-amber-950 text-amber-300 border border-amber-800'
                        : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    }`}
                  >
                    {c.detectedDriftType.replace('_', ' ')} ({c.scoreDelta > 0 ? `+${c.scoreDelta}%` : `${c.scoreDelta}%`})
                  </span>
                </div>
              </div>

              <div className="mt-2.5 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-[11px]">
                <div className="space-y-1">
                  <div className="text-slate-400">
                    Baseline: <strong className="text-slate-200">{c.historicalScore}%</strong> ({c.historicalDate}) <ArrowRight className="w-3 h-3 inline mx-1 text-slate-500" /> Current: <strong className={c.currentScore < c.historicalScore ? 'text-amber-400 font-bold' : 'text-emerald-400'}>{c.currentScore}%</strong>
                  </div>
                  <div className="text-slate-300">
                    <span className="text-slate-500 uppercase text-[10px] mr-1">Remedy Action:</span>
                    <span>{c.remedyAction}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
