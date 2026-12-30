import React from 'react';
import { AlertTriangle, Database, Play, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { DataSourceBadge, type DataSourceKind } from './DataSourceBadge';

interface WormLoggerCardProps {
  s3Bucket: string;
  loggerStatus: 'SUCCESS' | 'FAILED' | 'OVERDUE';
  lastBatchId: string;
  lastCommitTime: string;
  elapsedMinutes: number;
  teePcrStatus: 'PCR_MATCH=TRUE' | 'PCR_MATCH=FALSE';
  verifiedEnclaveCount: number;
  totalEnclaveCount: number;
  isCommitting: boolean;
  dataSource: DataSourceKind;
  onCommitNow: () => void;
  onSimulatePqcFailure: () => void;
  onSimulateTeeMismatch: () => void;
  onSimulateGsriBreach: () => void;
}

export const WormLoggerCard: React.FC<WormLoggerCardProps> = ({
  s3Bucket,
  loggerStatus,
  lastBatchId,
  lastCommitTime,
  elapsedMinutes,
  teePcrStatus,
  verifiedEnclaveCount,
  totalEnclaveCount,
  isCommitting,
  dataSource,
  onCommitNow,
  onSimulatePqcFailure,
  onSimulateTeeMismatch,
  onSimulateGsriBreach,
}) => (
  <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col space-y-4">
    <div className="flex justify-between items-center gap-2 flex-wrap">
      <div className="flex items-center gap-2 flex-wrap">
        <Database className="w-4 h-4 text-cyan-400" />
        <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase">
          pqc_worm_logger.py &amp; AWS S3 WORM Lock
        </h2>
        <DataSourceBadge source={dataSource} compact />
      </div>
      <span
        className={`text-xs font-mono px-2 py-0.5 rounded font-bold ${
          loggerStatus === 'SUCCESS'
            ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
            : 'bg-red-950 text-red-400 border border-red-800 animate-pulse'
        }`}
      >
        {loggerStatus === 'SUCCESS'
          ? 'ON SCHEDULE'
          : loggerStatus === 'OVERDUE'
          ? 'SLA OVERDUE'
          : 'COMMIT FAILED'}
      </span>
    </div>

    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2.5 font-mono text-xs">
      <div className="flex justify-between py-1 border-b border-slate-800">
        <span className="text-slate-500">Target S3 Bucket</span>
        <span className="text-cyan-400 font-bold truncate max-w-[180px]">{s3Bucket}</span>
      </div>
      <div className="flex justify-between py-1 border-b border-slate-800">
        <span className="text-slate-500">Object Lock Mode</span>
        <span className="text-emerald-400 font-bold">COMPLIANCE (10 Years)</span>
      </div>
      <div className="flex justify-between py-1 border-b border-slate-800">
        <span className="text-slate-500">Legal Hold Status</span>
        <span className="text-emerald-400 font-bold">ON (ACTIVE)</span>
      </div>
      <div className="flex justify-between py-1 border-b border-slate-800">
        <span className="text-slate-500">Last Batch ID</span>
        <span className="text-slate-300 font-bold truncate max-w-[175px]">{lastBatchId}</span>
      </div>
      <div className="flex justify-between py-1 border-b border-slate-800">
        <span className="text-slate-500">Last Commit UTC</span>
        <span className="text-slate-300 truncate max-w-[175px]">{lastCommitTime}</span>
      </div>
      <div className="flex justify-between py-1 border-b border-slate-800">
        <span className="text-slate-500">Elapsed vs SLA</span>
        <span className={`font-bold ${elapsedMinutes > 30 ? 'text-red-400' : 'text-emerald-400'}`}>
          {elapsedMinutes}m / 30m SLA
        </span>
      </div>
      <div className="flex justify-between py-1">
        <span className="text-slate-500">TEE/TPM Invariant</span>
        <span
          className={`font-bold ${
            teePcrStatus === 'PCR_MATCH=TRUE' ? 'text-emerald-400' : 'text-red-400 animate-pulse'
          }`}
        >
          {teePcrStatus} ({verifiedEnclaveCount}/{totalEnclaveCount})
        </span>
      </div>
    </div>

    <button
      type="button"
      data-testid="on-demand-worm-commit-btn"
      onClick={onCommitNow}
      disabled={isCommitting}
      className="w-full bg-cyan-950/70 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 py-2.5 rounded-lg text-xs font-mono transition-colors flex items-center justify-center gap-2 disabled:opacity-50 min-h-[48px]"
    >
      {isCommitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
      {isCommitting ? 'COMMITTING TO S3 OBJECT LOCK...' : 'EXECUTE ON-DEMAND WORM COMMIT'}
    </button>

    <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 space-y-2 font-mono text-xs">
      <span className="text-[10px] text-slate-500 uppercase block font-bold">
        Operator Simulation Controls (Test Critical Alert Conditions)
      </span>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          data-testid="simulate-worm-fail-btn"
          onClick={onSimulatePqcFailure}
          className="p-2 bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border border-amber-800/60 rounded text-[10px] transition-colors flex items-center justify-center gap-1 min-h-[44px]"
        >
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          COND 1: WORM S3 FAIL
        </button>

        <button
          type="button"
          data-testid="simulate-pcr-mismatch-btn"
          onClick={onSimulateTeeMismatch}
          className="p-2 bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-800/60 rounded text-[10px] transition-colors flex items-center justify-center gap-1 min-h-[44px]"
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          COND 2: PCR_MATCH!=TRUE
        </button>

        <button
          type="button"
          data-testid="simulate-gsri-breach-btn"
          onClick={onSimulateGsriBreach}
          className="p-2 bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-800/60 rounded text-[10px] transition-colors flex items-center justify-center gap-1 min-h-[44px]"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          SIMULATE G-SRI BREACH
        </button>
      </div>
    </div>
  </div>
);
