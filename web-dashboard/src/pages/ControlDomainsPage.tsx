import React, { useState } from 'react';
import {
  Layers,
  ShieldCheck,
  AlertTriangle,
  Cpu,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Terminal,
  Activity,
  Lock,
} from 'lucide-react';
import { GIEN_CONTROL_DOMAINS, ControlDomainSpec } from '../data/gienDossierData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ProgressBar, SparklineChart } from '../components/gien/GienComponents';
import { GIENForceGraph } from '../components/analytics/GIENForceGraph';
import { ComplianceHeatmap } from '../components/compliance/ComplianceHeatmap';

export const ControlDomainsPage: React.FC = () => {
  const [expandedDomain, setExpandedDomain] = useState<string | null>('02');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filteredDomains = GIEN_CONTROL_DOMAINS.filter((d) =>
    statusFilter === 'ALL' ? true : d.status === statusFilter
  );

  const ztaiTimeline = [
    {
      time: '2026-10-06 14:22 UTC',
      stage: 'DETECTED',
      detail: 'Timing side-channel detected in ML-KEM-1024 decapsulation on RTEE-SGX-01..12',
      status: 'ELEVATED',
    },
    {
      time: '2026-10-06 14:23 UTC',
      stage: 'CONTAINED',
      detail: 'Automated microsegmentation isolated 12 SGX nodes; key rotation triggered',
      status: 'SAFEGUARD',
    },
    {
      time: '2026-10-06 14:38 UTC',
      stage: 'PATCHED',
      detail: 'Constant-time Montgomery multiplication & blinding mask hot-patched',
      status: 'NOMINAL',
    },
    {
      time: '2026-10-06 14:41 UTC',
      stage: 'VERIFIED',
      detail: 'Dudect timing invariance t-stat = 0.42 (< 4.5 ceiling); zk-SNARK proof verified',
      status: 'VERIFIED',
    },
    {
      time: '2026-10-06 15:00 UTC',
      stage: 'CLOSED',
      detail: 'Anchored to Post-Quantum WORM Ledger Block #18,492,041',
      status: 'COMPLIANT',
    },
  ];

  const moeDomains = [
    { id: 'EXP-D1', name: 'Financial & Prudential Reasoning (G-SIFI)', experts: 16, utilization: 79.4, loadBalance: 0.992 },
    { id: 'EXP-D2', name: 'Cryptographic & PQC Protocol Verification', experts: 16, utilization: 81.2, loadBalance: 0.995 },
    { id: 'EXP-D3', name: 'Cross-Jurisdictional Legal & Treaty Synthesis', experts: 16, utilization: 77.8, loadBalance: 0.989 },
    { id: 'EXP-D4', name: 'OSCAL 1.1.2 & OPA-Rego Policy Compilation', experts: 16, utilization: 76.5, loadBalance: 0.991 },
    { id: 'EXP-D5', name: 'Autonomous Agent Alignment & Drift Diagnostics', experts: 16, utilization: 80.1, loadBalance: 0.994 },
    { id: 'EXP-D6', name: 'Systemic Contagion & Digital Twin Simulation', experts: 16, utilization: 78.9, loadBalance: 0.990 },
    { id: 'EXP-D7', name: 'RAG Provenance & Vector Hallucination Gating', experts: 16, utilization: 77.2, loadBalance: 0.988 },
    { id: 'EXP-D8', name: 'Constitutional Invariant & TLA+ Formal Proofs', experts: 16, utilization: 76.1, loadBalance: 0.991 },
  ];

  const entropyTrend = [6.89, 6.9, 6.91, 6.91, 6.92, 6.92, 6.91, 6.92, 6.92, 6.92];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-100 flex items-center gap-3 font-mono">
            <Layers className="text-indigo-400" />
            GIEN CONTROL DOMAINS 01–10 &amp; REMEDIATION ARCHITECTURE
          </h1>
          <p className="text-xs font-mono text-gray-400 mt-1">
            Interactive D3.js dependency topology, GIEN-01 through GIEN-10 OSCAL/OPA-Rego mappings, GIEN-ZTAI-02 vulnerability remediation, and StaR-MoE 128-expert routing stabilization.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs">
          {['ALL', 'VERIFIED', 'NOMINAL', 'ELEVATED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded border transition-colors ${
                statusFilter === st
                  ? 'bg-indigo-950/80 text-indigo-300 border-indigo-500 font-bold'
                  : 'bg-gray-900 text-gray-400 border-gray-800 hover:text-gray-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive D3.js Force-Directed Dependency Graph */}
      <GIENForceGraph />

      {/* 10 GIEN Control Domains x Jurisdiction Compliance Density & Risk Exposure Heatmap */}
      <ComplianceHeatmap />

      {/* 10 GIEN Control Domains Grid with Expandable Accordions */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
            GIEN Control Domains (GIEN-01 — GIEN-10) • 290/292 Active Controls (99.3%)
          </h2>
          <span className="text-xs font-mono text-gray-400">
            Click any domain card to inspect OSCAL mappings &amp; OPA-Rego rules
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredDomains.map((dom: ControlDomainSpec) => {
            const isExpanded = expandedDomain === dom.id;
            const totalControls = dom.activeControls + dom.openFindings;
            const driftDisplay =
              dom.openFindings === 0 ? '0.000' : `+${(dom.openFindings * 0.012).toFixed(3)}`;
            const opaRulePreview = `package gien.controls.${dom.code
              .toLowerCase()
              .replace('-', '_')}`;

            return (
              <div
                key={dom.id}
                className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-3 transition-colors hover:border-gray-700"
              >
                <div
                  className="flex items-start justify-between gap-3 cursor-pointer"
                  onClick={() => setExpandedDomain(isExpanded ? null : dom.id)}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-indigo-400">
                        {dom.code}
                      </span>
                      <StatusBadge status={dom.status} size="sm" />
                      <span className="text-[11px] font-mono text-gray-400">
                        {dom.activeControls}/{totalControls} controls
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-gray-100 mt-1">{dom.name}</h3>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-lg font-bold text-emerald-400">
                      {dom.complianceScore}%
                    </div>
                    <div className="text-[10px] text-gray-400 flex items-center justify-end gap-1">
                      Drift: {driftDisplay}
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 text-indigo-400" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                      )}
                    </div>
                  </div>
                </div>

                <ProgressBar
                  value={dom.complianceScore}
                  colorClass={dom.complianceScore >= 98 ? 'bg-emerald-500' : 'bg-indigo-500'}
                />

                <p className="text-xs text-gray-300 leading-relaxed">{dom.description}</p>

                {isExpanded && (
                  <div className="pt-3 border-t border-gray-800 space-y-3 text-xs font-mono">
                    <div>
                      <span className="text-gray-400 block mb-1">Sub-Controls Enforced:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {dom.subControls.map((sc) => (
                          <span
                            key={sc.id}
                            className={`px-2 py-0.5 rounded bg-gray-950 border text-[11px] ${
                              sc.status === 'COMPLIANT'
                                ? 'border-gray-800 text-gray-200'
                                : 'border-amber-800/70 text-amber-300'
                            }`}
                          >
                            {sc.id}: {sc.title} ({sc.status})
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-gray-950 p-3 rounded border border-gray-800">
                      <div>
                        <span className="text-gray-500 block text-[10px]">OSCAL 1.1.2 MAPPINGS</span>
                        <span className="text-indigo-300">{dom.oscalControlId}</span>
                      </div>
                      <div>
                        <span className="text-gray-500 block text-[10px]">VERIFICATION METHOD</span>
                        <span className="text-emerald-300">Continuous RTEE / OPA-Rego Gate</span>
                      </div>
                    </div>

                    <div className="bg-gray-950 p-3 rounded border border-gray-800">
                      <span className="text-gray-500 block text-[10px] mb-1">
                        OPA-REGO POLICY RULE (OPEN FINDINGS: {dom.openFindings})
                      </span>
                      <code className="text-[11px] text-cyan-300 break-all">{opaRulePreview}</code>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* GIEN-ZTAI-02 Vulnerability Remediation Detail Panel */}
      <div className="bg-gray-900 border border-indigo-500/40 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-gray-100">
                GIEN-ZTAI-02 Vulnerability Remediation Detail Panel (CVE-GIEN-2026-0042)
              </h2>
            </div>
            <p className="text-xs font-mono text-gray-400 mt-0.5">
              Zero-Trust AI Inference Pipeline Timing Side-Channel in Post-Quantum Key Encapsulation (ML-KEM-1024)
            </p>
          </div>
          <StatusBadge status="COMPLIANT" text="REMEDIATED & VERIFIED (MTTR: 16m)" />
        </div>

        {/* Status Timeline */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {ztaiTimeline.map((item, idx) => (
            <div
              key={item.stage}
              className="bg-gray-950 border border-gray-800 rounded-lg p-3 relative font-mono text-xs"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-indigo-400 font-bold">
                  0{idx + 1}. {item.stage}
                </span>
                <StatusBadge status={item.status} size="sm" />
              </div>
              <div className="text-[10px] text-gray-500 mb-1.5">{item.time}</div>
              <p className="text-[11px] text-gray-300 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs font-mono">
          <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
            <div className="text-amber-400 font-bold uppercase">Root Cause Analysis</div>
            <p className="text-gray-300 leading-relaxed">
              Variable-time polynomial decompression routine in <code className="text-indigo-300">liboqs-gien v3.1.0</code> leaked 3.2 bits of entropy per 10,000 decapsulation operations under L1-D cache contention on SGX enclaves.
            </p>
          </div>
          <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
            <div className="text-emerald-400 font-bold uppercase">Remediation &amp; Affected Nodes</div>
            <p className="text-gray-300 leading-relaxed">
              Patched to <code className="text-emerald-300">liboqs-gien v3.1.2-ct</code> with constant-time Montgomery multiplication and hardware cache-line flushing across <span className="text-gray-100 font-bold">RTEE-SGX-01 through RTEE-SGX-12</span> (Zero data exfiltration).
            </p>
          </div>
          <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
            <div className="text-indigo-400 font-bold uppercase">Cryptographic Verification Proof</div>
            <p className="text-gray-300 leading-relaxed">
              zk-SNARK Proof Hash:{' '}
              <code className="text-cyan-300 break-all">0x9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e</code>
              <br />
              Dudect t-statistic: <span className="text-emerald-400 font-bold">0.42</span> (Threshold &lt; 4.5) • WORM Block <span className="text-indigo-300">#18,492,041</span>.
            </p>
          </div>
        </div>
      </div>

      {/* StaR-MoE Routing Stabilization Detail Panel */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-400" />
              <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-gray-100">
                StaR-MoE (Stabilized Routing Mixture-of-Experts) Architecture &amp; Load Telemetry
              </h2>
            </div>
            <p className="text-xs font-mono text-gray-400 mt-0.5">
              128 Total Experts across 8 Specialized Governance Domains • Active Routing: Top-4 Gating with Auxiliary Load-Balancing Loss
            </p>
          </div>
          <StatusBadge status="NOMINAL" text="0 COLLAPSE EVENTS • 99.1% STABILITY" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* 8 Domain Load Distribution Bars */}
          <div className="lg:col-span-2 bg-gray-950 border border-gray-800 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-gray-200 font-bold uppercase">
                Expert Load Distribution Across 8 Domains (16 Experts / Domain)
              </span>
              <span className="text-emerald-400">Mean Utilization: 78.4% ± 3.1%</span>
            </div>
            <div className="space-y-2.5">
              {moeDomains.map((d) => (
                <div key={d.id} className="space-y-1 font-mono text-xs">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-gray-300">
                      <span className="text-indigo-400 font-bold">{d.id}</span> — {d.name}
                    </span>
                    <span className="text-emerald-400">
                      {d.utilization}% util • LB={d.loadBalance}
                    </span>
                  </div>
                  <ProgressBar value={d.utilization} colorClass="bg-indigo-500" />
                </div>
              ))}
            </div>
          </div>

          {/* Stabilization Parameters & Routing Entropy */}
          <div className="bg-gray-950 border border-gray-800 rounded-lg p-4 flex flex-col justify-between space-y-4 font-mono text-xs">
            <div className="space-y-2">
              <div className="text-indigo-400 font-bold uppercase">
                StaR-MoE Stabilization Algorithm Parameters
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="bg-gray-900 p-2.5 rounded border border-gray-800">
                  <div className="text-[10px] text-gray-500">GATING TEMP (τ)</div>
                  <div className="text-sm font-bold text-gray-100">0.070</div>
                </div>
                <div className="bg-gray-900 p-2.5 rounded border border-gray-800">
                  <div className="text-[10px] text-gray-500">TOP-K ROUTING</div>
                  <div className="text-sm font-bold text-emerald-400">k = 4 / 128</div>
                </div>
                <div className="bg-gray-900 p-2.5 rounded border border-gray-800">
                  <div className="text-[10px] text-gray-500">CAPACITY FACTOR</div>
                  <div className="text-sm font-bold text-gray-100">1.25x</div>
                </div>
                <div className="bg-gray-900 p-2.5 rounded border border-gray-800">
                  <div className="text-[10px] text-gray-500">AUX LOSS (α / z-loss)</div>
                  <div className="text-sm font-bold text-indigo-300">0.01 / 0.001</div>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-gray-800 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-400 text-[11px]">24h Routing Entropy H(R)</span>
                <span className="text-emerald-400 font-bold">6.92 / 7.00 bits</span>
              </div>
              <SparklineChart data={entropyTrend} width={240} height={44} color="#6366f1" />
              <div className="text-[11px] text-gray-400">
                Load Balance Coefficient: <span className="text-gray-100 font-bold">0.991</span> (Target &gt; 0.95) • Routing Latency: <span className="text-emerald-400 font-bold">0.34 ms</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
