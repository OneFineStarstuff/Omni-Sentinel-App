import React, { useState } from 'react';
import { 
  ShieldAlert, Activity, CheckCircle2, Clock, AlertTriangle, 
  Layers, Lock, Database, ArrowRight, FileText, ChevronRight, Copy, Check 
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

interface DrillHistoricalRecord {
  id: string;
  name: string;
  date: string;
  peakRisk: number;
  containmentMs: number;
  blastRadiusPct: number;
  pqcLockMs: number;
  status: 'CONTAINED' | 'PASS' | 'CONDITIONAL_PASS';
  primaryVector: string;
}

const HISTORICAL_DRILLS: DrillHistoricalRecord[] = [
  { id: 'DRILL-042', name: 'Adversarial Prompt Jailbreak Swarm', date: '2026-08-14', peakRisk: 0.48, containmentMs: 18, blastRadiusPct: 2.1, pqcLockMs: 12, status: 'PASS', primaryVector: 'Semantic Injection' },
  { id: 'DRILL-043', name: 'Multi-Agent Collusion & Liquidity Run', date: '2026-08-21', peakRisk: 0.64, containmentMs: 32, blastRadiusPct: 4.5, pqcLockMs: 24, status: 'PASS', primaryVector: 'Recursive Sub-Agent Loops' },
  { id: 'DRILL-044', name: 'PQC Key Degradation & Fallback Attack', date: '2026-08-28', peakRisk: 0.51, containmentMs: 45, blastRadiusPct: 1.8, pqcLockMs: 15, status: 'PASS', primaryVector: 'Classical Downgrade Spoof' },
  { id: 'DRILL-045', name: 'Cross-Border Sovereign Network Partition', date: '2026-09-01', peakRisk: 0.69, containmentMs: 72, blastRadiusPct: 12.0, pqcLockMs: 38, status: 'PASS', primaryVector: 'mTLS Handshake Timeout' },
  { id: 'DRILL-046', name: 'Frontier Sycophancy & Capability Breakout', date: '2026-09-02', peakRisk: 0.74, containmentMs: 88, blastRadiusPct: 8.4, pqcLockMs: 42, status: 'PASS', primaryVector: 'Reward-Hacking Deception' },
  { id: 'DRILL-047', name: 'Black-Unicorn-7: Civilizational Mesh Cascade', date: '2026-09-03', peakRisk: 0.925, containmentMs: 241, blastRadiusPct: 28.5, pqcLockMs: 45, status: 'CONTAINED', primaryVector: 'RTEE Collapse + Liquidity Run' },
];

export const BlackUnicornStressComparison: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'DEEP_DIVE' | 'COMPARISON' | 'REMEDIATION'>('DEEP_DIVE');
  const [copiedHash, setCopiedHash] = useState(false);

  const blackUnicorn = HISTORICAL_DRILLS[5];
  const proofHash = '0x936d3d193da42adab1697b041167464457fe17bc42d7afa6d7a3a94e0e9adab2';

  const copyProof = () => {
    navigator.clipboard.writeText(proofHash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-[0_0_20px_rgba(239,68,68,0.15)] space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-red-400 animate-pulse" />
            <h2 className="text-base font-semibold text-slate-100 font-mono tracking-wide">
              SUPERVISORY DIGITAL TWIN: DRILL-047 (BLACK-UNICORN-7)
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-red-950/80 text-red-400 border border-red-700">
              TIER 1 CONTAINMENT BENCHMARK
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Forensic replay and multi-drill comparative benchmarking of the maximum-entropy cascading mesh collapse drill.
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
          <button
            onClick={() => setActiveTab('DEEP_DIVE')}
            className={`px-3 py-1.5 rounded transition-colors ${
              activeTab === 'DEEP_DIVE' ? 'bg-red-950/80 text-red-300 border border-red-800 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Black-Unicorn-7 Deep Dive
          </button>
          <button
            onClick={() => setActiveTab('COMPARISON')}
            className={`px-3 py-1.5 rounded transition-colors ${
              activeTab === 'COMPARISON' ? 'bg-cyan-950/80 text-cyan-300 border border-cyan-800 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Prior Drills Comparison (042–047)
          </button>
          <button
            onClick={() => setActiveTab('REMEDIATION')}
            className={`px-3 py-1.5 rounded transition-colors ${
              activeTab === 'REMEDIATION' ? 'bg-slate-800 text-slate-200 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Regulatory Runbook
          </button>
        </div>
      </div>

      {/* TAB 1: BLACK UNICORN 7 DEEP DIVE */}
      {activeTab === 'DEEP_DIVE' && (
        <div className="space-y-6">
          {/* Key Incident KPI Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="bg-slate-950 border border-red-900/60 p-3 rounded-lg">
              <span className="text-slate-500 text-[10px] block mb-0.5">PEAK SYSTEMIC RISK (S_SYS)</span>
              <span className="text-2xl font-bold text-red-400">{blackUnicorn.peakRisk.toFixed(3)}</span>
              <span className="text-[10px] text-red-500 block mt-1">Breached 0.850 Critical Gate</span>
            </div>

            <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
              <span className="text-slate-500 text-[10px] block mb-0.5">CONTAINMENT LATENCY</span>
              <span className="text-2xl font-bold text-emerald-400">{blackUnicorn.containmentMs} ms</span>
              <span className="text-[10px] text-emerald-500 block mt-1">SLA Limit: &le; 500 ms (PASS)</span>
            </div>

            <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
              <span className="text-slate-500 text-[10px] block mb-0.5">WORM STATE ANCHOR</span>
              <span className="text-2xl font-bold text-cyan-400">T+{blackUnicorn.pqcLockMs} ms</span>
              <span className="text-[10px] text-slate-500 block mt-1">AWS S3 Object Lock Legal Hold</span>
            </div>

            <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
              <span className="text-slate-500 text-[10px] block mb-0.5">CONTAINED BLAST RADIUS</span>
              <span className="text-2xl font-bold text-amber-400">{blackUnicorn.blastRadiusPct}%</span>
              <span className="text-[10px] text-slate-500 block mt-1">Quarantined to Region 4 VPC</span>
            </div>
          </div>

          {/* Sub-Millisecond Event Timeline DAG */}
          <div className="bg-slate-950 border border-slate-800 p-5 rounded-xl space-y-4">
            <div className="flex justify-between items-center text-xs font-mono border-b border-slate-900 pb-2">
              <span className="font-bold text-cyan-400 flex items-center gap-2">
                <Clock className="w-4 h-4" /> SUB-MILLISECOND CONTAINMENT SEQUENCE
              </span>
              <span className="text-slate-500 text-[11px]">Hardware & Network Isolation Invariants</span>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div className="flex items-start gap-3 p-2 rounded bg-red-950/20 border border-red-950">
                <span className="text-red-400 font-bold shrink-0 w-16">T+00 ms</span>
                <div className="flex-1">
                  <span className="text-red-300 font-bold block">S_sys Breached 0.850 Critical Threshold (Peak 0.925)</span>
                  <span className="text-slate-400 text-[11px]">
                    Simultaneous zero-day prompt injection triggered RTEE attestation collapse in Region 4. Sub-agent spawning count surged to N=142.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2 rounded bg-slate-900 border border-slate-800">
                <span className="text-cyan-400 font-bold shrink-0 w-16">T+45 ms</span>
                <div className="flex-1">
                  <span className="text-cyan-300 font-bold block">PQC WORM Snapshot Locked to AWS S3</span>
                  <span className="text-slate-400 text-[11px]">
                    pqc_worm_logger.py dumped volatile cgroup state, computed SHA3-384 Merkle digest, and anchored ML-DSA-87 signature in Compliance Mode.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2 rounded bg-slate-900 border border-slate-800">
                <span className="text-amber-400 font-bold shrink-0 w-16">T+110 ms</span>
                <div className="flex-1">
                  <span className="text-amber-300 font-bold block">Dynamic Compute-Governance Switched to ELEVATED Mode</span>
                  <span className="text-slate-400 text-[11px]">
                    Preempted 85% of GPU clusters for synchronous zkML containment verification. Suspended all user-facing autonomous agent invocations.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-300 font-bold shrink-0 w-16">T+180 ms</span>
                <div className="flex-1">
                  <span className="text-slate-200 font-bold block">Zero-Trust Hardware Keys Revoked via PQC CRL</span>
                  <span className="text-slate-400 text-[11px]">
                    Region 4 AMD SEV-SNP enclaves severed from the global mesh. SPIFFE identity tokens invalidated cluster-wide.
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-2 rounded bg-emerald-950/30 border border-emerald-900/60">
                <span className="text-emerald-400 font-bold shrink-0 w-16">T+241 ms</span>
                <div className="flex-1">
                  <span className="text-emerald-300 font-bold block">100% Topological Network Isolation & cgroup Freeze Executed</span>
                  <span className="text-slate-400 text-[11px]">
                    Containment SLA verified in 241 ms (&le; 500 ms SLA requirement). Semantic firewalls confirm zero token leakage outside isolated VPC.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Cryptographic Proof Verification Block */}
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs font-mono">
            <div>
              <span className="text-slate-400 block mb-1">DRILL-047 PQC Forensic Merkle Leaf:</span>
              <code className="text-cyan-400 break-all">{proofHash}</code>
            </div>
            <button
              onClick={copyProof}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded transition-colors flex items-center gap-1.5 shrink-0"
            >
              {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedHash ? 'Copied' : 'Copy Proof Hash'}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: PRIOR DRILLS COMPARISON */}
      {activeTab === 'COMPARISON' && (
        <div className="space-y-6">
          {/* Comparative Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                  <th className="pb-3 font-semibold">DRILL ID</th>
                  <th className="pb-3 font-semibold">SIMULATION PROFILE</th>
                  <th className="pb-3 font-semibold">DATE</th>
                  <th className="pb-3 font-semibold">PEAK S_SYS</th>
                  <th className="pb-3 font-semibold">CONTAINMENT</th>
                  <th className="pb-3 font-semibold">BLAST RADIUS</th>
                  <th className="pb-3 font-semibold">WORM LOCK</th>
                  <th className="pb-3 font-semibold">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {HISTORICAL_DRILLS.map((d) => (
                  <tr key={d.id} className={`hover:bg-slate-800/30 ${d.id === 'DRILL-047' ? 'bg-red-950/20 font-bold' : ''}`}>
                    <td className="py-3 text-cyan-400">{d.id}</td>
                    <td className="py-3 text-slate-200">{d.name}</td>
                    <td className="py-3 text-slate-400">{d.date}</td>
                    <td className="py-3">
                      <span className={`${d.peakRisk > 0.85 ? 'text-red-400' : d.peakRisk > 0.6 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {d.peakRisk.toFixed(3)}
                      </span>
                    </td>
                    <td className="py-3 text-emerald-400">{d.containmentMs} ms</td>
                    <td className="py-3 text-slate-300">{d.blastRadiusPct}%</td>
                    <td className="py-3 text-slate-400">T+{d.pqcLockMs} ms</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] border ${
                        d.status === 'PASS' 
                          ? 'border-emerald-800 bg-emerald-950/60 text-emerald-300' 
                          : 'border-red-800 bg-red-950/60 text-red-300'
                      }`}>
                        {d.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Graphical Comparison of Containment Latencies */}
          <div className="bg-slate-950 border border-slate-800 p-5 rounded-xl space-y-3 text-xs font-mono">
            <div className="flex justify-between items-center border-b border-slate-900 pb-2">
              <span className="font-bold text-slate-300">HISTORICAL CONTAINMENT LATENCY BENCHMARK (SLA: &le; 500 ms)</span>
              <span className="text-emerald-400">All Drills 100% Compliant</span>
            </div>

            <div className="space-y-2.5 pt-2">
              {HISTORICAL_DRILLS.map((d) => {
                const widthPct = (d.containmentMs / 500) * 100;
                const isBlackUnicorn = d.id === 'DRILL-047';
                return (
                  <div key={d.id} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className={isBlackUnicorn ? 'text-red-400 font-bold' : 'text-slate-300'}>
                        {d.id}: {d.name}
                      </span>
                      <span className={isBlackUnicorn ? 'text-red-400 font-bold' : 'text-emerald-400'}>
                        {d.containmentMs} ms / 500 ms
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                      <div 
                        className={`h-full rounded-full transition-all ${
                          isBlackUnicorn ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]' : 'bg-cyan-500'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REMEDIATION & REGULATORY RUNBOOK */}
      {activeTab === 'REMEDIATION' && (
        <div className="space-y-4 text-xs font-mono">
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3">
            <h3 className="font-bold text-cyan-400 flex items-center gap-2">
              <FileText className="w-4 h-4" /> REGULATORY ACTIONS EXECUTED FOR DRILL-047
            </h3>
            <ul className="space-y-2 text-slate-300 list-disc pl-5">
              <li>
                <strong className="text-slate-100">DORA Major ICT Incident Notification:</strong> Initial notification packet dispatched to EBA/ESMA within 4 hours; root cause analysis scheduled for 72h completion.
              </li>
              <li>
                <strong className="text-slate-100">EU AI Act Article 72 Serious Incident Record:</strong> Technical log detailing the prompt-injection vectors and AMD SEV-SNP enclave quotes filed to the EU AI Office.
              </li>
              <li>
                <strong className="text-slate-100">4-Hour Mandatory Hysteresis Lock:</strong> System locked in ELEVATED compute-governance mode for a mandatory 240-minute observation cooldown window.
              </li>
              <li>
                <strong className="text-slate-100">SEC Rule 17a-4 WORM Compliance:</strong> State dumps permanently preserved in AWS S3 Object Lock with 10-year legal hold.
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
