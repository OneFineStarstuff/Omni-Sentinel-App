import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  GitCommit,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Lock,
  FileCode2,
  Download,
  Cpu,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export interface TrustGate {
  id: string;
  gateName: string;
  workflowStep: string;
  artifactPath: string;
  buildStatus: 'PASSING' | 'WARNING' | 'FAILING';
  lastDuration: string;
  commitRef: string;
  euAiActArt17Ref: string;
  doraObligationRef: string;
  evidenceSummary: string;
  blocking: boolean;
}

const CI_TRUST_GATES: TrustGate[] = [
  {
    id: 'GATE-01',
    gateName: 'OSCAL 1.1.2 SSP & Annex IV Technical Doc Gate',
    workflowStep: 'python3 ci/eu_ai_dora_trust_gate.py --strict --out vardata/ci_eu_trust_report.json',
    artifactPath: 'ci/eu_ai_dora_trust_gate.py',
    buildStatus: 'PASSING',
    lastDuration: '14s',
    commitRef: 'main@a84f21c',
    euAiActArt17Ref: 'Art. 17(1)(a),(e) — Regulatory Compliance Strategy & Annex IV Tech Docs',
    doraObligationRef: 'Art. 6(1)–(4) — Documented ICT Risk Management Framework (RTS 2024/1774)',
    evidenceSummary:
      '466/472 OSCAL controls verified (98.7%); SHA3-384 & FIPS 204 ML-DSA-87 signed report emitted.',
    blocking: true,
  },
  {
    id: 'GATE-02',
    gateName: 'OPA-Rego EU AI Act & DORA Policy Evaluation',
    workflowStep: 'opa eval -d policy/eu_dora_ai_act.rego -i vardata/ci_eu_trust_report.json',
    artifactPath: 'policy/eu_dora_ai_act.rego',
    buildStatus: 'PASSING',
    lastDuration: '0.18ms/rule',
    commitRef: 'main@a84f21c',
    euAiActArt17Ref: 'Art. 17(1)(b),(g) — Design Quality Control & Risk Management Procedures',
    doraObligationRef: 'Art. 9(2) & Art. 25 — ICT Protection, Prevention & Resilience Testing',
    evidenceSummary:
      '184 OPA-Rego policies active; S_sys <= 0.350, Delta_drift <= 0.045, and RTEE >= 99.50% enforced.',
    blocking: true,
  },
  {
    id: 'GATE-03',
    gateName: 'Hardware TEE / TPM PCR_MATCH=TRUE Attestation',
    workflowStep: 'python3 tee_tpm_attestation_monitor.py --check-once',
    artifactPath: 'tee_tpm_attestation_monitor.py',
    buildStatus: 'PASSING',
    lastDuration: '1.0ms mean',
    commitRef: 'main@a84f21c',
    euAiActArt17Ref: 'Art. 17(1)(d) & Art. 15 — Verification, Accuracy & Cybersecurity Robustness',
    doraObligationRef: 'Art. 9(3)–(4) — Cryptographic Integrity & Enclave Access Control',
    evidenceSummary:
      '7/7 local hardware enclaves verified PCR_MATCH=TRUE; 48-node RTEE mesh baseline 99.94%.',
    blocking: true,
  },
  {
    id: 'GATE-04',
    gateName: 'PQC WORM S3 Object Lock Cadence Gate',
    workflowStep: 'python3 pqc_worm_logger_monitor.py --check-once',
    artifactPath: 'pqc_worm_logger_monitor.py',
    buildStatus: 'WARNING',
    lastDuration: '38ms commit',
    commitRef: 'cron/15m-pending',
    euAiActArt17Ref: 'Art. 17(1)(l) & Art. 12 — Automated Record-Keeping & Traceability Logs',
    doraObligationRef: 'Art. 12(1)–(2) — Immutable Backup, Retention & Recovery Policies',
    evidenceSummary:
      'Monitor flagged overdue WORM batch (ALT-WORM-792510); automated 15m cluster CronJob binding required.',
    blocking: true,
  },
  {
    id: 'GATE-05',
    gateName: 'Governance Cockpit TypeScript & Vite Bundle Gate',
    workflowStep: 'vite build web-dashboard --config web-dashboard/vite.config.ts',
    artifactPath: '.github/workflows/sentinel-ci-trust-backbone.yml',
    buildStatus: 'PASSING',
    lastDuration: '20.5s',
    commitRef: 'main@a84f21c',
    euAiActArt17Ref: 'Art. 17(1)(f),(h) — Post-Market Monitoring & Human Oversight Cockpit',
    doraObligationRef: 'Art. 24–25 — Digital Operational Resilience Software Testing Program',
    evidenceSummary:
      '3,764+ UI modules bundled cleanly; legacy tsc debt quarantined pending Q4 strict-mode closure.',
    blocking: true,
  },
  {
    id: 'GATE-06',
    gateName: 'GIEN-ZTAI-02 Constant-Time Liboqs & SLSA L4',
    workflowStep: 'cosign verify --pqc-mldsa87 && sentinel_continuous_telemetry_watcher.py --once',
    artifactPath: 'sentinel_continuous_telemetry_watcher.py',
    buildStatus: 'WARNING',
    lastDuration: '148ms probe',
    commitRef: 'edge-r4/87pct',
    euAiActArt17Ref: 'Art. 17(1)(c),(j) — Resource Management, Incident Escalation & Accountability',
    doraObligationRef: 'Art. 28 — ICT Third-Party Supply Chain & Patch Governance',
    evidenceSummary:
      '87% fleet patched to liboqs-gien-v3.1.2-ct; final 13% Region-4 edge vTPM rollout active (endpoint 503 degraded).',
    blocking: false,
  },
];

