import React, { useState } from 'react';
import { Server, ShieldCheck, Activity, AlertTriangle, RefreshCw, Layers, Cpu, Database, Network, Key } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface InfrastructureTier {
  id: string;
  name: string;
  type: string;
  nodesCount: number;
  iconName: string;
}

export interface ControlDomainHealth {
  domainId: string;
  domainName: string;
  healthScores: Record<string, number>; // tierId -> health 0.0 - 100.0
  activeInvariants: string;
  pqcAttestationState: 'VERIFIED' | 'PASS' | 'WARN';
}

const INFRASTRUCTURE_TIERS: InfrastructureTier[] = [
  { id: 'tier-amd-sev', name: 'AMD SEV-SNP Enclaves', type: 'RTEE Hardware', nodesCount: 14892, iconName: 'Cpu' },
  { id: 'tier-intel-tdx', name: 'Intel TDX Trust Domains', type: 'Confidential VM', nodesCount: 6420, iconName: 'Layers' },
  { id: 'tier-nitro-tpm', name: 'AWS Nitro vTPM Enclaves', type: 'Hardware Root', nodesCount: 3840, iconName: 'ShieldCheck' },
  { id: 'tier-hsm-fips', name: 'FIPS 140-3 L4 HSMs', type: 'Key Attestation', nodesCount: 128, iconName: 'Key' },
  { id: 'tier-rag-vector', name: 'HNSW Vector DB Shards', type: 'RAG Clusters', nodesCount: 512, iconName: 'Database' },
  { id: 'tier-mesh-relay', name: 'SGR-028 Mesh Relays', type: 'Planetary Bus', nodesCount: 74, iconName: 'Network' },
];

