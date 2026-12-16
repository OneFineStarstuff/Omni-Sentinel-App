import React, { useState } from 'react';
import {
  Bell,
  Scale,
  ShieldAlert,
  Globe,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Send,
  ExternalLink,
  Lock,
  Mail
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import { telemetry } from '../../data/mockData';

export interface RegionalRegulatoryRule {
  id: string;
  region: 'EU' | 'US_FED' | 'UK_FCA' | 'SG_HK' | 'GIEN_INTERSTELLAR';
  framework: string;
  regulatoryBody: string;
  enforcedMetric: string;
  regionalLimit: number;
  currentValue: number;
  escalationWorkflow: string;
  auditorDispatchEmail: string;
  autoTriggerIncident: boolean;
  activeStatus: 'NOMINAL' | 'WARNING' | 'BREACH';
}

const REGIONAL_RULES: RegionalRegulatoryRule[] = [
  {
    id: 'REG-EU-01',
    region: 'EU',
    framework: 'EU AI Act (2024/1689) Article 9',
    regulatoryBody: 'EU AI Office (Brussels)',
    enforcedMetric: 'Composite Systemic Risk (S_sys)',
    regionalLimit: 0.350,
    currentValue: 0.285,
    escalationWorkflow: 'Submit Annex IV Technical File & Notify National Supervisory Authority within 72h',
    auditorDispatchEmail: 'supervision@ai-office.europa.eu',
    autoTriggerIncident: true,
    activeStatus: 'NOMINAL'
  },
  {
    id: 'REG-US-02',
    region: 'US_FED',
    framework: 'Federal Reserve SR 11-7 / SR 26-2 & FSOC',
    regulatoryBody: 'Federal Reserve Board & FSOC (Washington, DC)',
    enforcedMetric: 'Contagion Risk Index (C-SRI)',
    regionalLimit: 0.400,
    currentValue: 0.415,
    escalationWorkflow: 'Mandatory Model Risk Capital Surcharge Escalation & Trading Throttle',
    auditorDispatchEmail: 'mrm-supervision@frb.gov',
    autoTriggerIncident: true,
    activeStatus: 'BREACH'
  },
  {
    id: 'REG-UK-03',
    region: 'UK_FCA',
    framework: 'FCA SMCR & Consumer Duty Outcome 4',
    regulatoryBody: 'Financial Conduct Authority (London)',
    enforcedMetric: 'Representation Drift (Δ_drift)',
    regionalLimit: 0.050,
    currentValue: 0.054,
    escalationWorkflow: 'Designate Senior Management Function (SMF24) Personal Attestation Log',
    auditorDispatchEmail: 'algorithmic-supervision@fca.org.uk',
    autoTriggerIncident: true,
    activeStatus: 'BREACH'
  },
  {
    id: 'REG-SG-04',
    region: 'SG_HK',
    framework: 'MAS FEAT Principles & HKMA Fintech 2030 AI²',
    regulatoryBody: 'Monetary Authority of Singapore / HKMA',
    enforcedMetric: 'Fairness Demographic Parity (ECOA)',
    regionalLimit: 0.800,
    currentValue: 0.962,
    escalationWorkflow: 'Submit Model Explainability Audit & Recalibrate Scoring Weights',
    auditorDispatchEmail: 'fintech_supervision@mas.gov.sg',
    autoTriggerIncident: false,
    activeStatus: 'NOMINAL'
  },
  {
    id: 'REG-GIEN-05',
    region: 'GIEN_INTERSTELLAR',
    framework: 'Protocol SGR-028 & CFE-1.0 Treaty',
    regulatoryBody: 'GIEN Interstellar Supervisory Council',
    enforcedMetric: 'Existential Containment p(doom)_kernel',
    regionalLimit: 0.0500,
    currentValue: 0.0015,
    escalationWorkflow: 'Broadcast Protocol SGR-028 Zero-Trust Quarantine via FIPS 204 ML-DSA Signal',
    auditorDispatchEmail: 'watchstander@gien-planetary.org',
    autoTriggerIncident: true,
    activeStatus: 'NOMINAL'
  }
];

export const AutomatedRegulatoryAlerting: React.FC = () => {
  const [rules, setRules] = useState<RegionalRegulatoryRule[]>(REGIONAL_RULES);
  const { showToast } = useToast();

  const handleDispatchAuditorAlert = (rule: RegionalRegulatoryRule) => {
    showToast(`Dispatched formal regulatory compliance alert to ${rule.auditorDispatchEmail} under ${rule.framework}.`, {
      title: 'Auditor Workflow Dispatched',
      variant: rule.activeStatus === 'BREACH' ? 'ERROR' : 'INFO'
    });
  };

  const handleToggleAuto = (id: string) => {
    setRules(prev => prev.map(r => r.id === id ? { ...r, autoTriggerIncident: !r.autoTriggerIncident } : r));
    showToast('Updated regional automatic workflow trigger policy.', {
      title: 'Policy Updated',
      variant: 'SUCCESS'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Automated Regional Regulatory Alerting & Auditor Workflows
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
              Cross-Jurisdictional Hooks
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Hooks systemic risk telemetry thresholds into regional regulatory mandates (EU AI Act, US Fed SR 11-7, UK FCA SMCR, MAS/HKMA, Protocol SGR-028). Dispatches automated compliance workflows when limits are breached.
          </p>
        </div>
      </div>

      {/* Regional Compliance Rules Grid */}
      <div className="mt-4 space-y-3">
        {rules.map((rule) => {
          const isBreached = rule.activeStatus === 'BREACH';

          return (
            <div
              key={rule.id}
              className={`p-3.5 rounded-lg border transition-all ${
                isBreached
                  ? 'bg-red-950/20 border-red-800/80'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2 border-b border-slate-800/60">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-cyan-300">
                    [{rule.region}]
                  </span>
                  <span className="font-bold text-white text-xs">{rule.framework}</span>
                  <span className="text-[10px] text-slate-500">({rule.regulatoryBody})</span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isBreached
                        ? 'bg-red-950 text-red-300 border border-red-800'
                        : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    }`}
                  >
                    {isBreached ? 'REGULATORY BREACH' : 'COMPLIANT'}
                  </span>

                  <label className="flex items-center gap-1.5 cursor-pointer text-[10px] text-slate-300 ml-2">
                    <input
                      type="checkbox"
                      checked={rule.autoTriggerIncident}
                      onChange={() => handleToggleAuto(rule.id)}
                      className="rounded bg-slate-900 border-slate-700 text-cyan-500"
                    />
                    <span>Auto-Dispatch</span>
                  </label>
                </div>
              </div>

              <div className="mt-2.5 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-[11px]">
                <div className="space-y-1">
                  <div className="text-slate-400">
                    Enforced Index: <strong className="text-white">{rule.enforcedMetric}</strong> • Observed: <strong className={isBreached ? 'text-red-400 font-bold' : 'text-emerald-400'}>{rule.currentValue}</strong> (Limit: {rule.regionalLimit})
                  </div>
                  <div className="text-slate-400">
                    Mandated Workflow: <span className="text-amber-300 font-bold">{rule.escalationWorkflow}</span>
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    onClick={() => handleDispatchAuditorAlert(rule)}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded text-xs font-bold transition-colors flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Dispatch Notice</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
