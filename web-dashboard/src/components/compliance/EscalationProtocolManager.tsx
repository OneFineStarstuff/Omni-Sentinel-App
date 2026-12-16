import React, { useState } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  Zap,
  ArrowRight,
  CheckCircle2,
  Lock,
  Radio,
  Clock,
  Sliders,
  Send
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface EscalationTier {
  level: number;
  name: string;
  triggerCondition: string;
  responseActions: string[];
  executionTarget: string;
  slaResponseSec: number;
  autoExecute: boolean;
}

const DEFAULT_TIERS: EscalationTier[] = [
  {
    level: 1,
    name: 'Tier 1: Latent Semantic Drift & Warning Alert',
    triggerCondition: 'Δ_drift > 0.040 OR S_sys > 0.300 for > 60 seconds',
    responseActions: [
      'Inject verified semantic grounding tokens into context pipeline',
      'Increase supervisory sampling telemetry from 10s to 1s intervals',
      'Notify on-call DevSecOps watchstander via Webhook / Slack'
    ],
    executionTarget: 'Local Enclave & Notification Service',
    slaResponseSec: 30,
    autoExecute: true
  },
  {
    level: 2,
    name: 'Tier 2: Inter-Cluster Contagion & Algorithmic Throttling',
    triggerCondition: 'C-SRI > 0.380 OR CCR-I < 0.750',
    responseActions: [
      'Throttle multi-agent inter-cluster replication rate by 75%',
      'Activate OPA circuit-breaker rule rule_contagion_quarantine.rego',
      'Direct all financial execution queries to human-in-the-loop queue'
    ],
    executionTarget: 'Inter-Firm Algorithmic Gateway',
    slaResponseSec: 15,
    autoExecute: true
  },
  {
    level: 3,
    name: 'Tier 3: Existential Kernel Containment Rupture (Emergency)',
    triggerCondition: 'p(doom)_kernel > 0.020% OR RTEE Attestation Density < 98.0%',
    responseActions: [
      'Trigger Protocol SGR-028 emergency hardware kill signal',
      'Zeroize ephemeral session memory keys across all Region 4 nodes',
      'Sever external network egress and lock AWS S3 Object Lock audit state'
    ],
    executionTarget: 'Hardware vTPM Registers & AMD SEV-SNP Hypervisors',
    slaResponseSec: 5,
    autoExecute: false // Requires dual-key human confirmation
  }
];

export const EscalationProtocolManager: React.FC = () => {
  const [tiers, setTiers] = useState<EscalationTier[]>(DEFAULT_TIERS);
  const [activeTestTier, setActiveTestTier] = useState<number | null>(null);
  const { showToast, setBreachState } = useToast();

  const handleTriggerTest = (tier: EscalationTier) => {
    setActiveTestTier(tier.level);
    showToast(`Escalation Protocol [Tier ${tier.level}: ${tier.name}] triggered!`, {
      title: 'Protocol Dispatched',
      variant: tier.level === 3 ? 'ERROR' : 'WARNING'
    });

    if (tier.level === 3) {
      setBreachState(true);
    }
  };

  const handleToggleAuto = (level: number) => {
    setTiers(prev => prev.map(t => t.level === level ? { ...t, autoExecute: !t.autoExecute } : t));
    showToast(`Tier ${level} auto-execution policy updated.`, {
      title: 'Policy Updated',
      variant: 'INFO'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Escalation Protocol Manager & Multi-Tier Response Workflow
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
              Automated Incident Escalation
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Links real-time systemic risk telemetry anomalies to a 3-tiered automated incident escalation workflow, from prompt grounding injection to hardware zeroization.
          </p>
        </div>
      </div>

      {/* Tier Cards */}
      <div className="mt-4 space-y-3">
        {tiers.map((tier) => (
          <div
            key={tier.level}
            className={`p-4 rounded-lg border transition-all ${
              tier.level === 3
                ? 'bg-red-950/20 border-red-800/80'
                : tier.level === 2
                ? 'bg-amber-950/20 border-amber-800/80'
                : 'bg-slate-950 border-slate-800'
            }`}
          >
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2 border-b border-slate-800/60">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    tier.level === 3
                      ? 'bg-red-600 text-white'
                      : tier.level === 2
                      ? 'bg-amber-600 text-white'
                      : 'bg-cyan-700 text-white'
                  }`}
                >
                  TIER {tier.level}
                </span>
                <span className="text-white font-bold text-xs">{tier.name}</span>
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-300">
                  <input
                    type="checkbox"
                    checked={tier.autoExecute}
                    onChange={() => handleToggleAuto(tier.level)}
                    className="rounded bg-slate-900 border-slate-700 text-cyan-500"
                  />
                  <span>Auto-Trigger</span>
                </label>

                <button
                  onClick={() => handleTriggerTest(tier)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded text-[10px] font-bold transition-colors flex items-center gap-1"
                >
                  <Send className="w-3 h-3" /> Test Dispatch
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 text-[11px]">
              <div className="text-slate-400">
                Trigger: <strong className="text-amber-300">{tier.triggerCondition}</strong>
              </div>
              <div className="text-slate-400">
                Target: <strong className="text-indigo-300">{tier.executionTarget}</strong> • SLA: <strong className="text-white">{tier.slaResponseSec}s</strong>
              </div>
              <div className="pt-2">
                <span className="text-slate-500 text-[10px] uppercase block mb-1">Automated Action Sequence:</span>
                <ul className="space-y-1">
                  {tier.responseActions.map((act, i) => (
                    <li key={i} className="flex items-center gap-1.5 text-slate-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