const DOMAIN_HEALTH_DATA: ControlDomainHealth[] = [
  {
    domainId: 'CD-01',
    domainName: 'Constitutional AI & Ethical Alignment',
    healthScores: { 'tier-amd-sev': 99.8, 'tier-intel-tdx': 99.4, 'tier-nitro-tpm': 100.0, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 99.1, 'tier-mesh-relay': 99.9 },
    activeInvariants: 'CI-0 through CI-5 Formally Verified (Apalache)',
    pqcAttestationState: 'VERIFIED',
  },
  {
    domainId: 'CD-02',
    domainName: 'Model Integrity & Operational Resilience',
    healthScores: { 'tier-amd-sev': 99.2, 'tier-intel-tdx': 98.9, 'tier-nitro-tpm': 99.6, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 97.4, 'tier-mesh-relay': 98.8 },
    activeInvariants: 'Δ_drift < 0.050 / KV-Cache Integrity Attested',
    pqcAttestationState: 'PASS',
  },
  {
    domainId: 'CD-03',
    domainName: 'Autonomous Agent Containment & SCRAM',
    healthScores: { 'tier-amd-sev': 99.7, 'tier-intel-tdx': 99.5, 'tier-nitro-tpm': 100.0, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 98.6, 'tier-mesh-relay': 100.0 },
    activeInvariants: 'Tier-1 & Tier-2 Dead-Man Interlock Active',
    pqcAttestationState: 'VERIFIED',
  },
  {
    domainId: 'CD-04',
    domainName: 'Systemic Risk & Cross-Model Contagion',
    healthScores: { 'tier-amd-sev': 98.6, 'tier-intel-tdx': 97.8, 'tier-nitro-tpm': 99.1, 'tier-hsm-fips': 99.9, 'tier-rag-vector': 96.2, 'tier-mesh-relay': 98.1 },
    activeInvariants: 'S_sys < 0.70 / G-SRI < 0.65 Bounds Enforced',
    pqcAttestationState: 'WARN',
  },
  {
    domainId: 'CD-05',
    domainName: 'High-Assurance RAG & Provenance',
    healthScores: { 'tier-amd-sev': 99.0, 'tier-intel-tdx': 98.5, 'tier-nitro-tpm': 99.8, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 98.2, 'tier-mesh-relay': 99.4 },
    activeInvariants: 'SHA3-384 Source Lineage Anchored in WORM',
    pqcAttestationState: 'PASS',
  },
  {
    domainId: 'CD-06',
    domainName: 'Zero-Knowledge Verification & zkML',
    healthScores: { 'tier-amd-sev': 99.9, 'tier-intel-tdx': 99.6, 'tier-nitro-tpm': 100.0, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 99.0, 'tier-mesh-relay': 100.0 },
    activeInvariants: 'Nova / SnarkPack Proof Generation at 2,410 p/s',
    pqcAttestationState: 'VERIFIED',
  },
  {
    domainId: 'CD-07',
    domainName: 'OSCAL 1.1.2 & Compliance-as-Code',
    healthScores: { 'tier-amd-sev': 100.0, 'tier-intel-tdx': 99.8, 'tier-nitro-tpm': 100.0, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 99.5, 'tier-mesh-relay': 100.0 },
    activeInvariants: 'OPA/Rego Dynamic Gate: 0 Policy Inconsistencies',
    pqcAttestationState: 'VERIFIED',
  },
  {
    domainId: 'CD-08',
    domainName: 'Post-Quantum Cryptography & WORM Auditing',
    healthScores: { 'tier-amd-sev': 100.0, 'tier-intel-tdx': 100.0, 'tier-nitro-tpm': 100.0, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 99.8, 'tier-mesh-relay': 100.0 },
    activeInvariants: 'NIST FIPS 204 (ML-DSA-87) Dual-Key Continuity',
    pqcAttestationState: 'VERIFIED',
  },
  {
    domainId: 'CD-09',
    domainName: 'Confidential Computing & Hardware Attestation',
    healthScores: { 'tier-amd-sev': 99.4, 'tier-intel-tdx': 98.2, 'tier-nitro-tpm': 99.7, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 97.9, 'tier-mesh-relay': 99.1 },
    activeInvariants: 'vTPM 2.0 PCR_MATCH=TRUE on 99.42% Nodes',
    pqcAttestationState: 'PASS',
  },
  {
    domainId: 'CD-10',
    domainName: 'Transnational Treaty & Cross-Border Governance',
    healthScores: { 'tier-amd-sev': 99.6, 'tier-intel-tdx': 99.1, 'tier-nitro-tpm': 99.9, 'tier-hsm-fips': 100.0, 'tier-rag-vector': 98.8, 'tier-mesh-relay': 100.0 },
    activeInvariants: 'Protocol SGR-028 Interstellar Quorum Reached',
    pqcAttestationState: 'VERIFIED',
  },
];

