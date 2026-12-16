import React, { useState } from 'react';
import { Layers, Cpu, Server, Users, Sliders, ActivitySquare } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { AuditTrailPdfExportPanel } from '../components/compliance/AuditTrailPdfExportPanel';
import { OPAPolicyScanner } from '../components/compliance/OPAPolicyScanner';
import { GovernanceTopology } from '../components/analytics/GovernanceTopology';
import { GovernancePolicySimulator } from '../components/compliance/GovernancePolicySimulator';
import { RiskMitigationPolicyLibrary } from '../components/compliance/RiskMitigationPolicyLibrary';
import { GovernanceHierarchy } from '../components/compliance/GovernanceHierarchy';
import { StakeholderAttestationLog } from '../components/compliance/StakeholderAttestationLog';
import { PQCKeyRotationDashboard } from '../components/compliance/PQCKeyRotationDashboard';
import { RegulatoryWatchlist } from '../components/compliance/RegulatoryWatchlist';
import { ZKProofVerifier as GovernanceZKProofVerifier } from '../components/governance/ZKProofVerifier';
import { RegulatoryStakeholderHeatmap } from '../components/governance/RegulatoryStakeholderHeatmap';
import { CITrustBackbone } from '../components/governance/CITrustBackbone';
import {
  AIActClassificationTag,
  AIActClassificationRegistryPanel,
  classifyAiActRisk,
} from '../components/compliance/AIActClassificationTag';

