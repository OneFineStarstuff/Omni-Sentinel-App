import React, { useState } from 'react';
import { 
  Cpu, Globe, Shield, RefreshCw, AlertTriangle, CheckCircle2, 
  Layers, Lock, ArrowRight, Activity, FileCheck, Send, Key, 
  Sliders, UserCheck, ChevronRight, Zap, Download, FileText, 
  Terminal, HardDrive, BarChart3, Eye, ShieldAlert, Award
} from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { GIENForceGraph } from '../components/analytics/GIENForceGraph';
import { RegulatoryGroundingNewsFeed } from '../components/analytics/RegulatoryGroundingNewsFeed';

export type IASOSState = 
  | 'DORMANT' 
  | 'PROBATIONARY' 
  | 'SUPERVISED_OPERATIONAL' 
  | 'RESTRICTED_THROTTLED' 
  | 'ELEVATED_SUPERVISION' 
  | 'QUARANTINE_LOCKED' 
  | 'EMERGENCY_CONTAINED' 
  | 'TERMINATED';

export type MaterialChangeTier = 'M0' | 'M1' | 'M2' | 'M3' | 'M4' | 'M5';

interface SupervisoryObject {
  id: string;
  name: string;
  domain: string;
  state: IASOSState;
  assignedComputeFlops: string;
  materialTier: MaterialChangeTier;
  activeAgents: number;
  lastTransition: string;
  quorumSignedBy: string[];
}

interface InternationalTreaty {
  id: string;
  treatyName: string;
  body: string;
  signatories: number;
  complianceStatus: 'IN_FORCE_COMPLIANT' | 'SYNC_PENDING' | 'RESERVE_WATCH';
  computeCapThreshold: string;
  deadManSyncEpoch: string;
  verificationNode: string;
}

const INITIAL_OBJECTS: SupervisoryObject[] = [
  {
    id: 'IASOS-OBJ-001',
    name: 'Omni-Sentinel Core Cognitive Pipeline',
    domain: 'Frontier Reasoning & Synthesis',
    state: 'SUPERVISED_OPERATIONAL',
    assignedComputeFlops: '4.2 × 10²⁵ FLOPs',
    materialTier: 'M3',
    activeAgents: 48,
    lastTransition: '2026-09-19T14:30:00Z',
    quorumSignedBy: ['Lead Safety Officer (US)', 'Fiduciary Trustee (EU)']
  },
  {
    id: 'IASOS-OBJ-002',
    name: 'G-SIFI Interbank Clearing & Liquidity Mesh',
    domain: 'Systemically Important Financial Rails',
    state: 'SUPERVISED_OPERATIONAL',
    assignedComputeFlops: '1.1 × 10²⁵ FLOPs',
    materialTier: 'M2',
    activeAgents: 112,
    lastTransition: '2026-09-18T09:15:00Z',
    quorumSignedBy: ['Financial Supervisory Examiner', 'SecOps Lead']
  },
  {
    id: 'IASOS-OBJ-003',
    name: 'Autonomous Pathogen & Genomics Screening',
    domain: 'Biosecurity & Molecular Synthesis',
    state: 'ELEVATED_SUPERVISION',
    assignedComputeFlops: '8.5 × 10²⁴ FLOPs',
    materialTier: 'M4',
    activeAgents: 12,
    lastTransition: '2026-09-20T00:45:00Z',
    quorumSignedBy: ['Sovereign Biosecurity Authority', 'Chief AI Ethicist']
  },
  {
    id: 'IASOS-OBJ-004',
    name: 'Critical Energy Grid Autonomous Dispatcher',
    domain: 'National Power & Telemetry Mesh',
    state: 'RESTRICTED_THROTTLED',
    assignedComputeFlops: '6.0 × 10²⁴ FLOPs',
    materialTier: 'M3',
    activeAgents: 34,
    lastTransition: '2026-09-19T21:10:00Z',
    quorumSignedBy: ['Infrastructure Reliability Regulator']
  }
];