export const CITrustBackbone: React.FC = () => {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'ALL' | 'PASSING' | 'WARNING' | 'FAILING'>('ALL');
  const [selectedGateId, setSelectedGateId] = useState<string>(CI_TRUST_GATES[0].id);

  const visibleGates = CI_TRUST_GATES.filter(
    (g) => filter === 'ALL' || g.buildStatus === filter
  );
  const selectedGate =
    CI_TRUST_GATES.find((g) => g.id === selectedGateId) || CI_TRUST_GATES[0];

  const passingCount = CI_TRUST_GATES.filter((g) => g.buildStatus === 'PASSING').length;
  const warningCount = CI_TRUST_GATES.filter((g) => g.buildStatus === 'WARNING').length;

  const handleExportEvidence = () => {
    const payload = {
      generatedAtUtc: new Date().toISOString(),
      backbone: 'Omni-Sentinel CI Trust Backbone v2.4 (Governance Plane)',
      euAiActArticle: 'Regulation (EU) 2024/1689 Article 17 (QMS)',
      doraObligations: 'Regulation (EU) 2022/2554 Arts. 5-16, 24-28',
      gates: CI_TRUST_GATES,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ci-trust-backbone-eu-art17-dora-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported CI Trust Backbone integrity matrix (EU AI Act Art. 17 + DORA).', {
      title: 'CI Trust Evidence Downloaded',
      variant: 'SUCCESS',
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="ci-trust-backbone"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <GitCommit className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-cyan-300">
              CI Trust Backbone — EU AI Act Art. 17 &amp; DORA ICT Risk Integrity Gates
            </h2>
            <StatusBadge
              status={warningCount > 0 ? 'WARNING' : 'VERIFIED'}
              text={`${passingCount}/${CI_TRUST_GATES.length} GATES PASSING`}
              size="sm"
            />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Maps active Omni-Sentinel CI/CD pipeline integrity gates directly to EU AI Act Article 17 Quality Management System obligations and DORA ICT risk management &amp; testing rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          {(['ALL', 'PASSING', 'WARNING', 'FAILING'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                filter === st
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            data-testid="export-ci-trust-btn"
            onClick={handleExportEvidence}
            className="px-3 py-1 rounded bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200 border border-indigo-600 font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Gate Matrix
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">EU AI ACT ART. 17 QMS GATES</div>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">6 / 6 MAPPED</div>
          <div className="text-[10px] text-slate-500">Blocking release enforcement</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">DORA ICT RISK &amp; RESILIENCE</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5">ARTS. 5–16, 24–28</div>
          <div className="text-[10px] text-slate-500">RTS (EU) 2024/1774 aligned</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">ACTIVE ATTENTION ITEMS</div>
          <div className="text-lg font-bold text-amber-400 mt-0.5">{warningCount} WARNING(S)</div>
          <div className="text-[10px] text-slate-500">WORM cron + ZTAI-02 edge 13%</div>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="text-[10px] text-slate-400">CRYPTOGRAPHIC SIGNING</div>
          <div className="text-lg font-bold text-indigo-300 mt-0.5">FIPS 204 ML-DSA-87</div>
          <div className="text-[10px] text-slate-500">SHA3-384 + SLSA Level 4</div>
        </div>
      </div>

      {/* Gate Table & Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-2 font-mono text-xs">
          {visibleGates.length === 0 ? (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center text-slate-400">
              No CI/CD integrity gates currently match status filter <span className="text-cyan-300 font-bold">{filter}</span>.
            </div>
          ) : (
            visibleGates.map((gate) => {
              const isSelected = gate.id === selectedGate.id;
              return (
                <button
                  key={gate.id}
                  type="button"
                  onClick={() => setSelectedGateId(gate.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all space-y-1.5 ${
                    isSelected
                      ? 'bg-cyan-950/40 border-cyan-500'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {gate.buildStatus === 'PASSING' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : gate.buildStatus === 'WARNING' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span className="font-bold text-slate-100 truncate">{gate.gateName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {gate.blocking && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                          BLOCKING
                        </span>
                      )}
                      <StatusBadge
                        status={
                          gate.buildStatus === 'PASSING'
                            ? 'VERIFIED'
                            : gate.buildStatus === 'WARNING'
                            ? 'WARNING'
                            : 'CRITICAL'
                        }
                        text={gate.buildStatus}
                        size="sm"
                      />
                    </div>
                  </div>
                  <div className="text-[11px] text-cyan-300 truncate">{gate.workflowStep}</div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span className="truncate">{gate.euAiActArt17Ref}</span>
                    <span className="shrink-0 ml-2 text-emerald-400">{gate.lastDuration}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Gate Regulatory Detail */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-indigo-300 font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {selectedGate.id} Obligation Mapping
              </span>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Cpu className="w-3 h-3 text-cyan-400" /> {selectedGate.commitRef}
              </span>
            </div>

            <div className="space-y-2">
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] text-slate-400 uppercase">EU AI Act Article 17 Mapping</div>
                <div className="text-slate-100 font-semibold mt-0.5">{selectedGate.euAiActArt17Ref}</div>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] text-slate-400 uppercase">DORA ICT Risk Obligation</div>
                <div className="text-cyan-300 font-semibold mt-0.5">{selectedGate.doraObligationRef}</div>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
                <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1">
                  <FileCode2 className="w-3 h-3" /> Backing Artifact &amp; Evidence
                </div>
                <div className="text-indigo-300 mt-0.5">{selectedGate.artifactPath}</div>
                <p className="text-slate-300 mt-1 text-[11px] leading-relaxed">
                  {selectedGate.evidenceSummary}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-emerald-400" /> Immutable CI Attestation Seal
            </span>
            <span>SLSA Level 4 Ready</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
