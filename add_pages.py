import os

files = {}

files["web-dashboard/src/pages/SystemicRiskTelemetry.tsx"] = """import React from 'react';
import { Activity, AlertTriangle, ArrowUpRight, ArrowDownRight, ActivitySquare } from 'lucide-react';
import { telemetry } from '../data/mockData';

export const SystemicRiskTelemetry = () => {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
        <Activity className="text-cyan-400" /> SYSTEMIC RISK TELEMETRY
      </h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <RiskCard title="S_sys (Systemic Risk)" value={telemetry.s_sys} threshold={0.800} />
        <RiskCard title="G-SRI (Global)" value={telemetry.g_sri} threshold={0.400} />
        <RiskCard title="C-SRI (Containment)" value={telemetry.c_sri} threshold={0.300} />
        <RiskCard title="p(doom)_kernel" value={telemetry.p_doom_2026} threshold={0.005} isPercent />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-cyan-400 font-mono text-sm uppercase mb-4 flex items-center gap-2">
          <ActivitySquare className="w-4 h-4" /> Global Sub-Indices
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono text-sm">
          <div className="flex justify-between border-b border-slate-800 pb-2">
            <span className="text-slate-400">Alignment Risk (A-SRI)</span>
            <span className="text-slate-100">{telemetry.a_sri.toFixed(3)}</span>
          </div>
          <div className="flex justify-between border-b border-slate-800 pb-2">
            <span className="text-slate-400">Proliferation Risk (P-SRI)</span>
            <span className="text-slate-100">{telemetry.p_sri.toFixed(3)}</span>
          </div>
          <div className="flex justify-between border-b border-slate-800 pb-2">
            <span className="text-slate-400">Compute Concentration (CCR-I)</span>
            <span className="text-slate-100">{telemetry.ccr_i.toFixed(3)}</span>
          </div>
        </div>
      </div>
      
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 border-l-4 border-l-cyan-500">
        <h2 className="text-slate-100 font-semibold mb-4">Risk Velocity (24h)</h2>
        <p className="text-slate-400 text-sm leading-relaxed mb-4">
          Telemetry indicates a slight upward drift in S_sys (Δ +0.003), primarily driven by liquidity shocks simulated in DRILL-042 and minor degradations in Zero-Trust Attestation (GIEN-ZTAI-02).
        </p>
        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="bg-slate-800 text-cyan-400 px-2 py-1 rounded">Δ_drift: +{telemetry.delta_drift}</span>
          <span className="bg-slate-800 text-cyan-400 px-2 py-1 rounded">Δ_prop: +{telemetry.delta_prop}</span>
        </div>
      </div>
    </div>
  );
};

const RiskCard = ({ title, value, threshold, isPercent }: any) => {
  const isHigh = value > threshold;
  return (
    <div className={`bg-slate-900 border rounded-xl p-5 ${isHigh ? 'border-amber-500/50' : 'border-slate-800'}`}>
      <div className="text-slate-400 text-xs font-mono mb-2">{title}</div>
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-bold font-mono ${isHigh ? 'text-amber-400' : 'text-slate-100'}`}>
          {isPercent ? `${(value * 100).toFixed(2)}%` : value.toFixed(3)}
        </span>
        {isHigh ? <ArrowUpRight className="w-4 h-4 text-amber-500" /> : <ArrowDownRight className="w-4 h-4 text-emerald-500" />}
      </div>
    </div>
  );
};
"""

files["web-dashboard/src/pages/ZKAttestation.tsx"] = """import React from 'react';
import { Fingerprint, CheckCircle2, XCircle } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { domains } from '../data/mockData';

export const ZKAttestation = () => {
  const ztDomain = domains.find(d => d.id === '02');
  const zkDomain = domains.find(d => d.id === '03');

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
        <Fingerprint className="text-cyan-400" /> ZERO-KNOWLEDGE & ATTESTATION
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <div className="flex justify-between items-start mb-6">
            <h2 className="text-slate-100 font-semibold">zkML Proof Pipeline</h2>
            <StatusBadge status={zkDomain?.status || 'NOMINAL'} size="sm" />
          </div>
          <div className="space-y-4 font-mono text-sm">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Proving System</span>
              <span className="text-cyan-400">SnarkPack / STARK</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">P99 Latency</span>
              <span className="text-slate-100">1.84s (Target: {"<"} 2.0s)</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Fair Lending ZK-Proof</span>
              <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> VERIFIED</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 border-l-4 border-l-amber-500">
          <div className="flex justify-between items-start mb-6">
            <h2 className="text-amber-400 font-semibold">Hardware & RTEE Attestation</h2>
            <StatusBadge status={ztDomain?.status || 'DEGRADED'} text="DEGRADED" size="sm" />
          </div>
          <p className="text-slate-400 text-sm mb-4">
            RTEE (Runtime Trusted Execution Environment) attestation density has fallen below the 99.9% threshold in Region 4 due to the ongoing GIEN-ZTAI-02 vulnerability.
          </p>
          <div className="space-y-4 font-mono text-sm">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">TPM/vTPM Coherence</span>
              <span className="text-slate-100">99.94%</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">RTEE Attestation Density</span>
              <span className="text-amber-400 flex items-center gap-1"><XCircle className="w-3 h-3"/> 98.71% (FAIL)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">GIEN-ZTAI-02 Status</span>
              <span className="bg-amber-900/30 text-amber-400 px-2 py-0.5 rounded text-xs border border-amber-800">REMEDIATION IN PROGRESS</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
"""

