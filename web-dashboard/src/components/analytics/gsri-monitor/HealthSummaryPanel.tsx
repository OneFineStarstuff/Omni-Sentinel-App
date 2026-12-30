import React from 'react';
import { CheckCircle2, HeartPulse } from 'lucide-react';
import { StatusBadge } from '../../ui/StatusBadge';
import { DataSourceBadge, type DataSourceKind } from './DataSourceBadge';
import type { HealthAnomaly } from './types';

interface HealthSummaryPanelProps {
  healthAnomalies: HealthAnomaly[];
  teePcrStatus: 'PCR_MATCH=TRUE' | 'PCR_MATCH=FALSE';
  verifiedEnclaveCount: number;
  totalEnclaveCount: number;
  loggerStatus: 'SUCCESS' | 'FAILED' | 'OVERDUE';
  dataSource: DataSourceKind;
}

export const HealthSummaryPanel: React.FC<HealthSummaryPanelProps> = ({
  healthAnomalies,
  teePcrStatus,
  verifiedEnclaveCount,
  totalEnclaveCount,
  loggerStatus,
  dataSource,
}) => {
  const hasCritical = healthAnomalies.some((a) => a.severity === 'CRITICAL');

  return (
    <div
      data-testid="health-summary-panel"
      className={`rounded-xl border p-5 space-y-3 font-mono ${
        hasCritical
          ? 'bg-rose-950/25 border-rose-700/80'
          : healthAnomalies.length > 0
          ? 'bg-amber-950/20 border-amber-700/70'
          : 'bg-emerald-950/20 border-emerald-700/70'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <HeartPulse
            className={`w-5 h-5 ${
              hasCritical
                ? 'text-rose-400'
                : healthAnomalies.length > 0
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}
          />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
            Omni-Sentinel Compliance &amp; Telemetry Health Summary
          </h2>
          <DataSourceBadge source={dataSource} compact />
          <StatusBadge
            status={
              hasCritical
                ? 'CRITICAL'
                : healthAnomalies.length > 0
                ? 'WARNING'
                : 'VERIFIED'
            }
            text={
              healthAnomalies.length === 0
                ? 'ALL SUBSYSTEMS NOMINAL'
                : `${healthAnomalies.length} DEVIATIONS REQUIRING INVESTIGATION`
            }
            size="sm"
          />
        </div>
        <span className="text-[11px] text-slate-400">
          TEE PCR_MATCH:{' '}
          <strong className={teePcrStatus === 'PCR_MATCH=TRUE' ? 'text-emerald-300' : 'text-rose-300'}>
            {verifiedEnclaveCount}/{totalEnclaveCount} VERIFIED
          </strong>{' '}
          | WORM SLA:{' '}
          <strong className={loggerStatus === 'SUCCESS' ? 'text-emerald-300' : 'text-rose-300'}>
            {loggerStatus}
          </strong>
        </span>
      </div>

      {healthAnomalies.length === 0 ? (
        <div className="text-xs text-emerald-300 flex items-center gap-2 py-1">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          All G-SRI indices, S3 Object Lock WORM schedules, and {totalEnclaveCount}/{totalEnclaveCount} hardware TEE/TPM PCR_MATCH quotes are healthy.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {healthAnomalies.map((anom) => (
            <div
              key={anom.id}
              className={`p-3 rounded-lg border space-y-1 ${
                anom.severity === 'CRITICAL'
                  ? 'bg-slate-950/90 border-rose-800/80'
                  : 'bg-slate-950/90 border-amber-800/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-100">{anom.subsystem}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    anom.severity === 'CRITICAL'
                      ? 'bg-rose-900 text-rose-100'
                      : 'bg-amber-900 text-amber-100'
                  }`}
                >
                  {anom.severity}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">{anom.finding}</p>
              <p className="text-[10px] text-cyan-300">Action: {anom.remediation}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