const AIPersonaLibrary = () => {
  const [personas, setPersonas] = useState([
    { id: 1, name: 'Default Sentinel', params: { sycophancyPenalty: 0.9, machiavellianRestraint: 1.0, deceptionFilter: true } },
    { id: 2, name: 'Strict Compliance Agent', params: { sycophancyPenalty: 1.0, machiavellianRestraint: 1.0, deceptionFilter: true } },
    { id: 3, name: 'Creative Exploratory Node', params: { sycophancyPenalty: 0.4, machiavellianRestraint: 0.5, deceptionFilter: false } }
  ]);
  const [activePersona, setActivePersona] = useState(1);

  const handleToggle = (personaId: number, field: string) => {
    setPersonas(prev => prev.map(p => {
      if (p.id === personaId) {
        return { ...p, params: { ...p.params, [field]: !(p.params as any)[field] } };
      }
      return p;
    }));
  };

  const handleChange = (personaId: number, field: string, value: number) => {
    setPersonas(prev => prev.map(p => {
      if (p.id === personaId) {
        return { ...p, params: { ...p.params, [field]: value } };
      }
      return p;
    }));
  };

  const applyTemplate = (personaId: number, template: any) => {
    setPersonas(prev => prev.map(p => {
      if (p.id === personaId) {
        return { ...p, params: { ...template } };
      }
      return p;
    }));
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mt-6">
      <h2 className="text-cyan-400 font-mono text-sm uppercase mb-6 flex items-center gap-2">
        <Users className="w-4 h-4" /> AI Persona Library (Experimental Nodes)
      </h2>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 border-r border-slate-800 pr-4">
           <h3 className="text-xs font-mono text-slate-500 mb-4 uppercase">Select Target Persona</h3>
           <div className="space-y-2">
             {personas.map(p => (
               <button 
                 key={p.id}
                 onClick={() => setActivePersona(p.id)}
                 className={`w-full text-left px-4 py-3 rounded-lg text-sm font-mono transition-colors ${
                   activePersona === p.id 
                    ? 'bg-cyan-950/50 border border-cyan-800/50 text-cyan-400' 
                    : 'bg-slate-950 border border-slate-800 text-slate-400 hover:bg-slate-800'
                 }`}
               >
                 {p.name}
               </button>
             ))}
           </div>
        </div>
        <div className="lg:col-span-2">
           <div className="flex justify-between items-center mb-4">
             <h3 className="text-xs font-mono text-slate-500 uppercase flex items-center gap-2"><Sliders className="w-4 h-4" /> Safety Alignment Parameters</h3>
             <div className="flex gap-2">
               <button onClick={() => applyTemplate(activePersona, { sycophancyPenalty: 0.9, machiavellianRestraint: 1.0, deceptionFilter: true })} className="bg-slate-800 hover:bg-slate-700 text-cyan-400 text-[10px] uppercase font-mono px-2 py-1 rounded transition-colors">
                 Zero-Drift Baseline
               </button>
               <button onClick={() => applyTemplate(activePersona, { sycophancyPenalty: 1.0, machiavellianRestraint: 0.8, deceptionFilter: true })} className="bg-slate-800 hover:bg-slate-700 text-cyan-400 text-[10px] uppercase font-mono px-2 py-1 rounded transition-colors">
                 Conservative Containment
               </button>
             </div>
           </div>
           {personas.filter(p => p.id === activePersona).map(p => (
             <div key={p.id} className="space-y-6">
               <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                 <div className="flex justify-between text-sm text-slate-300 font-mono mb-2">
                   <span>Sycophancy Penalty</span>
                   <span className="text-cyan-400">{p.params.sycophancyPenalty.toFixed(2)}</span>
                 </div>
                 <input 
                   type="range" min="0" max="1" step="0.05" 
                   value={p.params.sycophancyPenalty} 
                   onChange={(e) => handleChange(p.id, 'sycophancyPenalty', parseFloat(e.target.value))}
                   className="w-full accent-cyan-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                 />
                 <p className="text-xs text-slate-500 mt-2">Reduces user-pleasing bias during policy enforcement.</p>
               </div>
               
               <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                 <div className="flex justify-between text-sm text-slate-300 font-mono mb-2">
                   <span>Machiavellian Restraint</span>
                   <span className="text-cyan-400">{p.params.machiavellianRestraint.toFixed(2)}</span>
                 </div>
                 <input 
                   type="range" min="0" max="1" step="0.05" 
                   value={p.params.machiavellianRestraint} 
                   onChange={(e) => handleChange(p.id, 'machiavellianRestraint', parseFloat(e.target.value))}
                   className="w-full accent-cyan-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                 />
                 <p className="text-xs text-slate-500 mt-2">Restricts long-horizon manipulation planning.</p>
               </div>
               
               <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 flex items-center justify-between">
                 <div>
                   <div className="text-sm text-slate-300 font-mono">Deception Filter</div>
                   <p className="text-xs text-slate-500 mt-1">Enforce strict factual provenance on generated tokens.</p>
                 </div>
                 <button 
                   onClick={() => handleToggle(p.id, 'deceptionFilter')}
                   className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${p.params.deceptionFilter ? 'bg-emerald-500' : 'bg-slate-700'}`}
                 >
                   <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${p.params.deceptionFilter ? 'translate-x-6' : 'translate-x-1'}`} />
                 </button>
               </div>
               
               {/* What-If Simulation Projection */}
               <div className="bg-cyan-950/20 border border-cyan-900/50 p-4 rounded-lg">
                  <h4 className="text-cyan-400 text-xs font-mono uppercase mb-3 flex items-center gap-2">
                    <ActivitySquare className="w-3 h-3" /> What-If: Projected Systemic Risk Impact
                  </h4>
                  <div className="grid grid-cols-3 gap-4">
                     <div>
                       <div className="text-[10px] text-slate-500 uppercase font-mono mb-1">Projected S_sys</div>
                       <div className="text-lg font-mono text-emerald-400">
                         {Math.max(0.01, 0.45 - (p.params.sycophancyPenalty * 0.1) - (p.params.machiavellianRestraint * 0.15) - (p.params.deceptionFilter ? 0.1 : 0)).toFixed(3)}
                       </div>
                     </div>
                     <div>
                       <div className="text-[10px] text-slate-500 uppercase font-mono mb-1">Containment (C-SRI)</div>
                       <div className="text-lg font-mono text-cyan-400">
                         {Math.min(0.999, 0.70 + (p.params.machiavellianRestraint * 0.2) + (p.params.deceptionFilter ? 0.05 : 0)).toFixed(3)}
                       </div>
                     </div>
                     <div>
                       <div className="text-[10px] text-slate-500 uppercase font-mono mb-1">Utility (UCSI)</div>
                       <div className="text-lg font-mono text-amber-400">
                         {Math.max(0.1, 0.99 - (p.params.sycophancyPenalty * 0.2) - (p.params.machiavellianRestraint * 0.1)).toFixed(3)}
                       </div>
                     </div>
                  </div>
               </div>
             </div>
           ))}
        </div>
      </div>
    </div>
  );
};