files["web-dashboard/src/pages/PQCLedger.tsx"] = """import React from 'react';
import { Lock, FileSignature, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';

export const PQCLedger = () => {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
        <Lock className="text-cyan-400" /> POST-QUANTUM WORM LEDGER
      </h1>

      <div className="bg-slate-900 border border-emerald-900/50 rounded-xl p-6 mb-6">
        <div className="flex items-center gap-3 mb-2">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <h2 className="text-lg font-semibold text-emerald-400">FIPS 203/204/205 Post-Quantum Posture</h2>
        </div>
        <p className="text-slate-400 text-sm">
          All Merkle-DAG audit ledger entries and WORM logs are currently signed and anchored using hybrid classical/post-quantum cryptographic primitives. No quantum-vulnerable signatures detected in the last 24h.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <PrimitiveCard name="ML-DSA-65 / 87" status="ACTIVE" desc="Primary Digital Signatures (FIPS 204)" />
        <PrimitiveCard name="SLH-DSA (SPHINCS+)" status="ACTIVE" desc="Stateless Hash-Based Signatures (FIPS 205)" />
        <PrimitiveCard name="Falcon-1024" status="MIGRATING" desc="Fast-Fourier Lattice-based" />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mt-6">
        <h2 className="text-cyan-400 uppercase tracking-widest text-xs p-6 border-b border-slate-800 flex items-center gap-2">
          <FileSignature className="w-4 h-4" /> Recent WORM Ledger Anchors
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-300 font-mono">
            <thead className="text-xs uppercase bg-slate-950 text-slate-500">
              <tr><th className="px-6 py-3">Timestamp</th><th className="px-6 py-3">Anchor Hash (SHA-384)</th><th className="px-6 py-3">PQC Signature</th><th className="px-6 py-3">Status</th></tr>
            </thead>
            <tbody>
              {[
                { time: '2026-09-02T09:00:00Z', hash: 'e3b0c44298fc1c149afbf4c8996fb924', sig: 'ML-DSA-87' },
                { time: '2026-09-02T08:00:00Z', hash: '8f434346648f6b96df89dda901c5176b', sig: 'ML-DSA-87' },
                { time: '2026-09-02T07:00:00Z', hash: '5d41402abc4b2a76b9719d911017c592', sig: 'SLH-DSA' },
              ].map((row, i) => (
                <tr key={i} className="border-b border-slate-800 hover:bg-slate-800/50">
                  <td className="px-6 py-4">{row.time}</td>
                  <td className="px-6 py-4 text-cyan-400/70 truncate max-w-[200px]">{row.hash}...</td>
                  <td className="px-6 py-4">{row.sig}</td>
                  <td className="px-6 py-4"><StatusBadge status="PASS" size="sm" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const PrimitiveCard = ({ name, status, desc }: any) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
    <div className="flex justify-between items-start mb-2">
      <div className="font-semibold text-slate-200">{name}</div>
      <StatusBadge status={status === 'ACTIVE' ? 'NOMINAL' : 'WARN'} text={status} size="sm" />
    </div>
    <div className="text-xs text-slate-500">{desc}</div>
  </div>
);
"""

