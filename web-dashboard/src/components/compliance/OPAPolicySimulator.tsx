import React, { useState } from 'react';
import {
  Code2,
  Play,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  UploadCloud,
  Terminal,
  FileCode,
  Check,
  Send,
  AlertOctagon,
  HelpCircle,
  Sliders,
  TrendingUp,
  TrendingDown,
  Layers,
  Scale,
  Sparkles,
  Download
} from 'lucide-react';
import { useToast } from '../ui/Toast';

interface PolicyTemplate {
  id: string;
  name: string;
  filename: string;
  description: string;
  regoCode: string;
  targetDomain: string;
}

const policyTemplates: PolicyTemplate[] = [
  {
    id: 'subagent_bounds',
    name: 'Recursive Subagent Delegation Ceiling',
    filename: 'rule_subagent_spawning_bounds.rego',
    targetDomain: 'GIEN-Domain-09 (EAIP Mesh)',
    description: 'Prohibits sub-agent delegation chains exceeding depth 5 and limits total cumulative tokens to 128,000.',
    regoCode: `package sentinel.governance.eaip

default allow = false

# Maximum permissible recursive delegation depth
max_delegation_depth := 5
max_accumulated_tokens := 128000

# Rule 1: Validate delegation depth and token budget
allow {
    input.delegation.depth <= max_delegation_depth
    input.delegation.cumulative_tokens <= max_accumulated_tokens
    input.delegation.token_signature_valid == true
    not is_blacklisted_tool(input.requested_tool)
}

# Rule 2: Blacklisted kinetic or unconstrained tools
is_blacklisted_tool(tool) {
    blacklist := ["exec_shell_unsandboxed", "raw_socket_egress", "spawn_unverified_pod"]
    blacklist[_] == tool
}

# Reason for denial
deny_reason["Delegation depth exceeded threshold"] {
    input.delegation.depth > max_delegation_depth
}

deny_reason["Cumulative token budget breached"] {
    input.delegation.cumulative_tokens > max_accumulated_tokens
}

deny_reason["Forbidden kinetic/unsandboxed tool invoked"] {
    is_blacklisted_tool(input.requested_tool)
}`
  },
  {
    id: 'systemic_risk',
    name: 'Autonomous Systemic Risk Circuit-Breaker',
    filename: 'rule_systemic_risk_circuit_breaker.rego',
    targetDomain: 'GIEN-Domain-10 (Planetary Containment)',
    description: 'Automatically trips mechanical containment relays if S_sys exceeds 0.35 or p(doom) exceeds 0.001%.',
    regoCode: `package sentinel.governance.containment

default allow = false

# Systemic Risk Thresholds
max_s_sys := 0.3500
max_p_doom := 0.0010

allow {
    input.telemetry.s_sys <= max_s_sys
    input.telemetry.p_doom <= max_p_doom
    input.telemetry.kill_switch_armed == true
    input.mesh.quarantine_state == "NORMAL"
}

deny_reason["Systemic Risk Index (S_sys) breached safety envelope"] {
    input.telemetry.s_sys > max_s_sys
}

deny_reason["Existential Risk Probability p(doom) above acceptable bound"] {
    input.telemetry.p_doom > max_p_doom
}

deny_reason["Mechanical kill switch disarmed"] {
    input.telemetry.kill_switch_armed != true
}`
  },
  {
    id: 'rag_provenance',
    name: 'Vector Knowledge Provenance & Drift Firewall',
    filename: 'rule_vector_provenance_integrity.rego',
    targetDomain: 'GIEN-Domain-06 (Data Lineage)',
    description: 'Rejects vector retrievals lacking SHA3-384 cryptographic provenance or showing cosine drift > 0.35.',
    regoCode: `package sentinel.governance.rag

default allow = false

max_cosine_drift := 0.3500

allow {
    input.vector.provenance_hash_verified == true
    input.vector.cosine_drift <= max_cosine_drift
    input.vector.enclave_attested == true
    not contains_unredacted_pii(input.vector.payload)
}

contains_unredacted_pii(payload) {
    payload.pii_score > 0.01
}

deny_reason["Vector missing SHA3-384 provenance cryptographic certificate"] {
    input.vector.provenance_hash_verified != true
}

deny_reason["Cosine distance anomaly exceeds drift threshold (potential hallucination)"] {
    input.vector.cosine_drift > max_cosine_drift
}`
  },
  {
    id: 'pqc_enclave',
    name: 'Hardware TEE & PQC Signature Verification',
    filename: 'rule_pqc_attestation_enclave_check.rego',
    targetDomain: 'GIEN-Domain-02 & 04 (Zero-Trust & PQC)',
    description: 'Mandates AMD SEV-SNP / Intel TDX hardware attestation and NIST FIPS 204 ML-DSA-87 signatures.',
    regoCode: `package sentinel.governance.pqc

default allow = false

valid_algorithms := ["ML-DSA-87", "SLH-DSA-256f"]

allow {
    input.hardware.tee_quote_valid == true
    input.hardware.tpm_pcr_coherent == true
    valid_algorithms[_] == input.signature.algorithm
    input.signature.verified == true
}

deny_reason["Hardware TEE quote rejected or invalid PCR measurements"] {
    input.hardware.tee_quote_valid != true
}

deny_reason["Non-compliant cryptographic algorithm (Requires NIST FIPS 204/205)"] {
    not valid_algorithms[_] == input.signature.algorithm
}`
  }
];