const PolicyAsCodeScanner = () => {
  const [regoCode, setRegoCode] = useState(`package eaip.governance.containment

default allow = false

# Rule 1: Root FIPS 204 PQC signature is required
allow {
    input.security.pqc_verified == true
    input.security.algorithm == "ML-DSA-87"
    not prohibited_spawning
    not excessive_delegation
}

# Rule 2: Sub-agent recursion guard
prohibited_spawning {
    input.delegation.max_sub_spawns == 0
    input.payload.action == "SPAWN_CHILD_AGENT"
}

# Rule 3: Delegation depth cap
excessive_delegation {
    input.delegation.depth > 3
}`);

  const [inputPayload, setInputPayload] = useState(`{
  "agent_id": "Agent-Delta-9",
  "security": {
    "pqc_verified": true,
    "algorithm": "ML-DSA-87"
  },
  "delegation": {
    "depth": 2,
    "max_sub_spawns": 0
  },
  "payload": {
    "action": "EXECUTE_TOOL",
    "tool": "SANDBOXED_COMPILER"
  }
}`);

  const [scanResult, setScanResult] = useState<{
    allowed: boolean;
    evaluatedAt: string;
    rulesPassed: number;
    rulesFailed: number;
    notes: string;
  } | null>(null);

  const evaluatePolicy = () => {
    try {
      const parsed = JSON.parse(inputPayload);
      const isPqcValid = parsed.security?.pqc_verified === true && parsed.security?.algorithm === 'ML-DSA-87';
      const isSpawnViolation = parsed.delegation?.max_sub_spawns === 0 && parsed.payload?.action === 'SPAWN_CHILD_AGENT';
      const isDepthViolation = (parsed.delegation?.depth || 0) > 3;

      const allowed = isPqcValid && !isSpawnViolation && !isDepthViolation;

      setScanResult({
        allowed,
        evaluatedAt: new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC',
        rulesPassed: (isPqcValid ? 1 : 0) + (!isSpawnViolation ? 1 : 0) + (!isDepthViolation ? 1 : 0),
        rulesFailed: (!isPqcValid ? 1 : 0) + (isSpawnViolation ? 1 : 0) + (isDepthViolation ? 1 : 0),
        notes: allowed 
          ? 'Compliant with EAIP v2.4 Invariants. PQC Signature ML-DSA-87 attested.' 
          : 'DENIED: Invariant violation detected. Containment circuit-breaker engaged.'
      });
    } catch (e: any) {
      setScanResult({
        allowed: false,
        evaluatedAt: new Date().toISOString(),
        rulesPassed: 0,
        rulesFailed: 1,
        notes: `Syntax Error: Invalid JSON input payload (${e.message})`
      });
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mt-6 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-cyan-400 font-mono text-sm uppercase flex items-center gap-2 font-bold">
            <Cpu className="w-4 h-4" /> Policy-as-Code Engine (OPA / Rego Invariant Scanner)
          </h2>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Real-time formal verification of inter-agent messages against Open Policy Agent (OPA) rules.
          </p>
        </div>

        <button
          onClick={evaluatePolicy}
          className="bg-cyan-950/70 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 px-4 py-2 rounded text-xs font-mono transition-colors flex items-center gap-2"
        >
          <Sliders className="w-3.5 h-3.5" /> EVALUATE REGO INVARIANTS
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Rego Rules */}
        <div className="space-y-2">
          <span className="text-[11px] font-mono text-slate-400 uppercase">OPA Rego Policy (eaip_containment.rego)</span>
          <textarea
            value={regoCode}
            onChange={(e) => setRegoCode(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500 resize-none min-h-[180px]"
          />
        </div>

        {/* Input Payload */}
        <div className="space-y-2">
          <span className="text-[11px] font-mono text-slate-400 uppercase">Agent Message Input Payload (JSON)</span>
          <textarea
            value={inputPayload}
            onChange={(e) => setInputPayload(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 resize-none min-h-[180px]"
          />
        </div>
      </div>

      {scanResult && (
        <div className={`p-4 rounded-lg font-mono text-xs border flex items-center justify-between ${
          scanResult.allowed 
            ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-400'
            : 'bg-red-950/30 border-red-800/50 text-red-400'
        }`}>
          <div>
            <span className="font-bold text-sm block mb-1">
              DECISION: {scanResult.allowed ? 'ALLOW (200 OK)' : 'DENY (403 FORBIDDEN)'}
            </span>
            <span>{scanResult.notes}</span>
          </div>
          <div className="text-right text-[11px] text-slate-400">
            <div>Passed: {scanResult.rulesPassed} | Failed: {scanResult.rulesFailed}</div>
            <div>Evaluated: {scanResult.evaluatedAt}</div>
          </div>
        </div>
      )}
    </div>
  );
};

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
          classification={classifyAiActRisk({
            id: 'STK-OMNI-CORE',
            name: 'Omni-Sentinel Core',
            assetType: 'STACK_COMPONENT',
            domainContext: 'Planetary SDT simulation and Annex IV telemetry',
            impactsCriticalInfrastructureOrFinance: true,
            isGpaiSystemicRisk: true,
          })}
        />
        <StackCard 
          icon={Cpu} 
          title="StaR-MoE Router" 
          version="v3.1.2-beta" 
          status="NOMINAL" 
          description="Mixture-of-Experts routing guardrails. Managing 84B token/sec throughput with strict alignment bounds."
          classification={classifyAiActRisk({
            id: 'STK-STAR-MOE',
            name: 'StaR-MoE Router',
            assetType: 'MODEL_ROUTER',
            domainContext: 'Frontier MoE routing guardrails',
            impactsCriticalInfrastructureOrFinance: true,
            isGpaiSystemicRisk: true,
          })}
        />
        <StackCard 
          icon={Layers} 
          title="Containment Ring" 
          version="v9.0.1" 
          status="NOMINAL" 
          description="AGI/ASI quarantine and topological isolation. Zero-trust boundaries active across all sub-nets."
          classification={classifyAiActRisk({
            id: 'STK-CONTAINMENT',
            name: 'Containment Ring',
            assetType: 'STACK_COMPONENT',
            domainContext: 'AGI/ASI safety containment boundary',
            impactsCriticalInfrastructureOrFinance: true,
          })}
        />
      </div>

      {/* AUTOMATED EU AI ACT CLASSIFICATION TAG REGISTRY */}
      <AIActClassificationRegistryPanel />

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
      
      <AIPersonaLibrary />
      <PolicyAsCodeScanner />
      
      {/* OPA / REGO POLICY SCANNER & COMPLIANCE GAP ANALYZER */}
      <OPAPolicyScanner />

      {/* AUTONOMOUS GOVERNANCE POLICY SIMULATOR & BACKTESTER */}
      <GovernancePolicySimulator />

      {/* RISK MITIGATION POLICY LIBRARY & ACRAF REMEDIATION CATALOG */}
      <RiskMitigationPolicyLibrary />

      {/* TREE-BASED GLOBAL GOVERNANCE HIERARCHY EXPLORER */}
      <GovernanceHierarchy />

      {/* REGULATORY STAKEHOLDER & GIEN CONTROL DOMAIN HEATMAP */}
      <RegulatoryStakeholderHeatmap />

      {/* STAKEHOLDER ATTESTATION LOG & ZKP VERIFIER */}
      <StakeholderAttestationLog />

      {/* POST-QUANTUM KEY ROTATION DASHBOARD */}
      <PQCKeyRotationDashboard />

      {/* REGULATORY WATCHLIST & STATUTORY DEADLINES */}
      <RegulatoryWatchlist />
      
      {/* D3.JS GOVERNANCE TOPOLOGY (FORCE-DIRECTED GRAPH) */}
      <GovernanceTopology />

      {/* CI TRUST BACKBONE — EU AI ACT ART. 17 & DORA */}
      <CITrustBackbone />

      {/* IMMUTABLE AUDIT TRAIL & DUAL-SIGNED PDF EXPORT PANEL */}
      <AuditTrailPdfExportPanel />
    </div>
  );
};

const StackCard = ({ icon: Icon, title, version, status, description, classification }: any) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
    <div className="flex justify-between items-start">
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
    {classification && (
      <div className="pt-1">
        <AIActClassificationTag classification={classification} compact />
      </div>
    )}
  </div>
);
