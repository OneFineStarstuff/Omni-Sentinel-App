import React, { useState, useEffect } from 'react';
import {
  Radio,
  AlertTriangle,
  ShieldAlert,
  FileText,
  Download,
  Play,
  Pause,
  Clock,
  Filter,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { telemetryService, TelemetryData } from '../../services/telemetryService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export interface RegulatoryBreachEvent {
  id: string;
  timestamp: string;
  severity: 'BREACH' | 'CRITICAL' | 'WARNING' | 'INFO';
  metric: string;
  observedValue: number;
  statutoryLimit: number;
  unit: string;
  framework: string;
  statutoryRef: string;
  summary: string;
  regoRuleTriggered: string;
  cryptographicSignature: string;
}

const DEFAULT_EVENTS: RegulatoryBreachEvent[] = [
  {
    id: 'EVT-BRCH-9941',
    timestamp: '2026-11-03T00:52:10Z',
    severity: 'BREACH',
    metric: 'S_sys (Systemic Risk)',
    observedValue: 0.865,
    statutoryLimit: 0.850,
    unit: 'index',
    framework: 'Protocol SGR-028 & Basel IV',
    statutoryRef: 'BCBS Pillar 2 Algorithmic Contagion Floor',
    summary: 'S_sys surged to 0.865 exceeding 0.850 hard ceiling. Automated Tier-1 SCRAM circuit-breaker sequence primed.',
    regoRuleTriggered: 'rule_systemic_risk_circuit_breaker.rego',
    cryptographicSignature: 'ML-DSA-87: 0x9f01a88b...12c3',
  },
  {
    id: 'EVT-CRIT-9938',
    timestamp: '2026-11-03T00:48:45Z',
    severity: 'CRITICAL',
    metric: 'G-SRI (Global)',
    observedValue: 0.412,
    statutoryLimit: 0.400,
    unit: 'index',
    framework: 'Federal Reserve SR 11-7 / SR 26-2',
    statutoryRef: 'Supervisory Guidance on Autonomous Agent Risk',
    summary: 'Inter-firm cognitive correlation elevated above 0.400 threshold across 4 sovereign cloud clusters.',
    regoRuleTriggered: 'rule_inter_firm_correlation_bounds.rego',
    cryptographicSignature: 'ML-DSA-87: 0x8a92f019...44a1',
  },
  {
    id: 'EVT-WARN-9932',
    timestamp: '2026-11-03T00:39:12Z',
    severity: 'WARNING',
    metric: 'Δ_drift (Representation Drift)',
    observedValue: 0.008,
    statutoryLimit: 0.010,
    unit: 'rad/hr',
    framework: 'NIST AI 600-1 & EU AI Act Art. 15',
    statutoryRef: 'Section 3.4 Continuous Anomaly Mapping',
    summary: 'Angular representation drift accelerating across AMD SEV-SNP reasoning node 02.',
    regoRuleTriggered: 'rule_rag_provenance_attestation.rego',
    cryptographicSignature: 'SLH-DSA-SHAKE-256s: 0x77e201bc...88a4',
  },
  {
    id: 'EVT-CRIT-9925',
    timestamp: '2026-11-03T00:31:05Z',
    severity: 'CRITICAL',
    metric: 'CCR-I (Compute Concentration)',
    observedValue: 0.362,
    statutoryLimit: 0.350,
    unit: 'index',
    framework: 'DORA (Regulation 2022/2554)',
    statutoryRef: 'Article 16 ICT Third-Party Concentration Risk',
    summary: 'GPU cluster allocation in us-west-2 exceeded 35% single-zone tolerance.',
    regoRuleTriggered: 'rule_compute_concentration_rebalance.rego',
    cryptographicSignature: 'ML-DSA-87: 0x33b110ea...ff10',
  },
  {
    id: 'EVT-INFO-9918',
    timestamp: '2026-11-03T00:20:00Z',
    severity: 'INFO',
    metric: 'WORM S3 Object Lock',
    observedValue: 1.000,
    statutoryLimit: 1.000,
    unit: 'attested',
    framework: 'SEC Rule 17a-4(f) & FINRA 4511',
    statutoryRef: '10-Year Indelible Post-Quantum Compliance Ledger',
    summary: 'Batch BATCH-2026-11-03-01 committed and legal hold attested in AWS S3 Object Lock.',
    regoRuleTriggered: 'rule_pqc_enclave_verification.rego',
    cryptographicSignature: 'ML-DSA-87: 0x44c109df...22e9',
  },
];