export const InfrastructureControlDomainHealthHeatmap: React.FC = () => {
  const [selectedCell, setSelectedCell] = useState<{ domain: ControlDomainHealth; tier: InfrastructureTier; score: number } | null>(null);
  const [filterThreshold, setFilterThreshold] = useState<number>(0);

  const getScoreColor = (score: number) => {
    if (score >= 99.5) return 'bg-emerald-950/80 text-emerald-400 border-emerald-800/80 hover:bg-emerald-900/80';
    if (score >= 98.0) return 'bg-cyan-950/80 text-cyan-400 border-cyan-800/80 hover:bg-cyan-900/80';
    if (score >= 96.0) return 'bg-amber-950/80 text-amber-400 border-amber-800/80 hover:bg-amber-900/80';
    return 'bg-red-950/80 text-red-400 border-red-800/80 hover:bg-red-900/80 animate-pulse';
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="p-5 border-b border-slate-800 bg-slate-950/70 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-cyan-950 text-cyan-400 font-mono text-[10px] px-2 py-0.5 rounded border border-cyan-800 flex items-center gap-1">
              <Activity className="w-3 h-3" /> REAL-TIME TELEMETRY MATRIX
            </span>
            <span className="text-xs text-emerald-400 font-mono flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> 25,866 Monitored Nodes Active
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-100 mt-1 flex items-center gap-2">
            CONTROL DOMAIN HEALTH HEATMAP ACROSS MONITORED INFRASTRUCTURE TIERS
          </h2>
          <p className="text-xs text-slate-400">
            Real-time compliance coherence and hardware attestation density across confidential enclaves, HSMs, and vector clusters
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-400 font-mono">
            <span>Filter Threshold:</span>
            <select
              value={filterThreshold}
              onChange={(e) => setFilterThreshold(Number(e.target.value))}
              className="bg-slate-900 text-cyan-400 rounded px-2 py-0.5 border border-slate-700 focus:outline-none"
            >
              <option value={0}>All Levels</option>
              <option value={98.0}>Healthy (≥ 98.0%)</option>
              <option value={96.0}>Attention Needed (&lt; 98.0%)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Heatmap Grid */}
      <div className="p-5 overflow-x-auto">
        <table className="w-full text-xs font-mono border-collapse">
          <thead>
            <tr>
              <th className="text-left p-3 text-[10px] uppercase text-slate-500 bg-slate-950/60 border-b border-slate-800 w-64">
                GIEN Control Domain
              </th>
              {INFRASTRUCTURE_TIERS.map((tier) => (
                <th key={tier.id} className="text-center p-3 text-[10px] uppercase text-slate-400 bg-slate-950/60 border-b border-slate-800 min-w-[120px]">
                  <div className="font-bold text-slate-200">{tier.name}</div>
                  <div className="text-[9px] text-slate-500 font-normal">{tier.nodesCount.toLocaleString()} nodes</div>
                </th>
              ))}
              <th className="text-center p-3 text-[10px] uppercase text-slate-500 bg-slate-950/60 border-b border-slate-800">
                PQC Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {DOMAIN_HEALTH_DATA.map((domain) => (
              <tr key={domain.domainId} className="hover:bg-slate-800/30 transition-colors">
                <td className="p-3">
                  <div className="font-bold text-cyan-400 text-xs">{domain.domainId}</div>
                  <div className="text-[11px] text-slate-300 truncate max-w-xs">{domain.domainName}</div>
                  <div className="text-[9px] text-slate-500 truncate">{domain.activeInvariants}</div>
                </td>
                {INFRASTRUCTURE_TIERS.map((tier) => {
                  const score = domain.healthScores[tier.id] ?? 99.0;
                  return (
                    <td key={tier.id} className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedCell({ domain, tier, score })}
                        className={`w-full py-2 px-1 rounded border text-xs font-bold transition-all cursor-pointer ${getScoreColor(score)}`}
                        title={`Click to view ${domain.domainId} on ${tier.name}`}
                      >
                        {score.toFixed(1)}%
                      </button>
                    </td>
                  );
                })}
                <td className="p-3 text-center">
                  <StatusBadge status={domain.pqcAttestationState} size="sm" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Cell Drill-Down Modal / Drawer */}
      {selectedCell && (
        <div className="p-4 mx-5 mb-5 rounded-xl bg-slate-950 border border-slate-700 flex flex-wrap justify-between items-center gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-cyan-400 font-mono text-xs">{selectedCell.domain.domainId}</span>
              <span className="text-slate-200 text-xs font-semibold">{selectedCell.domain.domainName}</span>
              <span className="text-slate-500 text-xs">•</span>
              <span className="text-slate-300 font-mono text-xs">{selectedCell.tier.name} ({selectedCell.tier.nodesCount} nodes)</span>
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              Observed Attestation Health: <span className="font-bold text-emerald-400">{selectedCell.score.toFixed(2)}%</span> | Invariant: {selectedCell.domain.activeInvariants}
            </div>
          </div>
          <button
            onClick={() => setSelectedCell(null)}
            className="px-3 py-1 rounded bg-slate-800 text-slate-300 hover:text-white text-xs font-mono"
          >
            Close Detail
          </button>
        </div>
      )}
    </div>
  );
};