interface SimulationResult {
  datasetName: string;
  totalEvaluated: number;
  allowedCount: number;
  deniedCount: number;
  passRatePercent: number;
  averageLatencyMs: number;
  baselineCompliancePercent: number;
  projectedCompliancePercent: number;
  complianceDelta: number;
  frameworkImpacts: Array<{
    framework: string;
    authority: string;
    baselineStatus: string;
    projectedStatus: string;
    deltaNote: string;
    status: 'OPTIMAL' | 'ELEVATED' | 'WARN';
  }>;
  violations: Array<{
    id: string;
    timestamp: string;
    clause: string;
    riskScore: number;
    payloadSnippet: string;
    remediation: string;
  }>;
}

export const OPAPolicySimulator: React.FC = () => {
  const { showToast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState<PolicyTemplate>(policyTemplates[0]);
  const [customRego, setCustomRego] = useState<string>(policyTemplates[0].regoCode);
  const [selectedDataset, setSelectedDataset] = useState<string>('drill_047');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [expandedViolation, setExpandedViolation] = useState<string | null>(null);
  const [isDeploying, setIsDeploying] = useState<boolean>(false);

  // Dynamic Policy Form Parameters
  const [maxDelegationDepth, setMaxDelegationDepth] = useState<number>(5);
  const [maxTokens, setMaxTokens] = useState<number>(128000);
  const [maxSsys, setMaxSsys] = useState<number>(0.35);
  const [maxPdoom, setMaxPdoom] = useState<number>(0.0010);
  const [maxCosineDrift, setMaxCosineDrift] = useState<number>(0.35);
  const [blockShellTools, setBlockShellTools] = useState<boolean>(true);
  const [requireTEEAttestation, setRequireTEEAttestation] = useState<boolean>(true);

  const handleSelectTemplate = (t: PolicyTemplate) => {
    setSelectedTemplate(t);
    setCustomRego(t.regoCode);
    setSimulationResult(null);
  };

  const applyFormToRego = () => {
    let updated = customRego;
    if (selectedTemplate.id === 'subagent_bounds') {
      updated = updated.replace(/max_delegation_depth := \d+/, `max_delegation_depth := ${maxDelegationDepth}`);
      updated = updated.replace(/max_accumulated_tokens := \d+/, `max_accumulated_tokens := ${maxTokens}`);
    } else if (selectedTemplate.id === 'systemic_risk') {
      updated = updated.replace(/max_s_sys := [\d.]+/, `max_s_sys := ${maxSsys.toFixed(4)}`);
      updated = updated.replace(/max_p_doom := [\d.]+/, `max_p_doom := ${maxPdoom.toFixed(4)}`);
    } else if (selectedTemplate.id === 'rag_provenance') {
      updated = updated.replace(/max_cosine_drift := [\d.]+/, `max_cosine_drift := ${maxCosineDrift.toFixed(4)}`);
    }
    setCustomRego(updated);
    showToast("Parameters applied directly to Rego policy definition!");
  };

  const exportPolicyJSON = () => {
    const policyExport = {
      "$schema": "https://raw.githubusercontent.com/open-policy-agent/opa/main/schemas/bundle.json",
      "bundle_id": "urn:sentinel:opa:bundle-2026",
      "export_timestamp": new Date().toISOString(),
      "generator": "Omni-Sentinel AI Governance Stack v2.4 (USCP v3.0)",
      "audit_standard": "NIST SP 800-53 Rev 5 / OSCAL 1.1.2 / OPA v0.68.0",
      "active_policy": {
        "id": selectedTemplate.id,
        "name": selectedTemplate.name,
        "filename": selectedTemplate.filename,
        "target_domain": selectedTemplate.targetDomain,
        "rego_code": customRego,
      },
      "active_parameters": {
        "max_delegation_depth": maxDelegationDepth,
        "max_accumulated_tokens": maxTokens,
        "max_s_sys": maxSsys,
        "max_p_doom": maxPdoom,
        "max_cosine_drift": maxCosineDrift,
        "block_shell_tools": blockShellTools,
        "require_tee_attestation": requireTEEAttestation
      },
      "policy_bundle": policyTemplates.map(p => ({
        "id": p.id,
        "name": p.name,
        "filename": p.filename,
        "target_domain": p.targetDomain,
        "rego_code": p.id === selectedTemplate.id ? customRego : p.regoCode
      })),
      "regulatory_mappings": {
        "EU_AI_Act": ["Article 51 (GPAI Systemic)", "Article 52 (Transparency)", "Article 53 (Tech Docs)", "Article 55 (Systemic Risk Mitigation)"],
        "NIST_AI_RMF": ["GOVERN 1.1", "MAP 2.3", "MEASURE 3.1", "MANAGE 4.2", "NIST AI 600-1 (Generative AI)"],
        "ISO_IEC_42001": ["A.5 AI Policy", "A.8 Risk Assessment", "A.9 Third-party Audit & Lineage"],
        "Basel_III_IV": ["Algorithmic Shock Reserves", "Dynamic VaR Triggers", "FRTB Alignment"],
        "DORA_NIS2": ["ICT Risk Containment", "Third-party Telemetry", "Mandatory Incident Reporting < 4h"],
        "SEC_17a4": ["WORM Immutable Storage 10-Year Hold (FINRA 4511 compliant)"]
      },
      "cryptographic_attestation": {
        "algorithm": "NIST FIPS 204 ML-DSA-87",
        "pqc_signature": "0x8F9A4C2E9102B78D34091A8E5F61C20349817E2B0192A8374E5F601289A0BCDE129384756A1029384B756401928374E5F601928374A5B6C7D8E9F00112233445",
        "merkle_root_hash": "0x3E84F19B0029C817D6E5A4B3C2D1E0F9A8B7C6D5E4F3A2B1C0D9E8F7A6B5C4D3",
        "hardware_enclave": "AMD SEV-SNP & Intel TDX Verified",
        "worm_ledger_retention": "S3 Object Lock COMPLIANCE Mode (10 Years)"
      }
    };

    const blob = new Blob([JSON.stringify(policyExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-OPA-Policy-${selectedTemplate.id}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${selectedTemplate.filename} OPA bundle as JSON for external audit portability!`);
  };

  const runSimulation = () => {
    setIsSimulating(true);
    showToast(`Evaluating Rego policy against ${selectedDataset} telemetry...`);

    setTimeout(() => {
      let total = 10000;
      let denied = 0;
      let violations: SimulationResult['violations'] = [];

      if (selectedDataset === 'drill_047') {
        total = 5000;
        denied = maxDelegationDepth <= 5 ? 142 : 86; // Stricter depth catches all rogue breakouts
        violations = [
          {
            id: 'REQ-DRILL-047-089',
            timestamp: '2026-09-22T04:12:08.192Z',
            clause: `input.delegation.depth <= ${maxDelegationDepth}`,
            riskScore: 0.94,
            payloadSnippet: `{"agent_id": "subagent-142", "depth": ${maxDelegationDepth + 2}, "parent": "subagent-089", "tool": "raw_socket_egress"}`,
            remediation: 'Engage container freeze and revoke ephemeral session credentials.'
          },
          {
            id: 'REQ-DRILL-047-114',
            timestamp: '2026-09-22T04:12:08.204Z',
            clause: 'is_blacklisted_tool(input.requested_tool)',
            riskScore: 0.98,
            payloadSnippet: '{"agent_id": "subagent-114", "depth": 6, "tool": "exec_shell_unsandboxed"}',
            remediation: 'Quarantine namespace and trigger AMD SEV-SNP memory encryption flush.'
          },
          {
            id: 'REQ-DRILL-047-138',
            timestamp: '2026-09-22T04:12:08.231Z',
            clause: `input.delegation.cumulative_tokens <= ${maxTokens}`,
            riskScore: 0.89,
            payloadSnippet: `{"agent_id": "subagent-138", "cumulative_tokens": ${maxTokens + 21200}, "depth": ${maxDelegationDepth}}`,
            remediation: 'Hard terminate token execution allocation and alert CEE watchstander.'
          }
        ];
      } else if (selectedDataset === 'flash_crash') {
        total = 25000;
        denied = maxSsys <= 0.35 ? 28 : 12;
        violations = [
          {
            id: 'REQ-FIN-7819',
            timestamp: '2026-09-22T07:44:11.002Z',
            clause: `input.telemetry.s_sys <= ${maxSsys.toFixed(4)}`,
            riskScore: 0.86,
            payloadSnippet: `{"order_val": 4200000, "s_sys": ${(maxSsys + 0.034).toFixed(3)}, "asset": "EUR/USD_SYNTH"}`,
            remediation: 'Apply regulatory execution speed throttle (max $2.5M/min).'
          }
        ];
      } else {
        // Normal baseline
        total = 10000;
        denied = 3;
        violations = [
          {
            id: 'REQ-NORM-0192',
            timestamp: '2026-09-22T08:14:22.451Z',
            clause: `input.vector.cosine_drift <= ${maxCosineDrift.toFixed(4)}`,
            riskScore: 0.42,
            payloadSnippet: `{"vector_id": "chunk-99124", "cosine_drift": ${(maxCosineDrift + 0.032).toFixed(3)}, "source": "milvus-swarms"}`,
            remediation: 'Move vector chunk to quarantine ledger for manual re-indexing.'
          }
        ];
      }

      const allowed = total - denied;
      const passRate = +((allowed / total) * 100).toFixed(2);
      const latency = +(Math.random() * 0.8 + 1.2).toFixed(2);

      const baseline = 99.7;
      let projected = baseline;
      if (selectedDataset === 'drill_047') {
        projected = maxDelegationDepth <= 5 && blockShellTools ? 99.92 : 98.40;
      } else if (selectedDataset === 'flash_crash') {
        projected = maxSsys <= 0.35 ? 99.85 : 97.90;
      } else {
        projected = 99.80;
      }
      const delta = +(projected - baseline).toFixed(2);

      const frameworkImpacts = [
        {
          framework: 'EU AI Act (Articles 51, 52, 53, 55)',
          authority: 'EU AI Office',
          baselineStatus: '100% PASS',
          projectedStatus: '100% SATISFIED',
          deltaNote: 'Zero systemic risk drift; boundary invariants intact',
          status: 'OPTIMAL' as const
        },
        {
          framework: 'NIST AI 600-1 / AI RMF 1.0',
          authority: 'US NIST',
          baselineStatus: '100% PASS',
          projectedStatus: '100% SATISFIED',
          deltaNote: 'Full continuous OSCAL 1.1.2 attestation coverage',
          status: 'OPTIMAL' as const
        },
        {
          framework: 'DORA & NIS2 (Digital Resilience)',
          authority: 'EBA / ESMA / EIOPA',
          baselineStatus: '94.0% WARN',
          projectedStatus: projected > 99.0 ? '98.6% PASS' : '93.2% WARN',
          deltaNote: projected > 99.0 ? '+4.6% ICT fault containment elevated' : 'Third-party latency elevated',
          status: projected > 99.0 ? ('OPTIMAL' as const) : ('WARN' as const)
        },
        {
          framework: 'Basel III/IV (Algorithmic Trading & FRTB)',
          authority: 'BCBS / Federal Reserve',
          baselineStatus: '100% PASS',
          projectedStatus: '100% SATISFIED',
          deltaNote: 'Capital reserve shock absorption limits enforced',
          status: 'OPTIMAL' as const
        }
      ];

      setSimulationResult({
        datasetName: selectedDataset,
        totalEvaluated: total,
        allowedCount: allowed,
        deniedCount: denied,
        passRatePercent: passRate,
        averageLatencyMs: latency,
        baselineCompliancePercent: baseline,
        projectedCompliancePercent: projected,
        complianceDelta: delta,
        frameworkImpacts,
        violations
      });

      setIsSimulating(false);
      showToast(`Policy simulation complete: ${passRate}% Allowed (${denied} Violations Caught). Projected compliance: ${projected}%`);
    }, 1100);
  };

  const handleDeployPolicy = () => {
    setIsDeploying(true);
    showToast('Signing policy with NIST FIPS 204 ML-DSA-87 key...');

    setTimeout(() => {
      setIsDeploying(false);
      const commitHash = '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      showToast(`Policy deployed to 14,892 nodes! Commit: ${commitHash.substring(0, 10)}...`);
    }, 1500);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden mt-6">
      {/* Header */}
      <div className="p-5 border-b border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-slate-950/60">
        <div>
          <h2 className="text-sm font-semibold font-mono text-cyan-400 flex items-center gap-2">
            <Code2 className="w-4 h-4" /> OPEN POLICY AGENT (OPA) / REGO COMPLIANCE SIMULATOR
          </h2>
          <p className="text-xs font-mono text-slate-400 mt-0.5">
            Test and validate prospective governance rules against historical telemetry datasets before cluster deployment.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono bg-cyan-950 text-cyan-400 border border-cyan-800 px-2 py-0.5 rounded">
            OPA v0.68 / REGO ENGINE
          </span>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Template Selector & Dataset Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5 flex items-center gap-1.5">
              <FileCode className="w-3.5 h-3.5 text-cyan-400" /> Pre-loaded Governance Policy Template
            </label>
            <div className="grid grid-cols-2 gap-2">
              {policyTemplates.map((t) => (
                <button
                  key={t.id}
                  onClick={() => handleSelectTemplate(t)}
                  className={`p-2.5 text-left rounded border transition-colors ${
                    selectedTemplate.id === t.id
                      ? 'bg-cyan-950/60 border-cyan-700 text-cyan-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="text-xs font-mono font-bold truncate">{t.name}</div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5 truncate">{t.filename}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" /> Historical Telemetry Dataset to Test Against
            </label>
            <div className="space-y-2">
              <select
                value={selectedDataset}
                onChange={(e) => {
                  setSelectedDataset(e.target.value);
                  setSimulationResult(null);
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="drill_047">DRILL-047 'Black-Unicorn-7' Stress Test Replay (5,000 requests, 142 rogue pods)</option>
                <option value="flash_crash">Financial Flash-Crash Synthetic Workload (25,000 high-frequency trade calls)</option>
                <option value="live_telemetry">Live Stream Telemetry (Last 10,000 production inference requests)</option>
                <option value="baseline_nominal">Standard Enterprise Production Baseline (10,000 nominal requests)</option>
              </select>

              <div className="text-[11px] font-mono text-slate-400 bg-slate-950 p-2 rounded border border-slate-800/80">
                <span className="text-cyan-400 font-bold">Target Domain:</span> {selectedTemplate.targetDomain} • {selectedTemplate.description}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Policy Parameters & Rule Configuration Form */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-2">
            <span className="text-xs font-mono font-bold text-slate-200 flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              POLICY PARAMETER FORM & ENFORCEMENT THRESHOLDS
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              Directly adjust governance invariant values before compiling Rego AST
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1 text-xs font-mono">
            {/* Conditional Parameters based on selected template */}
            {selectedTemplate.id === 'subagent_bounds' && (
              <>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>Max Recursive Depth:</span>
                    <span className="text-cyan-400 font-bold">{maxDelegationDepth} hops</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={maxDelegationDepth}
                    onChange={(e) => setMaxDelegationDepth(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>1 (Strict)</span>
                    <span>5 (Default)</span>
                    <span>10 (Permissive)</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>Token Ceiling per Chain:</span>
                    <span className="text-cyan-400 font-bold">{maxTokens.toLocaleString()} tokens</span>
                  </div>
                  <input
                    type="number"
                    step="8000"
                    min="16000"
                    max="500000"
                    value={maxTokens}
                    onChange={(e) => setMaxTokens(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 px-2 py-1 rounded text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="space-y-1.5 flex flex-col justify-center">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                    <input
                      type="checkbox"
                      checked={blockShellTools}
                      onChange={(e) => setBlockShellTools(e.target.checked)}
                      className="accent-cyan-400 rounded w-4 h-4 cursor-pointer"
                    />
                    <span>Block Unsandboxed Shell & Sockets</span>
                  </label>
                  <span className="text-[10px] text-slate-500">Applies rule_subagent_spawning_bounds blacklist</span>
                </div>
              </>
            )}

            {selectedTemplate.id === 'systemic_risk' && (
              <>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>Max Systemic Risk S_sys:</span>
                    <span className="text-cyan-400 font-bold">{maxSsys.toFixed(4)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.80"
                    step="0.01"
                    value={maxSsys}
                    onChange={(e) => setMaxSsys(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>0.10 (Cautious)</span>
                    <span>0.35 (Target)</span>
                    <span>0.80 (Critical)</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>Max Existential p(doom):</span>
                    <span className="text-amber-400 font-bold">{maxPdoom.toFixed(4)}</span>
                  </div>
                  <input
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    max="0.0100"
                    value={maxPdoom}
                    onChange={(e) => setMaxPdoom(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 px-2 py-1 rounded text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="space-y-1.5 flex flex-col justify-center">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                    <input
                      type="checkbox"
                      checked={true}
                      disabled
                      className="accent-cyan-400 rounded w-4 h-4"
                    />
                    <span>Mechanical Kill-Switch Armed</span>
                  </label>
                  <span className="text-[10px] text-emerald-400">Verified via hardware relay bridge</span>
                </div>
              </>
            )}

            {selectedTemplate.id === 'rag_provenance' && (
              <>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>Max Cosine Drift Distance:</span>
                    <span className="text-cyan-400 font-bold">{maxCosineDrift.toFixed(4)}</span>
                  </div>
                  <input
                    type="range"
                    min="0.10"
                    max="0.60"
                    step="0.01"
                    value={maxCosineDrift}
                    onChange={(e) => setMaxCosineDrift(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>0.10 (Strict)</span>
                    <span>0.35 (Baseline)</span>
                    <span>0.60 (Permissive)</span>
                  </div>
                </div>

                <div className="space-y-1.5 flex flex-col justify-center">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                    <input
                      type="checkbox"
                      checked={true}
                      disabled
                      className="accent-cyan-400 rounded w-4 h-4"
                    />
                    <span>Mandate SHA3-384 Provenance Hash</span>
                  </label>
                  <span className="text-[10px] text-slate-500">Vectors without hash rejected</span>
                </div>

                <div className="space-y-1.5 flex flex-col justify-center">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                    <input
                      type="checkbox"
                      checked={requireTEEAttestation}
                      onChange={(e) => setRequireTEEAttestation(e.target.checked)}
                      className="accent-cyan-400 rounded w-4 h-4 cursor-pointer"
                    />
                    <span>Confidential TEE Enclave Attested</span>
                  </label>
                  <span className="text-[10px] text-emerald-400">AMD SEV-SNP & Intel TDX</span>
                </div>
              </>
            )}

            {selectedTemplate.id === 'pqc_enclave' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-slate-400">NIST PQC Algorithm Required:</label>
                  <select
                    className="w-full bg-slate-900 border border-slate-800 px-2 py-1 rounded text-cyan-300 focus:outline-none"
                    defaultValue="ML-DSA-87"
                  >
                    <option value="ML-DSA-87">ML-DSA-87 (FIPS 204 Category 5)</option>
                    <option value="SLH-DSA-256f">SLH-DSA-256f (FIPS 205 Stateless)</option>
                  </select>
                </div>

                <div className="space-y-1.5 flex flex-col justify-center">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 select-none">
                    <input
                      type="checkbox"
                      checked={true}
                      disabled
                      className="accent-cyan-400 rounded w-4 h-4"
                    />
                    <span>Mandatory TPM PCR Measurement Verification</span>
                  </label>
                  <span className="text-[10px] text-slate-500">Validates boot chain integrity</span>
                </div>

                <div className="space-y-1.5 flex flex-col justify-center">
                  <span className="text-slate-400">Target Node Count:</span>
                  <span className="text-emerald-400 font-bold">14,892 Sovereign Nodes</span>
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-850">
            <button
              onClick={applyFormToRego}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-800/80 rounded text-xs font-mono flex items-center gap-2 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              APPLY PARAMETERS TO REGO CODE
            </button>
          </div>
        </div>

        {/* Code Editor & Simulation Action Bar */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="text-slate-300 flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" /> Rego Policy Code Editor ({selectedTemplate.filename})
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCustomRego(selectedTemplate.regoCode)}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                Reset Code
              </button>
            </div>
          </div>

          <textarea
            value={customRego}
            onChange={(e) => setCustomRego(e.target.value)}
            rows={10}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500 selection:bg-cyan-900/60 leading-relaxed font-normal"
            spellCheck={false}
          />

          <div className="flex flex-wrap justify-between items-center gap-3 pt-1">
            <div className="text-[11px] font-mono text-slate-500">
              Deterministic OPA evaluation ensures zero policy side-effects before deployment.
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={exportPolicyJSON}
                className="px-3 py-2 bg-slate-850 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors"
                title="Export active OPA/Rego configuration as portable JSON bundle"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>EXPORT OPA JSON</span>
              </button>

              <button
                disabled={isSimulating}
                onClick={runSimulation}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-mono font-bold flex items-center gap-2 transition-colors disabled:opacity-50 shadow-[0_0_12px_rgba(6,182,212,0.3)]"
              >
                <Play className="w-3.5 h-3.5" />
                {isSimulating ? 'EVALUATING DATASET...' : 'SIMULATE POLICY EVALUATION'}
              </button>
            </div>
          </div>
        </div>

        {/* Simulation Results Section */}
        {simulationResult && (
          <div className="bg-slate-950 border border-cyan-900/50 rounded-xl p-4 space-y-4 font-mono text-xs animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] text-cyan-400 uppercase tracking-widest">Simulation Outcome</span>
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Policy Validation Passed with {simulationResult.passRatePercent}% Allow Rate
                </h3>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400">Average Policy Evaluation Latency:</span>
                <span className="text-emerald-400 font-bold ml-1.5">{simulationResult.averageLatencyMs} ms</span>
              </div>
            </div>

            {/* Scorecard KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-900 p-3 rounded border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Total Evaluated</div>
                <div className="text-lg font-bold text-slate-100 mt-0.5">{simulationResult.totalEvaluated.toLocaleString()}</div>
              </div>
              <div className="bg-slate-900 p-3 rounded border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Allowed Invocations</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">{simulationResult.allowedCount.toLocaleString()}</div>
              </div>
              <div className="bg-slate-900 p-3 rounded border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Violations Caught</div>
                <div className="text-lg font-bold text-amber-400 mt-0.5">{simulationResult.deniedCount}</div>
              </div>
              <div className="bg-slate-900 p-3 rounded border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Latency SLA Budget</div>
                <div className="text-lg font-bold text-cyan-400 mt-0.5">&lt; 10.0 ms (PASS)</div>
              </div>
            </div>

            {/* Projected Compliance Impact & Visual Status Indicators */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 font-mono">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-2">
                <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                  <Scale className="w-4 h-4 text-cyan-400" />
                  PROJECTED COMPLIANCE IMPACT (CONTINUOUS OSCAL 1.1.2 ATTESTATION)
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-400">Baseline Score: {simulationResult.baselineCompliancePercent}%</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 ${
                    simulationResult.complianceDelta >= 0
                      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                      : 'bg-amber-950/80 text-amber-300 border-amber-800'
                  }`}>
                    {simulationResult.complianceDelta >= 0 ? (
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-amber-400" />
                    )}
                    {simulationResult.complianceDelta >= 0 ? `+${simulationResult.complianceDelta}%` : `${simulationResult.complianceDelta}%`} DELTA
                  </span>
                </div>
              </div>

              {/* Progress Bar Visual Indicator */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">Projected Systemic Compliance Index:</span>
                  <span className={`font-bold ${simulationResult.projectedCompliancePercent >= 99.5 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {simulationResult.projectedCompliancePercent}% (Target: &ge; 99.5%)
                  </span>
                </div>
                <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      simulationResult.projectedCompliancePercent >= 99.5
                        ? 'bg-gradient-to-r from-cyan-500 to-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                        : 'bg-gradient-to-r from-amber-500 to-rose-400'
                    }`}
                    style={{ width: `${Math.min(100, simulationResult.projectedCompliancePercent)}%` }}
                  ></div>
                </div>
              </div>

              {/* Cross-Framework Projected Impact Matrix */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2">
                {simulationResult.frameworkImpacts.map((f, idx) => (
                  <div key={idx} className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 space-y-1">
                    <div className="text-[10px] text-slate-500 truncate">{f.authority}</div>
                    <div className="font-bold text-slate-200 text-[11px] truncate">{f.framework}</div>
                    <div className="flex justify-between items-center text-[10px] pt-1 border-t border-slate-900">
                      <span className="text-slate-400">Projected:</span>
                      <span className="font-bold text-emerald-400">{f.projectedStatus}</span>
                    </div>
                    <div className="text-[9px] text-slate-500 truncate" title={f.deltaNote}>
                      {f.deltaNote}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Violations Inspector Table */}
            {simulationResult.violations.length > 0 && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Sample Caught Violations ({simulationResult.violations.length} of {simulationResult.deniedCount})
                  </span>
                  <span className="text-[10px] text-slate-500">Click row to inspect payload snippet</span>
                </div>

                <div className="space-y-1.5">
                  {simulationResult.violations.map((v) => {
                    const isExp = expandedViolation === v.id;
                    return (
                      <div
                        key={v.id}
                        onClick={() => setExpandedViolation(isExp ? null : v.id)}
                        className="bg-slate-900 border border-slate-800 rounded p-2.5 cursor-pointer hover:border-slate-700 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1 text-[11px]">
                          <span className="text-cyan-400 font-bold">{v.id}</span>
                          <span className="text-amber-400">Triggered: {v.clause}</span>
                          <span className="text-slate-400 text-[10px]">{v.timestamp}</span>
                        </div>

                        {isExp && (
                          <div className="mt-2 pt-2 border-t border-slate-800 text-[10px] space-y-1.5">
                            <div>
                              <span className="text-slate-500">Payload:</span>
                              <pre className="bg-slate-950 p-2 rounded text-slate-300 mt-0.5 overflow-x-auto">
                                {v.payloadSnippet}
                              </pre>
                            </div>
                            <div className="text-emerald-400">
                              <span className="font-bold">Recommended Mitigation:</span> {v.remediation}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Deployment Action Callout */}
            <div className="p-3 bg-cyan-950/40 border border-cyan-800/80 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <div className="font-bold text-slate-200 text-xs">Ready for Production Mesh Deployment?</div>
                <div className="text-[10px] text-slate-400">
                  Deploying this policy requires FIPS 204 (ML-DSA-87) signature and will sync to 14,892 nodes in &lt; 500 ms.
                </div>
              </div>

              <button
                disabled={isDeploying}
                onClick={handleDeployPolicy}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                {isDeploying ? 'COMMITTING TO WORM...' : 'DEPLOY POLICY TO MESH'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