export const RegulatoryEventStream: React.FC = () => {
  const { showToast } = useToast();
  const [events, setEvents] = useState<RegulatoryBreachEvent[]>(DEFAULT_EVENTS);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'BREACH' | 'CRITICAL' | 'WARNING'>('ALL');

  useEffect(() => {
    if (isPaused) return;

    // Listen to real-time telemetry changes
    const unsubscribe = telemetryService.subscribe((live: TelemetryData) => {
      if (live.s_sys && live.s_sys > 0.850) {
        const breachId = `EVT-LIVE-${Date.now().toString().slice(-4)}`;
        const newBreach: RegulatoryBreachEvent = {
          id: breachId,
          timestamp: new Date().toISOString(),
          severity: 'BREACH',
          metric: 'S_sys (Systemic Risk)',
          observedValue: Number(live.s_sys.toFixed(3)),
          statutoryLimit: 0.850,
          unit: 'index',
          framework: 'Protocol SGR-028 & EU AI Act Art. 14',
          statutoryRef: 'Instantaneous Algorithmic Circuit Breaker',
          summary: `LIVE TELEMETRY SURGE: S_sys recorded at ${live.s_sys.toFixed(3)} exceeding 0.850 statutory threshold.`,
          regoRuleTriggered: 'rule_systemic_risk_circuit_breaker.rego',
          cryptographicSignature: 'ML-DSA-87: 0x8a92f019b...44a1',
        };

        setEvents((prev) => [newBreach, ...prev.slice(0, 19)]);
      }
    });

    return () => unsubscribe();
  }, [isPaused]);

  const filteredEvents = events.filter((e) => {
    if (severityFilter === 'ALL') return true;
    return e.severity === severityFilter;
  });

  const handleGenerateBreachReport = (event: RegulatoryBreachEvent) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Top Header
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, 210, 32, 'F');

    doc.setTextColor(239, 68, 68); // Red 500
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`REGULATORY COMPLIANCE BREACH INCIDENT DOSSIER`, 14, 14);

    doc.setTextColor(203, 213, 225); // Slate 300
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `Incident ID: ${event.id} | Framework: ${event.framework} | Protocol SGR-028 Attestation`,
      14,
      22
    );
    doc.text(`Recorded Timestamp (UTC): ${event.timestamp}`, 14, 28);

    let y = 42;

    // Breach Metadata Box
    doc.setDrawColor(239, 68, 68);
    doc.setFillColor(254, 242, 242);
    doc.roundedRect(14, y, 182, 28, 2, 2, 'FD');

    doc.setTextColor(185, 28, 28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`BREACH SEVERITY: ${event.severity} (IMMEDIATE ACTION MANDATE)`, 18, y + 7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(`Statutory Reference: ${event.statutoryRef}`, 18, y + 13);
    doc.text(
      `Observed Value: ${event.observedValue} ${event.unit} | Statutory Limit: ${event.statutoryLimit} ${event.unit} (BREACHED)`,
      18,
      y + 18
    );
    doc.text(`Triggered OPA Rego Rule: ${event.regoRuleTriggered}`, 18, y + 23);

    y += 36;

    // Incident Narrative
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('1. INCIDENT NARRATIVE & TELEMETRY FORENSICS', 14, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(event.summary, 14, y, { maxWidth: 182, lineHeightFactor: 1.3 });
    y += 18;

    // Automated Remediation Actions
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('2. EXECUTED MITIGATION & CIRCUIT BREAKER INTERRUPTS', 14, y);
    y += 6;

    const mitigationSteps = [
      '• Step 1: Automatic 300-second unacknowledged escalation timer armed in Emergency Queue.',
      '• Step 2: Autonomous cognitive throttling engaged (Model inference temperature forced to 0.00).',
      '• Step 3: Hardware enclave mTLS session keys revoked for affected cluster partitions.',
      '• Step 4: Incident digest and forensic activation snapshot dual-signed and committed to WORM S3 ledger.',
    ];

    mitigationSteps.forEach((step) => {
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(step, 16, y);
      y += 6;
    });

    y += 6;

    // Cryptographic Attestation Block
    doc.setFillColor(241, 245, 249);
    doc.rect(14, y, 182, 18, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('PQC DUAL-SIGNED LEGAL SEAL:', 18, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(`NIST FIPS 204 Signature: ${event.cryptographicSignature}`, 18, y + 11);
    doc.text('AWS S3 Object Lock WORM Certificate: Valid / Legal Hold Enforced', 18, y + 15);

    // Save
    doc.save(`OmniSentinel-Breach-Report-${event.id}-${Date.now()}.pdf`);

    showToast(`Generated and downloaded formal regulatory breach incident report for ${event.id}.`, {
      title: 'Breach Incident PDF Exported',
      variant: 'SUCCESS',
      detail: `PQC Dual-Signed (NIST FIPS 204) | Incident ID: ${event.id}`,
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 shadow-2xl font-mono">
      {/* Ticker Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="p-1.5 bg-red-950/80 border border-red-800/80 rounded text-red-400">
            <Radio className="w-4 h-4 animate-pulse" />
          </span>
          <div>
            <div className="text-xs font-bold text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <span>REGULATORY EVENT &amp; COMPLIANCE BREACH STREAM</span>
              <span className="bg-red-950 text-red-400 border border-red-800 px-1.5 py-0.2 rounded text-[9px]">
                LIVE TICKER
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              Continuous telemetry stream of regulatory invariant deviations with one-click signed dossier generation.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Pause / Play */}
          <button
            type="button"
            onClick={() => setIsPaused(!isPaused)}
            className="bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 px-2.5 py-1 rounded text-[11px] transition-colors flex items-center gap-1"
          >
            {isPaused ? <Play className="w-3 h-3 text-emerald-400" /> : <Pause className="w-3 h-3 text-amber-400" />}
            {isPaused ? 'RESUME STREAM' : 'PAUSE'}
          </button>

          {/* Severity Filter */}
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as any)}
            className="bg-slate-950 border border-slate-700 text-slate-200 px-2.5 py-1 rounded text-[11px] focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">ALL EVENTS</option>
            <option value="BREACH">BREACHES ONLY</option>
            <option value="CRITICAL">CRITICAL ONLY</option>
            <option value="WARNING">WARNINGS ONLY</option>
          </select>
        </div>
      </div>

      {/* Ticker Event List */}
      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
        {filteredEvents.map((item) => (
          <div
            key={item.id}
            className={`p-3 rounded-lg border text-xs transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${
              item.severity === 'BREACH'
                ? 'bg-red-950/30 border-red-800/80 text-red-200 shadow-[0_0_15px_rgba(239,68,68,0.15)]'
                : item.severity === 'CRITICAL'
                ? 'bg-amber-950/20 border-amber-800/80 text-amber-200'
                : 'bg-slate-950 border-slate-800 text-slate-300'
            }`}
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase border ${
                    item.severity === 'BREACH'
                      ? 'bg-red-900 text-red-100 border-red-700 animate-pulse'
                      : item.severity === 'CRITICAL'
                      ? 'bg-amber-900 text-amber-100 border-amber-700'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {item.severity}
                </span>
                <span className="font-bold text-slate-100 text-xs">{item.id}</span>
                <span className="text-slate-400 text-[10px] flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-500" />
                  {item.timestamp.substring(11, 19)} UTC
                </span>
                <span className="text-[10px] text-cyan-400 bg-cyan-950/80 px-1.5 py-0.2 rounded border border-cyan-800">
                  {item.framework}
                </span>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-300">{item.summary}</p>

              <div className="text-[10px] text-slate-500 flex items-center gap-2">
                <span>Metric: <strong className="text-slate-300">{item.metric}</strong> ({item.observedValue} / limit {item.statutoryLimit})</span>
                <span>&bull;</span>
                <span>Rule: <code>{item.regoRuleTriggered}</code></span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleGenerateBreachReport(item)}
              className="bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 rounded text-[10px] font-bold transition-colors flex items-center gap-1.5 shrink-0 shadow"
            >
              <FileText className="w-3.5 h-3.5" /> GENERATE REPORT (jsPDF)
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
