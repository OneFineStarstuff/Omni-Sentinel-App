import React from 'react';
import { Database } from 'lucide-react';
import { StatusBadge } from '../../ui/StatusBadge';
import { DataSourceBadge, type DataSourceKind } from './DataSourceBadge';
import type { WormCommitLogRow } from './types';

interface WormCommitLogsTableProps {
  s3Bucket: string;
  logs: WormCommitLogRow[];
  dataSource: DataSourceKind;
}

export const WormCommitLogsTable: React.FC<WormCommitLogsTableProps> = ({
  s3Bucket,
  logs,
  dataSource,
}) => (
  <div
    data-testid="worm-audit-commitment-logs"
    className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 font-mono"
  >
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Database className="w-4 h-4 text-cyan-400" />
        <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
          WORM Audit Commitment Logs (pqc_worm_logger.py → {s3Bucket})
        </h2>
        <DataSourceBadge source={dataSource} compact />
      </div>
      <span className="text-[11px] text-slate-400">
        Showing latest {logs.length} immutable Object Lock batches
      </span>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[11px] border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-slate-400 bg-slate-950">
            <th className="p-2.5">Batch ID</th>
            <th className="p-2.5">Timestamp (UTC)</th>
            <th className="p-2.5">PQC Signature</th>
            <th className="p-2.5">Object Lock / Legal Hold</th>
            <th className="p-2.5">Latency</th>
            <th className="p-2.5 text-right">Commit Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {logs.map((log) => (
            <tr key={log.batchId} className="hover:bg-slate-950/60">
              <td className="p-2.5 font-bold text-cyan-300">{log.batchId}</td>
              <td className="p-2.5 text-slate-300">{log.timestampUtc}</td>
              <td className="p-2.5 text-indigo-300">{log.signatureAlg}</td>
              <td className="p-2.5 text-slate-300">
                {log.objectLockMode} • {log.legalHold}
              </td>
              <td className="p-2.5 text-slate-300">{log.latencyMs} ms</td>
              <td className="p-2.5 text-right">
                <StatusBadge
                  status={
                    log.status === 'COMMITTED_LOCKED'
                      ? 'VERIFIED'
                      : log.status === 'OVERDUE'
                      ? 'WARNING'
                      : 'CRITICAL'
                  }
                  text={log.status}
                  size="sm"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