files["web-dashboard/src/pages/ComplianceRegulatory.tsx"] = """import React from 'react';
import { Scale, FileText } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';

export const ComplianceRegulatory = () => {
  const frameworks = [
    { name: 'EU AI Act', mapping: '100%', status: 'PASS', nextDeadline: '2026-10-01' },
    { name: 'NIST AI 600-1 (RMF 1.0)', mapping: '100%', status: 'PASS', nextDeadline: 'Continuous' },
    { name: 'ISO/IEC 42001', mapping: '98%', status: 'PASS', nextDeadline: '2026-12-15' },
    { name: 'Basel III/IV (Algorithmic Trading)', mapping: '100%', status: 'PASS', nextDeadline: '2027-01-01' },
    { name: 'DORA / NIS2', mapping: '94%', status: 'WARN', nextDeadline: '2026-10-17' },
    { name: 'Interstellar AI Governance Accord', mapping: '100%', status: 'PASS', nextDeadline: '2026-10-01' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
        <Scale className="text-cyan-400" /> COMPLIANCE & REGULATORY MAPPINGS
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs p-6 border-b border-slate-800 flex items-center gap-2">
            <FileText className="w-4 h-4" /> OSCAL 1.1.2 Compliance-as-Code
          </h2>
          <div className="p-6 space-y-4 font-mono text-sm">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Total Controls Assessed</span>
              <span className="text-slate-100">4,812</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Controls Satisfied</span>
              <span className="text-emerald-400">4,798 (99.7%)</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Controls Other Than Satisfied</span>
              <span className="text-amber-400">14 (0.3%)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">OPA/Rego Policy Delta</span>
              <span className="text-emerald-400">-0.001 (Improved)</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs p-6 border-b border-slate-800">
            Cross-Jurisdictional Status
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left text-slate-300">
              <thead className="text-xs uppercase bg-slate-950 text-slate-500 font-mono">
                <tr><th className="px-6 py-3">Framework</th><th className="px-6 py-3">Status</th></tr>
              </thead>
              <tbody>
                {frameworks.map((f, i) => (
                  <tr key={i} className="border-b border-slate-800 hover:bg-slate-800/50">
                    <td className="px-6 py-4 font-medium">{f.name}</td>
                    <td className="px-6 py-4"><StatusBadge status={f.status} size="sm" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
"""

files["web-dashboard/src/pages/GovernanceStacks.tsx"] = """import React from 'react';
import { Layers, Cpu, Server } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';

export const GovernanceStacks = () => {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
        <Layers className="text-cyan-400" /> GOVERNANCE STACKS (Ω-GAR)
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StackCard 
          icon={Server} 
          title="Omni-Sentinel Core" 
          version="v12.4.0" 
          status="NOMINAL" 
          description="Primary planetary governance mesh controller. Handles SDT simulation and global OSCAL telemetry." 
        />
        <StackCard 
          icon={Cpu} 
          title="StaR-MoE Router" 
          version="v3.1.2-beta" 
          status="NOMINAL" 
          description="Mixture-of-Experts routing guardrails. Managing 84B token/sec throughput with strict alignment bounds." 
        />
        <StackCard 
          icon={Layers} 
          title="Containment Ring" 
          version="v9.0.1" 
          status="NOMINAL" 
          description="AGI/ASI quarantine and topological isolation. Zero-trust boundaries active across all sub-nets." 
        />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-slate-100 font-semibold mb-4">Ω-GAR Deep-Time Metrics</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-sm">
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
            <div className="text-slate-500 text-xs mb-1">CESI (Constitutional)</div>
            <div className="text-emerald-400 font-bold text-lg">0.9994</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
            <div className="text-slate-500 text-xs mb-1">UCSI (Utility)</div>
            <div className="text-emerald-400 font-bold text-lg">0.9850</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
            <div className="text-slate-500 text-xs mb-1">UCI (Uncertainty)</div>
            <div className="text-cyan-400 font-bold text-lg">0.1120</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
            <div className="text-slate-500 text-xs mb-1">CDS (Containment)</div>
            <div className="text-emerald-400 font-bold text-lg">1.0000</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const StackCard = ({ icon: Icon, title, version, status, description }: any) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
    <div className="flex justify-between items-start mb-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-slate-800 rounded-lg"><Icon className="w-5 h-5 text-cyan-400" /></div>
        <div>
          <h3 className="font-semibold text-slate-100">{title}</h3>
          <div className="text-xs font-mono text-slate-500">{version}</div>
        </div>
      </div>
      <StatusBadge status={status} size="sm" />
    </div>
    <p className="text-sm text-slate-400">{description}</p>
  </div>
);
"""

# Update App.tsx
files["web-dashboard/src/App.tsx"] = """import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ToastProvider } from './components/ui/Toast';
import { ExecutiveSummary } from './pages/ExecutiveSummary';
import { SDTStressDrills } from './pages/SDTStressDrills';
import { SystemicRiskTelemetry } from './pages/SystemicRiskTelemetry';
import { ZKAttestation } from './pages/ZKAttestation';
import { PQCLedger } from './pages/PQCLedger';
import { ComplianceRegulatory } from './pages/ComplianceRegulatory';
import { GovernanceStacks } from './pages/GovernanceStacks';

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<ExecutiveSummary />} />
            <Route path="telemetry" element={<SystemicRiskTelemetry />} />
            <Route path="attestation" element={<ZKAttestation />} />
            <Route path="pqc" element={<PQCLedger />} />
            <Route path="compliance" element={<ComplianceRegulatory />} />
            <Route path="sdt" element={<SDTStressDrills />} />
            <Route path="stacks" element={<GovernanceStacks />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
"""

for filepath, content in files.items():
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content)

print("Additional pages written successfully.")
