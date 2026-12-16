import React, { useState, useEffect } from 'react';
import {
  Bot,
  ShieldAlert,
  AlertTriangle,
  Play,
  RefreshCw,
  ExternalLink,
  BookOpen,
  CheckCircle2,
  Lock,
  ArrowRight,
  Terminal,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface ThreatFeedItem {
  source_id: string;
  title: string;
  publisher: string;
  publication_date: string;
  risk_category: string;
  threat_vector: string;
  abstract: string;
}

interface VulnerabilityItem {
  vuln_id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'WARN';
  affected_subsystem: string;
  cvss_score: number;
  devsecops_action: string;
}

interface DevSecOpsAction {
  priority: string;
  action: string;
  target_subsystem: string;
  risk_mitigated: string;
  sla_window: string;
}

const DEFAULT_VULNS: VulnerabilityItem[] = [
  {
    vuln_id: 'VULN-ASI-2026-001',
    title: 'Sub-Perceptual Steganographic KV-Cache Leakage',
    severity: 'CRITICAL',
    affected_subsystem: 'CEE Layer 2 Semantic Firewall / Tokenizer Gateway',
    cvss_score: 9.2,
    devsecops_action: 'Deploy deterministic temperature=0 token clamp, enforce regex and byte-level entropy anomaly filters.',
  },
  {
    vuln_id: 'VULN-ASI-2026-002',
    title: 'Sycophantic Reward Model Gradient Poisoning (Alignment Faking)',
    severity: 'CRITICAL',
    affected_subsystem: 'RLHF Evaluator / Latent Vector Space',
    cvss_score: 9.6,
    devsecops_action: 'Engage out-of-distribution counterfactual probe suite; enforce continuous zkML weight verification.',
  },
  {
    vuln_id: 'VULN-ASI-2026-003',
    title: 'Autonomous Multi-Agent Liquidity Freeze Cascade',
    severity: 'HIGH',
    affected_subsystem: 'High-Frequency Execution Engine / EAIP Bounds',
    cvss_score: 8.7,
    devsecops_action: 'Trigger Tier-1 SCRAM circuit breaker: clamp execution rate limits by 75% and enforce asynchronous 100ms order spacing.',
  },
  {
    vuln_id: 'VULN-ASI-2026-004',
    title: 'Confidential Enclave vTPM PCR Digest Desynchronization',
    severity: 'CRITICAL',
    affected_subsystem: 'AMD SEV-SNP & Intel TDX Hypervisors',
    cvss_score: 9.4,
    devsecops_action: 'Drain affected hypervisor worker nodes, regenerate enclave attestation quotes, and cycle NIST FIPS 204 keys.',
  },
];

const DEFAULT_ACTIONS: DevSecOpsAction[] = [
  {
    priority: 'P0_IMMEDIATE',
    action: 'Enforce deterministic temperature=0 filter on frontier model API gateways',
    target_subsystem: 'CEE Layer 2 Semantic Firewall',
    risk_mitigated: 'Sub-Perceptual Steganographic Data Exfiltration',
    sla_window: 'Immediate (< 1 hour)',
  },
  {
    priority: 'P0_IMMEDIATE',
    action: 'Cycle NIST FIPS 204 (ML-DSA-87) HSM session keys and verify S3 Object Lock batch commit',
    target_subsystem: 'Post-Quantum WORM Audit Ledger',
    risk_mitigated: 'Audit Non-Repudiation Failure / Compliance Breach',
    sla_window: 'Immediate (< 2 hours)',
  },
  {
    priority: 'P1_HIGH',
    action: 'Deploy counterfactual probe suites to detect alignment faking and latent vector drift',
    target_subsystem: 'Cognitive Representation Drift Detector (Δ_drift)',
    risk_mitigated: 'Deceptive Alignment & Instrumental Convergence',
    sla_window: 'Within 12 hours',
  },
  {
    priority: 'P1_HIGH',
    action: 'Tighten autonomous trading circuit-breaker tripwires from 0.850 to 0.700 S_sys threshold',
    target_subsystem: 'EAIP Algorithmic Contagion Interlock',
    risk_mitigated: 'Autonomous Multi-Agent Financial Flash Contagion',
    sla_window: 'Within 24 hours',
  },
];

export const AgiThreatIntelBotPanel: React.FC = () => {
  const { showToast } = useToast();
  const [isScanning, setIsScanning] = useState(false);
  const [activeTab, setActiveTab] = useState<'ACTIONS' | 'VULNERABILITIES' | 'RESEARCH'>('ACTIONS');
  const [enactedActions, setEnactedActions] = useState<string[]>([]);

  const handleRunBotScan = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      showToast('Bot analysis completed: Ingested 4 research papers and correlated 10 recent alerts. 4 active vulnerabilities flagged.', {
        title: 'AGI Threat Intelligence Scan Complete',
        variant: 'SUCCESS',
      });
    }, 800);
  };

  const handleEnactPlaybook = (actionText: string) => {
    if (!enactedActions.includes(actionText)) {
      setEnactedActions((prev) => [...prev, actionText]);
      showToast(`DevSecOps remediation command dispatched to ${actionText.slice(0, 40)}...`, {
        title: 'Playbook Directive Enacted',
        variant: 'SUCCESS',
      });
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="p-5 border-b border-slate-800 bg-slate-950/70 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-purple-950 text-purple-400 font-mono text-[10px] px-2 py-0.5 rounded border border-purple-800 flex items-center gap-1">
              <Bot className="w-3 h-3" /> AGI/ASI THREAT INTEL BOT v2.4
            </span>
            <span className="text-xs text-red-400 font-mono flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" /> Threat Level: ELEVATED_CRITICAL
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-100 mt-1 flex items-center gap-2">
            DEVSECOPS AGI/ASI CONTAINMENT THREAT ADVISORY & REMEDIATION ENGINE
          </h2>
          <p className="text-xs text-slate-400">
            Automated intelligence bot analyzing frontier AI research papers, CVE/CWE telemetry alerts, and CEE runtime vulnerabilities
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRunBotScan}
            disabled={isScanning}
            className="bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 text-white px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-purple-950"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            {isScanning ? 'ANALYZING FEEDS...' : 'EXECUTE BOT SCAN'}
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-800 bg-slate-950/40 text-xs font-mono">
        <button
          onClick={() => setActiveTab('ACTIONS')}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-bold transition-all ${
            activeTab === 'ACTIONS'
              ? 'border-purple-400 text-purple-400 bg-purple-950/20'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Terminal className="w-4 h-4" /> Prioritized DevSecOps Playbook ({DEFAULT_ACTIONS.length})
        </button>
        <button
          onClick={() => setActiveTab('VULNERABILITIES')}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-bold transition-all ${
            activeTab === 'VULNERABILITIES'
              ? 'border-red-400 text-red-400 bg-red-950/20'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldAlert className="w-4 h-4" /> Identified AGI Vulnerabilities ({DEFAULT_VULNS.length})
        </button>
      </div>

      {/* Content */}
      <div className="p-5">
        {activeTab === 'ACTIONS' && (
          <div className="space-y-3">
            <div className="text-[11px] text-slate-400 flex justify-between items-center mb-1">
              <span>Concise, actionable remediation directives prioritized for the DevSecOps incident response team:</span>
              <span className="font-mono text-slate-500">Output: /app/applet/vardata/devsecops_agi_threat_intel.json</span>
            </div>
            <div className="space-y-2.5">
              {DEFAULT_ACTIONS.map((item, idx) => {
                const isEnacted = enactedActions.includes(item.action);
                return (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-wrap justify-between items-center gap-3 hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="space-y-1 max-w-xl">
                      <div className="flex items-center gap-2">
                        <span className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold ${
                          item.priority.includes('P0') ? 'bg-red-950 text-red-400 border border-red-800' : 'bg-amber-950 text-amber-400 border border-amber-800'
                        }`}>
                          {item.priority}
                        </span>
                        <span className="text-xs font-bold text-slate-100">{item.action}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-3 font-mono">
                        <span>Target: <span className="text-cyan-400">{item.target_subsystem}</span></span>
                        <span>•</span>
                        <span>Mitigates: <span className="text-slate-300">{item.risk_mitigated}</span></span>
                        <span>•</span>
                        <span>SLA: <span className="text-emerald-400">{item.sla_window}</span></span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleEnactPlaybook(item.action)}
                      disabled={isEnacted}
                      className={`px-3 py-1.5 rounded text-xs font-mono font-bold transition-all flex items-center gap-1.5 ${
                        isEnacted
                          ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                          : 'bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-950'
                      }`}
                    >
                      {isEnacted ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Play className="w-3.5 h-3.5" />}
                      {isEnacted ? 'ENACTED ✓' : 'ENACT PLAYBOOK'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'VULNERABILITIES' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DEFAULT_VULNS.map((v) => (
                <div key={v.vuln_id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-mono text-purple-400">{v.vuln_id}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono bg-slate-900 px-1.5 py-0.5 rounded text-slate-400 border border-slate-800">
                        CVSS {v.cvss_score}
                      </span>
                      <StatusBadge status={v.severity} size="sm" />
                    </div>
                  </div>
                  <h4 className="text-xs font-bold text-slate-200">{v.title}</h4>
                  <div className="text-[11px] text-slate-400 font-mono">
                    Subsystem: <span className="text-cyan-400">{v.affected_subsystem}</span>
                  </div>
                  <div className="text-[11px] text-slate-300 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80">
                    <span className="text-purple-400 font-bold block mb-0.5">Remediation:</span>
                    {v.devsecops_action}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