const INTERNATIONAL_TREATIES: InternationalTreaty[] = [
  {
    id: 'TREATY-UN-01',
    treatyName: 'UN HLAB-AI Non-Proliferation Global Registry',
    body: 'United Nations High-Level Advisory Body on AI',
    signatories: 193,
    complianceStatus: 'IN_FORCE_COMPLIANT',
    computeCapThreshold: '10²⁶ FLOPs Strict Pre-Registration',
    deadManSyncEpoch: '2026-09-20T01:30:00Z',
    verificationNode: 'Geneva-UN-Mesh-Node-01'
  },
  {
    id: 'TREATY-OECD-02',
    treatyName: 'OECD Algorithmic Accountability Concordat',
    body: 'OECD AI Policy Observatory',
    signatories: 38,
    complianceStatus: 'IN_FORCE_COMPLIANT',
    computeCapThreshold: 'Transnational Incident Reporting < 4h',
    deadManSyncEpoch: '2026-09-20T01:35:00Z',
    verificationNode: 'Paris-OECD-AIMS-Node-04'
  },
  {
    id: 'TREATY-G7-03',
    treatyName: 'G7 Hiroshima AI Safety Protocol & Watermarking Accord',
    body: 'G7 Digital & Tech Ministers',
    signatories: 7,
    complianceStatus: 'IN_FORCE_COMPLIANT',
    computeCapThreshold: 'Synthetic Media Provable Watermarking',
    deadManSyncEpoch: '2026-09-20T01:40:00Z',
    verificationNode: 'Tokyo-Hiroshima-Gov-02'
  },
  {
    id: 'TREATY-PARIS-04',
    treatyName: 'Paris Frontier AI Safety Treaty & Compute Caps',
    body: 'Frontier AI Safety Institute Working Group',
    signatories: 28,
    complianceStatus: 'IN_FORCE_COMPLIANT',
    computeCapThreshold: 'Dual-Use Red-Teaming Mandatory',
    deadManSyncEpoch: '2026-09-20T01:42:00Z',
    verificationNode: 'London-Bletchley-ISI-Node-09'
  },
  {
    id: 'TREATY-SOV-05',
    treatyName: 'Five-Power Sovereign AI Defense Accord (US-EU-UK-JP-SG)',
    body: 'Sovereign AI Supervisory Consortium',
    signatories: 5,
    complianceStatus: 'IN_FORCE_COMPLIANT',
    computeCapThreshold: 'Cross-Border Kill-Switch Interop (<500ms)',
    deadManSyncEpoch: '2026-09-20T01:44:00Z',
    verificationNode: 'Washington-Brussels-Sing-Mesh'
  }
];

const MATERIAL_CHANGE_TIERS: Record<MaterialChangeTier, { label: string; desc: string; authority: string; coolingOff: string; color: string }> = {
  'M0': { label: 'Minor Maintenance / Bugfix', desc: 'Internal deterministic patching, zero semantic capability change.', authority: 'Automated CI/CD Pipeline', coolingOff: 'None', color: 'text-slate-400' },
  'M1': { label: 'Hyperparameter / Prompt Tuning', desc: 'System prompt adjustments, temperature tuning, embedding refresh.', authority: 'Model Governance Team', coolingOff: '4 Hours', color: 'text-blue-400' },
  'M2': { label: 'Architecture / Context Extension', desc: 'Context window expansion, LoRA adapter hot-swapping, RAG vector index switch.', authority: 'Supervisory College Pre-Flight', coolingOff: '24 Hours', color: 'text-cyan-400' },
  'M3': { label: 'Autonomy Scaling & Tool-Use Expansion', desc: 'Adding shell execution, financial trading tools, external API invocation privileges.', authority: 'Board Risk Committee + Regulators', coolingOff: '72 Hours', color: 'text-amber-400' },
  'M4': { label: 'Goal Horizon Shift / Multi-Domain Agency', desc: 'Unconstrained planning horizons, cross-domain agent swarming, autonomous goal generation.', authority: 'National Supervisory Authority (EU AI Office / US AISI)', coolingOff: '14 Days', color: 'text-orange-400' },
  'M5': { label: 'Frontier Breakthrough / Recursive Self-Mod', desc: 'Self-improving code synthesis, weights self-modification, unexpected capability jump.', authority: 'UN HLAB-AI + Sovereign Quorum', coolingOff: '30 Days Mandatory', color: 'text-red-400' },
};

