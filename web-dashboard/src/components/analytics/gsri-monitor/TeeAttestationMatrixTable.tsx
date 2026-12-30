import React from 'react';
import { Cpu } from 'lucide-react';
import { StatusBadge } from '../../ui/StatusBadge';
import { DataSourceBadge, type DataSourceKind } from './DataSourceBadge';
import type { EnclaveAttestationNode } from './types';

interface TeeAttestationMatrixTableProps {
  enclaveNodes: EnclaveAttestationNode[];
  teePcrStatus: 'PCR_MATCH=TRUE' | 'PCR_MATCH=FALSE';
  verifiedEnclaveCount: number;
  dataSource: DataSourceKind;
}

export const TeeAttestationMatrixTable: React.FC<TeeAttestationMatrixTableProps> = ({
  enclaveNodes,
  teePcrStatus,
  verifiedEnclaveCount,
  dataSource,
}) => (
  <div
    data-testid="tee-pcr-node-matrix"
    className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 font-mono"
  >
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Cpu className="w-4 h-4 text-cyan-400" />
        <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
          Real-Time TEE / TPM Hardware Attestation Matrix (PCR_MATCH Surveillance)
        </h2>
        <DataSourceBadge source={dataSource} compact />
      </div>
      <StatusBadge
        status={teePcrStatus === 'PCR_MATCH=TRUE' ? 'VERIFIED' : 'CRITICAL'}
        text={`${verifiedEnclaveCount}/${enclaveNodes.length} ENCLAVES PCR_MATCH=TRUE`}
        size="sm"
      />
    </div>

    <div className="overflow-x-auto">
      <table className="w-full text-left text-[11px] border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-slate-400 bg-slate-950">
            <th className="p-2.5">Node ID</th>
            <th className="p-2.5">Enclave / Security Module</th>
            <th className="p-2.5">PCR / RTMR Register</th>
            <th className="p-2.5">Quote Latency</th>
            <th className="p-2.5">Observed Digest Prefix</th>
            <th className="p-2.5 text-right">PCR_MATCH</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {enclaveNodes.map((node) => {
            const isMatch =
              node.pcr_match === 'TRUE' && node.expected_digest === node.observed_digest;
            return (
              <tr key={node.node_id} className="hover:bg-slate-950/60">
                <td className="p-2.5 font-bold text-cyan-300">{node.node_id}</td>
                <td className="p-2.5 text-slate-200">{node.name}</td>
                <td className="p-2.5 text-slate-400">{node.pcr_register}</td>
                <td className="p-2.5 text-slate-300">{node.latency_ms.toFixed(2)} ms</td>
                <td className="p-2.5 text-slate-400">{node.observed_digest.slice(0, 18)}...</td>
                <td className="p-2.5 text-right">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      isMatch
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                        : 'bg-rose-950 text-rose-300 border-rose-600 animate-pulse'
                    }`}
                  >
                    PCR_MATCH={node.pcr_match}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </div>
);