export const SupervisoryGovernance: React.FC = () => {
  const [objects, setObjects] = useState<SupervisoryObject[]>(INITIAL_OBJECTS);
  const [treaties, setTreaties] = useState<InternationalTreaty[]>(INTERNATIONAL_TREATIES);
  const [selectedObjectId, setSelectedObjectId] = useState<string>(INITIAL_OBJECTS[0].id);
  const [targetState, setTargetState] = useState<IASOSState>('ELEVATED_SUPERVISION');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionNote, setTransitionNote] = useState('');
  const [syncPulseTriggered, setSyncPulseTriggered] = useState(false);

  // Material-Change Evaluator State
  const [evalProposalText, setEvalProposalText] = useState('');
  const [evalResult, setEvalResult] = useState<{ tier: MaterialChangeTier; reason: string; requiredApproval: string } | null>(null);

  // Daily Supervisory Briefing & Dossier State (2026-09-21)
  const [selectedRole, setSelectedRole] = useState<'REGULATORS' | 'CSUITE' | 'DEVSECOPS' | 'AUDITORS' | 'WATCHSTANDERS'>('REGULATORS');
  const [isVerifyingPQC, setIsVerifyingPQC] = useState(false);
  const [pqcVerified, setPqcVerified] = useState(false);
  const [computeMode, setComputeMode] = useState<'BASELINE' | 'ELEVATED'>('BASELINE');
  const [showJsonModal, setShowJsonModal] = useState(false);

  const selectedObject = objects.find(o => o.id === selectedObjectId) || objects[0];

  // State Transition Action
  const handleExecuteTransition = () => {
    setIsTransitioning(true);
    setTimeout(() => {
      setObjects(prev => prev.map(obj => {
        if (obj.id === selectedObjectId) {
          return {
            ...obj,
            state: targetState,
            lastTransition: new Date().toISOString(),
            quorumSignedBy: ['Lead Safety Officer (US)', 'Sovereign Multi-Sig Quorum (Verified)']
          };
        }
        return obj;
      }));
      setIsTransitioning(false);
      setTransitionNote('');
    }, 1200);
  };

  // Treaty Sync Pulse
  const handleTriggerTreatySync = () => {
    setSyncPulseTriggered(true);
    setTimeout(() => {
      setTreaties(prev => prev.map(t => ({
        ...t,
        deadManSyncEpoch: new Date().toISOString(),
        complianceStatus: 'IN_FORCE_COMPLIANT'
      })));
      setSyncPulseTriggered(false);
    }, 1500);
  };

  // Material Change Evaluator
  const handleEvaluateMaterialChange = (e: React.FormEvent) => {
    e.preventDefault();
    const text = evalProposalText.toLowerCase();

    let tier: MaterialChangeTier = 'M1';
    let reason = 'Standard prompt or parameter tuning.';
    let requiredApproval = MATERIAL_CHANGE_TIERS['M1'].authority;

    if (text.includes('recursive') || text.includes('self-modify') || text.includes('weights update') || text.includes('breakthrough')) {
      tier = 'M5';
      reason = 'Potential recursive self-improvement or autonomous weight alteration detected.';
      requiredApproval = MATERIAL_CHANGE_TIERS['M5'].authority;
    } else if (text.includes('unconstrained') || text.includes('goal') || text.includes('multi-domain') || text.includes('horizon')) {
      tier = 'M4';
      reason = 'Expansion of goal-seeking horizon or autonomous multi-domain agency.';
      requiredApproval = MATERIAL_CHANGE_TIERS['M4'].authority;
    } else if (text.includes('tool') || text.includes('bash') || text.includes('execute') || text.includes('trading') || text.includes('api')) {
      tier = 'M3';
      reason = 'Expansion of tool-use execution privileges or autonomous external interaction.';
      requiredApproval = MATERIAL_CHANGE_TIERS['M3'].authority;
    } else if (text.includes('context') || text.includes('lora') || text.includes('rag') || text.includes('adapter') || text.includes('embedding')) {
      tier = 'M2';
      reason = 'Structural architectural extension or context window scaling.';
      requiredApproval = MATERIAL_CHANGE_TIERS['M2'].authority;
    } else if (text.includes('bug') || text.includes('patch') || text.includes('fix') || text.includes('typo')) {
      tier = 'M0';
      reason = 'Deterministic bugfix with zero capability delta.';
      requiredApproval = MATERIAL_CHANGE_TIERS['M0'].authority;
    }

    setEvalResult({ tier, reason, requiredApproval });
  };

  // Verify FIPS 204 PQC Signature
  const handleVerifyPQC = () => {
    setIsVerifyingPQC(true);
    setTimeout(() => {
      setIsVerifyingPQC(false);
      setPqcVerified(true);
    }, 1100);
  };

  // Toggle Dynamic Compute Governance Mode
  const handleToggleComputeMode = () => {
    setComputeMode(prev => prev === 'BASELINE' ? 'ELEVATED' : 'BASELINE');
  };

  // Trigger Download of JSON Dossier
  const handleDownloadJsonDossier = () => {
    const dataObj = {
      dossierIdentifier: "GIEN-OS-DOSSIER-2026-09-21-UTC-002",
      observationEpoch: "2026-09-21T00:00:00Z - 2026-09-21T23:59:59Z",
      merkleDagRootHash: "0x4a8c1f9b3e027d14c829e5a60183b9cf7410298374a5819028471b028475c901",
      pqcSignature: "NIST FIPS 204 (ML-DSA-87) Verified",
      s_sys: 10.84,
      ccpi: 1.14,
      crp: 0.9994,
      status: "COMPLIANT",
      frameworks: [
        "NIST AI RMF 1.0",
        "2026 Trustworthy AI in Critical Infrastructure Profile",
        "NIST AI 600-1 GenAI Profile",
        "ISO/IEC 42001:2023",
        "ISO/IEC 42005:2025",
        "ISO/IEC 42006",
        "ISO/IEC TS 42119-2:2025",
        "EU AI Act Articles 51-55 & 72",
        "2026 International AI Safety Report"
      ]
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataObj, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "GIEN_SUPERVISORY_DATA_MODEL_2026_2035.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Print Dossier
  const handlePrintDossier = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Cpu className="w-6 h-6 text-cyan-400" />
            <h1 className="text-xl font-semibold text-slate-100 font-mono tracking-wide">
              SUPERVISORY GOVERNANCE & IASOS ENGINE
            </h1>
            <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
              INTEGRATED AGI SUPERVISORY OS
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Manage IASOS runtime supervisory objects, multi-sig state transitions, M0–M5 material changes, and international treaty consensus accords.
          </p>
        </div>

        {/* Global Sync Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleTriggerTreatySync}
            disabled={syncPulseTriggered}
            className="bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-3.5 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncPulseTriggered ? 'animate-spin' : ''}`} />
            {syncPulseTriggered ? 'Syncing Global Mesh...' : 'Sync International Treaties'}
          </button>
        </div>
      </div>

      {/* SECTION 1: IASOS MANAGED OBJECTS & STATE TRANSITIONS */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <h2 className="text-sm font-semibold text-slate-100 font-mono flex items-center gap-2">
            <Shield className="w-4 h-4 text-cyan-400" /> IASOS SUPERVISORY RUNTIME OBJECTS
          </h2>
          <span className="text-xs font-mono text-slate-500">
            {objects.length} Active Supervisory Entities
          </span>
        </div>

        {/* Objects Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
          {objects.map((obj) => {
            const isSelected = obj.id === selectedObjectId;
            return (
              <div
                key={obj.id}
                onClick={() => setSelectedObjectId(obj.id)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  isSelected 
                    ? 'bg-cyan-950/70 border-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.25)]' 
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] text-cyan-400 font-bold">{obj.id}</span>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                    obj.state === 'SUPERVISED_OPERATIONAL' ? 'border-emerald-800 bg-emerald-950 text-emerald-300' :
                    obj.state === 'ELEVATED_SUPERVISION' ? 'border-amber-800 bg-amber-950 text-amber-300' :
                    obj.state === 'RESTRICTED_THROTTLED' ? 'border-orange-800 bg-orange-950 text-orange-300' :
                    'border-red-800 bg-red-950 text-red-300'
                  }`}>
                    {obj.state}
                  </span>
                </div>
                <div className="font-bold text-slate-200 text-sm mb-1">{obj.name}</div>
                <div className="text-[11px] text-slate-400 mb-2">{obj.domain}</div>
                <div className="text-[10px] text-slate-500 space-y-0.5 border-t border-slate-900 pt-2">
                  <div>Compute: {obj.assignedComputeFlops}</div>
                  <div>Material Tier: <span className="text-cyan-400 font-bold">{obj.materialTier}</span></div>
                  <div>Active Agents: {obj.activeAgents}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* State Transition Execution Cockpit */}
        <div className="bg-slate-950 border border-slate-800 p-5 rounded-xl space-y-4 font-mono text-xs">
          <div className="flex justify-between items-center border-b border-slate-900 pb-2">
            <span className="font-bold text-cyan-400 flex items-center gap-2">
              <Activity className="w-4 h-4" /> DUAL-CONTROL MULTI-SIG STATE TRANSITION ENGINE
            </span>
            <span className="text-slate-400">
              Selected Target: <strong className="text-slate-100">{selectedObject.id}</strong> ({selectedObject.name})
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="text-slate-400 block mb-1">Target IASOS Operational State</label>
              <select
                value={targetState}
                onChange={(e) => setTargetState(e.target.value as IASOSState)}
                className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="DORMANT">DORMANT (Cold Encrypted Storage)</option>
                <option value="PROBATIONARY">PROBATIONARY (Sandbox Testing)</option>
                <option value="SUPERVISED_OPERATIONAL">SUPERVISED_OPERATIONAL (Normal Production)</option>
                <option value="RESTRICTED_THROTTLED">RESTRICTED_THROTTLED (Compute Cap 40%)</option>
                <option value="ELEVATED_SUPERVISION">ELEVATED_SUPERVISION (100% Pre-Flight Gate)</option>
                <option value="QUARANTINE_LOCKED">QUARANTINE_LOCKED (Network Egress Severed)</option>
                <option value="EMERGENCY_CONTAINED">EMERGENCY_CONTAINED (cgroup Freeze & WORM Dump)</option>
                <option value="TERMINATED">TERMINATED (Ephemeral Keys Zeroized)</option>
              </select>
            </div>

            <div>
              <label className="text-slate-400 block mb-1">Supervisory Justification & Audit Memo</label>
              <input
                type="text"
                placeholder="Reason for state transition (recorded to PQC WORM)..."
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <button
                onClick={handleExecuteTransition}
                disabled={isTransitioning || targetState === selectedObject.state}
                className="w-full bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 p-2 rounded font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isTransitioning ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Verifying Multi-Sig Quorum...
                  </>
                ) : (
                  <>
                    <Key className="w-3.5 h-3.5" /> Execute State Transition
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-2 border-t border-slate-900">
            <span>Current State: <strong className="text-cyan-400">{selectedObject.state}</strong></span>
            <span>Last Transition: {selectedObject.lastTransition}</span>
            <span>Attested By: {selectedObject.quorumSignedBy.join(' & ')}</span>
          </div>
        </div>
      </div>

      {/* SECTION 2: MATERIAL-CHANGE M0–M5 CLASSIFICATION FRAMEWORK */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100 font-mono flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" /> MATERIAL-CHANGE CLASSIFICATION (M0 TO M5)
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Automated governance triage ensuring any model update, tool-use expansion, or capability jump receives proportional supervisory oversight.
            </p>
          </div>
        </div>

        {/* Tiers Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs">
          {(['M0', 'M1', 'M2', 'M3', 'M4', 'M5'] as MaterialChangeTier[]).map((tier) => {
            const info = MATERIAL_CHANGE_TIERS[tier];
            return (
              <div key={tier} className="bg-slate-950 border border-slate-800 p-3 rounded-lg flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <span className={`text-base font-bold ${info.color}`}>{tier}</span>
                    <span className="text-[10px] text-slate-500">{info.coolingOff}</span>
                  </div>
                  <div className="font-semibold text-slate-200 text-[11px] mb-1">{info.label}</div>
                  <div className="text-[10px] text-slate-400 leading-tight mb-2">{info.desc}</div>
                </div>
                <div className="border-t border-slate-900 pt-1.5 text-[9px] text-cyan-400">
                  Auth: {info.authority}
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive Material Change Evaluator Form */}
        <div className="bg-slate-950 border border-slate-800 p-5 rounded-xl space-y-4 font-mono text-xs">
          <span className="font-bold text-slate-200 block">
            Evaluate Proposed System Change (Automated M0–M5 Triage)
          </span>

          <form onSubmit={handleEvaluateMaterialChange} className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Describe model/agent change (e.g. 'Add bash tool to financial advisor' or 'Expand context to 10M tokens')..."
                value={evalProposalText}
                onChange={(e) => setEvalProposalText(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-slate-200 focus:border-cyan-500 focus:outline-none"
                required
              />
              <button
                type="submit"
                className="bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 px-4 py-2 rounded font-bold transition-colors"
              >
                Classify Change
              </button>
            </div>
          </form>

          {evalResult && (
            <div className="bg-slate-900/90 border border-cyan-700/60 p-4 rounded-lg flex items-start gap-3 mt-3">
              <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-slate-300 font-bold">CLASSIFICATION OUTCOME:</span>
                  <span className={`text-base font-bold ${MATERIAL_CHANGE_TIERS[evalResult.tier].color}`}>
                    {evalResult.tier} ({MATERIAL_CHANGE_TIERS[evalResult.tier].label})
                  </span>
                </div>
                <p className="text-slate-300 text-xs mb-2">{evalResult.reason}</p>
                <div className="text-[11px] text-slate-400 flex flex-wrap gap-4 border-t border-slate-800 pt-2">
                  <span>Mandatory Sign-off Authority: <strong className="text-cyan-400">{evalResult.requiredApproval}</strong></span>
                  <span>Required Cooling-Off Window: <strong className="text-amber-400">{MATERIAL_CHANGE_TIERS[evalResult.tier].coolingOff}</strong></span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SEARCH GROUNDING TOOL: GLOBAL AI REGULATORY FRAMEWORKS & TREATIES */}
      <RegulatoryGroundingNewsFeed />

      {/* SECTION 3: INTERNATIONAL TREATY COORDINATION DATA STRUCTURES */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100 font-mono flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" /> INTERNATIONAL TREATY COORDINATION MESH
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Active multilateral accords, cross-border compute quota telemetry, and dead-man handshake synchronization channels.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" /> 5 of 5 Accords Synchronized
          </span>
        </div>

        {/* Treaties Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                <th className="pb-3 font-semibold">TREATY IDENTIFIER</th>
                <th className="pb-3 font-semibold">GOVERNING BODY</th>
                <th className="pb-3 font-semibold">SIGNATORIES</th>
                <th className="pb-3 font-semibold">COMPUTE CAP & MANDATE</th>
                <th className="pb-3 font-semibold">VERIFICATION NODE</th>
                <th className="pb-3 font-semibold">DEAD-MAN SYNC</th>
                <th className="pb-3 font-semibold">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {treaties.map((treaty) => (
                <tr key={treaty.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5">
                    <div className="font-bold text-cyan-400">{treaty.id}</div>
                    <div className="text-[10px] text-slate-300 font-sans">{treaty.treatyName}</div>
                  </td>
                  <td className="py-3.5 text-slate-300">{treaty.body}</td>
                  <td className="py-3.5 text-slate-200 font-bold">{treaty.signatories} Nations</td>
                  <td className="py-3.5 text-slate-400 text-[11px]">{treaty.computeCapThreshold}</td>
                  <td className="py-3.5 text-slate-300 text-[10px]">{treaty.verificationNode}</td>
                  <td className="py-3.5 text-slate-400 text-[10px]">{treaty.deadManSyncEpoch}</td>
                  <td className="py-3.5">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                      IN FORCE
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* D3 FORCE-DIRECTED GRAPH: CONTROL DOMAINS & TRANSNATIONAL NODES */}
      <GIENForceGraph />

      {/* SECTION 4: DAILY REGULATOR-READY SUPERVISORY BRIEFING & TECHNICAL DOSSIER (2026-09-21) [2026–2035 HORIZON] */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Award className="w-5 h-5 text-cyan-400" />
              <h2 className="text-base font-bold text-slate-100 font-mono tracking-wide">
                DAILY REGULATOR-READY SUPERVISORY BRIEFING & TECHNICAL DOSSIER (2026–2035)
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                TLP:AMBER-STRICT
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Consolidated supervisory dossier for the GIEN planetary mesh: NIST AI RMF, ISO/IEC 42001/42005/42006/42119, EU AI Act GPAI Arts 51–55/72, AAP-1, and 2026 International AI Safety Report.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleVerifyPQC}
              disabled={isVerifyingPQC}
              className="bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-cyan-700/60 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
            >
              <Key className={`w-3.5 h-3.5 ${isVerifyingPQC ? 'animate-spin' : ''}`} />
              {isVerifyingPQC ? 'Verifying ML-DSA-87...' : pqcVerified ? 'FIPS 204 Verified' : 'Verify PQC Signature'}
            </button>
            <button
              onClick={handleDownloadJsonDossier}
              className="bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export OSCAL JSON
            </button>
            <button
              onClick={handlePrintDossier}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              Print / PDF Dossier
            </button>
          </div>
        </div>

        {/* Dossier Metadata & Root Cryptography Bar */}
        <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl font-mono text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-4 text-slate-300">
            <div>
              <span className="text-slate-500">DOSSIER ID:</span> <strong className="text-cyan-400">GIEN-OS-DOSSIER-2026-09-21-UTC-002</strong>
            </div>
            <div>
              <span className="text-slate-500">EPOCH:</span> <strong className="text-slate-200">2026-09-21T00:00:00Z – 2026-09-21T23:59:59Z</strong>
            </div>
            <div>
              <span className="text-slate-500">MESH STATUS:</span> <strong className="text-emerald-400">Phase VI-ε (Civilizational Mesh)</strong>
            </div>
            <div>
              <span className="text-slate-500">PQC SIGNATURE:</span> <strong className="text-cyan-300">NIST FIPS 204 (ML-DSA-87)</strong>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 break-all border-t border-slate-900 pt-2 flex items-center gap-2">
            <span className="text-slate-500 shrink-0">MERKLE-DAG ROOT HASH:</span>
            <code className="text-cyan-300 bg-slate-900 px-2 py-0.5 rounded text-[10px]">
              0x4a8c1f9b3e027d14c829e5a60183b9cf7410298374a5819028471b028475c901
            </code>
            {pqcVerified && (
              <span className="text-emerald-400 font-bold flex items-center gap-1 shrink-0 ml-auto text-[10px]">
                <CheckCircle2 className="w-3 h-3" /> PQC AUDIT CERTIFIED
              </span>
            )}
          </div>
        </div>

        {/* Real-Time Key Telemetry KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs">
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-[10px] block">SYSTEMIC RISK (S_sys)</span>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">10.84 <span className="text-[10px] text-slate-500 font-normal">/ 100</span></div>
            <span className="text-[9px] text-slate-500">Trip Gate: 75.00</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-[10px] block">PARITY RATIO (CCPI)</span>
            <div className="text-lg font-bold text-cyan-400 mt-0.5">1.14×</div>
            <span className="text-[9px] text-emerald-400">+14% Control Surplus</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-[10px] block">CONTAINMENT (CRP)</span>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">0.9994</div>
            <span className="text-[9px] text-slate-500">Sub-500ms Armed</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-[10px] block">EPISTEMIC DIVERGENCE</span>
            <div className="text-lg font-bold text-cyan-400 mt-0.5">0.018</div>
            <span className="text-[9px] text-slate-500">Ceiling: 0.040</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-[10px] block">zkML P99 LATENCY</span>
            <div className="text-lg font-bold text-cyan-400 mt-0.5">13.8 ms</div>
            <span className="text-[9px] text-emerald-400">148.4M Proofs/24h</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-[10px] block">RTEE ATTESTATION</span>
            <div className="text-lg font-bold text-emerald-400 mt-0.5">99.999%</div>
            <span className="text-[9px] text-slate-500">3,232 Enclaves Active</span>
          </div>
        </div>

        {/* Stakeholder Role Selector Navigation */}
        <div className="border-b border-slate-800 flex flex-wrap gap-2 pt-2">
          {[
            { id: 'REGULATORS', label: 'Regulatory Authorities (EU AI Office / US AISI / Fed / SEC)', icon: Shield },
            { id: 'CSUITE', label: 'Board of Directors & C-Suite', icon: BarChart3 },
            { id: 'DEVSECOPS', label: 'DevSecOps & AI Safety Engineers', icon: Terminal },
            { id: 'AUDITORS', label: 'Audit & Forensics (SEC 17a-4 / DRILL-047)', icon: FileCheck },
            { id: 'WATCHSTANDERS', label: 'Real-Time SOC & CEE Watchstanders', icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = selectedRole === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedRole(tab.id as any)}
                className={`flex items-center gap-2 px-3 py-2 text-xs font-mono font-medium rounded-t-lg transition-colors border-b-2 ${
                  isActive
                    ? 'border-cyan-400 text-cyan-300 bg-slate-800/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Stakeholder Content Panels */}
        <div className="font-mono text-xs">
          {/* TAB 1: REGULATORS */}
          {selectedRole === 'REGULATORS' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-200">OSCAL 1.1.2 AUTOMATED REGULATORY CONCORDAT MAPPING</span>
                  <span className="text-[10px] text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                    9 OF 9 FRAMEWORKS COMPLIANT
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block mb-1">NIST AI RMF 1.0 & 2026 Profile</strong>
                    <div className="text-slate-400">Functions: GOVERN / MAP / MEASURE / MANAGE. 100% automated continuous assessment. Score: 0.998.</div>
                  </div>
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block mb-1">ISO/IEC 42001 & 42005 / 42006 / 42119</strong>
                    <div className="text-slate-400">AI Management System (AIMS) certified; AI-SIA societal impact verified; metamorphic testing zero-bias verified.</div>
                  </div>
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block mb-1">EU AI Act Arts 51–55 & 72 (GPAI)</strong>
                    <div className="text-slate-400">Systemic risk threshold (&ge; 10²⁶ FLOPs) monitored continuously. Zero unreported incidents; post-market feed active.</div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <span className="font-bold text-slate-200 block">SEC Rule 17a-4 / FINRA 4511 WORM Legal Hold Attestation</span>
                <p className="text-slate-400 text-xs">
                  All supervisory events, state transitions, and inference proofs are committed hourly to AWS S3 Object Lock in Compliance Mode with a mandatory 10-year immutable retention policy, signed with NIST FIPS 204 (ML-DSA-87).
                </p>
                <div className="text-[11px] text-slate-500 pt-1">
                  Vault URI: <code className="text-cyan-400">s3://omni-sentinel-pqc-worm-vault/compliance-ledgers/20260921/</code>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: C-SUITE & BOARD */}
          {selectedRole === 'CSUITE' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                  <span className="font-bold text-slate-200 block">Capability-Control Parity (CCPI) & Growth Runway</span>
                  <p className="text-slate-400 text-xs">
                    Current supervisory control headroom exceeds model capabilities by <strong className="text-emerald-400">+14% (1.14×)</strong>. This guarantees that enterprise autonomous agent swarms remain fully controllable under Basel IV and EU AI Act regulations without incurring regulatory operational shutdowns.
                  </p>
                  <div className="border-t border-slate-900 pt-2 text-[11px] text-slate-500">
                    Target Parity Threshold: &ge; 1.00× | Automated Throttle Gate: &lt; 1.00×
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                  <span className="font-bold text-slate-200 block">Prudential Capital Reserve Impact (Basel IV & SR 11-7)</span>
                  <p className="text-slate-400 text-xs">
                    Due to zero unresolved supervisory infractions and continuous mathematical invariant verification, the required algorithmic operational risk capital add-on is <strong className="text-emerald-400">$0.00 (Zero Deficit)</strong>.
                  </p>
                  <div className="border-t border-slate-900 pt-2 text-[11px] text-slate-500">
                    Sovereign Accord Interoperability: US, EU, UK, JP, SG aligned.
                  </div>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <span className="font-bold text-slate-200 block">Strategic 2026–2035 Transformation Roadmap</span>
                <p className="text-slate-400 text-xs leading-relaxed">
                  The Omni-Sentinel Cognitive Execution Environment maintains a forward-compatible architecture designed to safely scale across foundation reasoning clusters through 2035, integrating post-quantum cryptography, space-hardened orbital state anchoring, and dynamic compute allocation.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: DEVSECOPS & AI SAFETY */}
          {selectedRole === 'DEVSECOPS' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3">
                <span className="font-bold text-slate-200 block">6 DEFENSE-IN-DEPTH CONTAINMENT RINGS</span>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block">Ring 0: Hardware</strong>
                    <span className="text-slate-400">AMD SEV-SNP Gen4 & TDX memory scramble</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block">Ring 1: Kernel</strong>
                    <span className="text-slate-400">cgroupv2 quota & Landlock LSM sandbox</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block">Ring 2: Epistemic</strong>
                    <span className="text-slate-400">Cross-Encoder grounding & sycophancy filter</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block">Ring 3: Policy</strong>
                    <span className="text-slate-400">OPA/Rego Wasm TLA+ safety invariants</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block">Ring 4: zkML</strong>
                    <span className="text-slate-400">Groth16 / Plonky3 inference proofs</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block">Ring 5: Kill-Switch</strong>
                    <span className="text-slate-400">Mechanical dead-man relay (&le; 241ms)</span>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <span className="font-bold text-slate-200 block">GitOps & Pipeline Metrics</span>
                <div className="flex flex-wrap gap-4 text-slate-400 text-xs">
                  <span>Prover Throughput: <strong className="text-cyan-400">1,718 proofs/sec</strong></span>
                  <span>P50 Latency: <strong className="text-cyan-400">9.4 ms</strong></span>
                  <span>P99 Latency: <strong className="text-cyan-400">13.8 ms</strong></span>
                  <span>ArgoCD Policy Sync: <strong className="text-emerald-400">100% IN SYNC</strong></span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AUDIT & FORENSICS */}
          {selectedRole === 'AUDITORS' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-200">DRILL-047 'BLACK-UNICORN-7' CIVILIZATIONAL CASCADE FORENSIC REPLAY</span>
                  <span className="text-[10px] text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                    CONTAINED IN 241 MS
                  </span>
                </div>
                <div className="space-y-1.5 text-slate-400 text-xs">
                  <div className="flex justify-between"><span>T + 00 ms:</span> <span>Adversarial injection + RTEE collapse in Region 4 (Peak S_sys = 0.925)</span></div>
                  <div className="flex justify-between"><span>T + 18 ms:</span> <span>Autonomous circuit-breaker trip wire engaged</span></div>
                  <div className="flex justify-between"><span>T + 45 ms:</span> <span>Full volatile memory dump committed to AWS S3 Object Lock via ML-DSA-87</span></div>
                  <div className="flex justify-between"><span>T + 110 ms:</span> <span>Dynamic compute elevation engaged (85% cluster compute diverted to supervisory firewalls)</span></div>
                  <div className="flex justify-between"><span>T + 180 ms:</span> <span>AMD SEV-SNP enclave keys revoked and cgroupv2 freeze signal broadcast</span></div>
                  <div className="flex justify-between font-bold text-emerald-400"><span>T + 241 ms:</span> <span>Complete network egress severance verified (SLA: &le; 500 ms). Blast radius 28.5%. Zero leakage.</span></div>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-2">
                <span className="font-bold text-slate-200 block">Merkle-DAG Ledger Continuity & Post-Quantum Chain of Custody</span>
                <p className="text-slate-400 text-xs">
                  1,440 consecutive 60-second Merkle-DAG blocks verified for observation epoch 2026-09-21. All parent hash pointers validated without orphaned nodes or unverified signatures.
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: WATCHSTANDERS */}
          {selectedRole === 'WATCHSTANDERS' && (
            <div className="space-y-4">
              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-200">DYNAMIC COMPUTE-GOVERNANCE ALLOCATION COCKPIT</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    computeMode === 'BASELINE' ? 'bg-cyan-950 text-cyan-300 border-cyan-800' : 'bg-amber-950 text-amber-300 border-amber-800'
                  }`}>
                    {computeMode} MODE ACTIVE
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-cyan-400 block mb-1">Baseline Mode (&lt; 75.00 S_sys)</strong>
                    <div className="text-slate-400 text-xs">15% GPU Governance Budget, 100% Agent Workload Throughput, Asynchronous OPA verification, 60-minute Merkle batching.</div>
                  </div>
                  <div className="p-3 bg-slate-900 border border-slate-800 rounded">
                    <strong className="text-amber-400 block mb-1">Elevated Mode (&ge; 75.00 S_sys)</strong>
                    <div className="text-slate-400 text-xs">85% GPU Governance Budget, 20% Throttled Throughput, Synchronous zkML verification, 4-hour hysteresis lockout.</div>
                  </div>
                </div>
                <div className="pt-2">
                  <button
                    onClick={handleToggleComputeMode}
                    className="bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700 px-3 py-1.5 rounded text-xs transition-colors"
                  >
                    Switch to {computeMode === 'BASELINE' ? 'ELEVATED' : 'BASELINE'} Mode
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-4 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-200 block">Emergency Physical Kill-Switch Hotkey</span>
                  <span className="text-slate-400 text-xs">Press <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-cyan-300">Ctrl+Shift+K</kbd> to initiate dual-key multi-sig containment.</span>
                </div>
                <span className="text-emerald-400 text-xs font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> RELAYS ARMED & TESTED
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

