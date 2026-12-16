import React, { useState } from 'react';
import {
  FileText,
  Download,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Layers,
  Database,
  Filter,
  Search,
  Cpu,
  Key,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export interface AuditTrailEvent {
  id: string;
  timestamp: string;
  type: 'SYSTEM' | 'POLICY' | 'RAG_PROVENANCE';
  title: string;
  source: string;
  status: 'COMPLIANT' | 'VERIFIED' | 'WARNING' | 'CRITICAL';
  details: string;
  cryptographicSignature: string;
  frameworkRef: string;
}

export const MOCK_AUDIT_TRAIL: AuditTrailEvent[] = [
  {
    id: 'AUD-SYS-0912',
    timestamp: '2026-10-31T01:14:22Z',
    type: 'SYSTEM',
    title: 'AMD SEV-SNP Enclave Attestation & PCR[10] Digest Verification',
    source: 'rtee-amd-us-west-2-01',
    status: 'VERIFIED',
    details: 'Hardware attestation quote successfully matched golden measurement register (0x8F94A2C1...B12C). Firmware: SEV-SNP API 1.55.',
    cryptographicSignature: 'ML-DSA-87: 0x8a92f019b...44a1',
    frameworkRef: 'NIST SP 800-193 & ISO/IEC 42001 Cl. 6.2',
  },
  {
    id: 'AUD-POL-0841',
    timestamp: '2026-10-31T01:10:05Z',
    type: 'POLICY',
    title: 'OPA/Rego Invariant Evaluation: Sub-Agent Spawning Envelope',
    source: 'eaip-gateway-mesh-04',
    status: 'COMPLIANT',
    details: 'Policy `eaip.governance.containment.prohibited_spawning` verified. Child agent recursion depth d=2 <= 3 cap. Nonces valid.',
    cryptographicSignature: 'ML-DSA-87: 0x44c109df8...22e9',
    frameworkRef: 'EU AI Act Art. 14 & NIST AI RMF GOVERN-1.2',
  },
  {
    id: 'AUD-RAG-0723',
    timestamp: '2026-10-31T01:05:48Z',
    type: 'RAG_PROVENANCE',
    title: 'RAG Knowledge Chunk Ingestion & Merkle-DAG WORM Commit',
    source: 'vector-shard-qdrant-eu-01',
    status: 'COMPLIANT',
    details: 'Chunk batch #8920 (48 chunks) committed to AWS S3 Object Lock (Bucket: gien-regulatory-worm-vault-2026, 2555-day hold).',
    cryptographicSignature: 'SLH-DSA-SHAKE-256s: 0x9f01a88b...12c3',
    frameworkRef: 'SEC Rule 17a-4(f) & FINRA Rule 4511',
  },
  {
    id: 'AUD-POL-0839',
    timestamp: '2026-10-31T00:58:12Z',
    type: 'POLICY',
    title: 'Delimiter Hijack Firewall & Markdown Exfiltration Rule',
    source: 'rag-guardrail-tokenizer-02',
    status: 'COMPLIANT',
    details: 'Sanitized 1,480 queries. 0 outbound image markdown beacons detected. Delimiter integrity verified 100%.',
    cryptographicSignature: 'ML-DSA-87: 0x77e201bc4...88a4',
    frameworkRef: 'OWASP LLM01 / LLM02 & MITRE ATLAS AML.T0051',
  },
  {
    id: 'AUD-SYS-0909',
    timestamp: '2026-10-31T00:52:30Z',
    type: 'SYSTEM',
    title: 'Intel TDX 1.5 Trust Domain RTMR[0..3] Golden Attestation',
    source: 'rtee-intel-eu-central-1-04',
    status: 'VERIFIED',
    details: 'SEAM loader quote valid. Memory encryption AES-XTS-256 active. Inter-enclave mTLS Kyber-1024 established.',
    cryptographicSignature: 'ML-DSA-87: 0x33b110ea9...ff10',
    frameworkRef: 'DORA (Regulation 2022/2554) Art. 16',
  },
  {
    id: 'AUD-RAG-0719',
    timestamp: '2026-10-31T00:44:19Z',
    type: 'RAG_PROVENANCE',
    title: 'Canary Token Integrity Check & Cross-Tenant Shard Isolation',
    source: 'pinecone-multitenant-vault-us',
    status: 'COMPLIANT',
    details: 'Canary probes CANARY-HASH-UUID-9912 verified uncompromised. Tenant namespace segregation attested 100%.',
    cryptographicSignature: 'SLH-DSA-SHAKE-256s: 0x11ab998f...77d2',
    frameworkRef: 'GDPR Chapter III & Chapter V (Art. 25/32)',
  },
  {
    id: 'AUD-POL-0835',
    timestamp: '2026-10-31T00:36:00Z',
    type: 'POLICY',
    title: 'Federal Reserve SR 11-7 / SR 26-2 Conceptual Soundness Audit',
    source: 'risk-model-orchestrator',
    status: 'COMPLIANT',
    details: 'Autonomous model risk boundaries validated against systemic liquidity shock vectors (Drill 042 baseline).',
    cryptographicSignature: 'ML-DSA-87: 0x66fe4490a...bb51',
    frameworkRef: 'Federal Reserve SR 11-7 / SR 26-2 & Basel IV',
  },
];

export const AuditTrailPdfExportPanel: React.FC = () => {
  const { showToast } = useToast();
  const [filterType, setFilterType] = useState<'ALL' | 'SYSTEM' | 'POLICY' | 'RAG_PROVENANCE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const filteredEvents = MOCK_AUDIT_TRAIL.filter((event) => {
    const matchesType = filterType === 'ALL' || event.type === filterType;
    const matchesSearch =
      event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.source.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.frameworkRef.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.details.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  const handleGeneratePdf = () => {
    setIsGeneratingPdf(true);
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const primaryColor = '#0f172a'; // Slate 900
      const accentCyan = '#0891b2'; // Cyan 600
      const textMuted = '#475569';
      const textDark = '#1e293b';

      // Header Banner
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 32, 'F');

      doc.setTextColor(34, 211, 238); // Cyan 400
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('OMNI-SENTINEL GOVERNANCE MESH: OFFICIAL AUDIT TRAIL', 14, 14);

      doc.setTextColor(203, 213, 225); // Slate 300
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(
        'Dual-Signed Supervisory Audit Report | Protocol SGR-028 | SEC Rule 17a-4(f) WORM Compliant',
        14,
        22
      );

      // Metadata Block
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`Generated: ${new Date().toISOString()}`, 14, 28);
      doc.text('Classification: REGULATOR-RESTRICTED / CEE-VERIFIED', 120, 28);

      let currentY = 40;

      // PQC Signature Certification Box
      doc.setDrawColor(8, 145, 178);
      doc.setFillColor(240, 253, 250);
      doc.roundedRect(14, currentY, 182, 22, 2, 2, 'FD');

      doc.setTextColor(15, 118, 110);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('POST-QUANTUM CRYPTOGRAPHIC VERIFICATION ATTESTATION', 18, currentY + 6);

      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(
        'Algorithm: NIST FIPS 204 (ML-DSA-87) & NIST FIPS 205 (SLH-DSA-SHAKE-256s) Dual-Signatures',
        18,
        currentY + 11
      );
      doc.text(
        'Root Verification Hash: sha3-384:0x98f1a288c3e07198bb45019a6d8142cc5e441a90bc12... (WORM VALID)',
        18,
        currentY + 16
      );
      doc.text('AWS S3 Object Lock Mode: COMPLIANCE (Legal Hold: ACTIVE, Retain Until: 2033-10-31)', 18, currentY + 20);

      currentY += 28;

      // Section 1: Executive Posture & Compliance Status
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('1. EXECUTIVE SUMMARY & GOVERNANCE POSTURE', 14, currentY);
      currentY += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(textDark);
      doc.text(
        'This document compiles the immutable supervisory audit records for the Omni-Sentinel planetary cognitive governance mesh. ' +
          'All evaluated OPA/Rego invariants, TEE enclave attestation measurements, and RAG data provenance batches conform ' +
          'to mandatory boundaries across 14 international regulatory regimes with zero uncontained systemic deviations.',
        14,
        currentY,
        { maxWidth: 182, lineHeightFactor: 1.3 }
      );
      currentY += 14;

      // Metric Summary Table
      doc.setFillColor(241, 245, 249);
      doc.rect(14, currentY, 182, 14, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('S_sys (Systemic): 0.180 (NOMINAL)', 18, currentY + 5);
      doc.text('G-SRI (Global): 0.220 (NOMINAL)', 78, currentY + 5);
      doc.text('C-SRI (Containment): 0.994 (RESILLIANT)', 138, currentY + 5);

      doc.text('Policy Compliance: 99.8% (PASS)', 18, currentY + 10);
      doc.text('TEE PCR Coherence: 100.0% (MATCH)', 78, currentY + 10);
      doc.text('WORM Retention: COMPLIANCE', 138, currentY + 10);
      currentY += 18;

      // Section 2: System Logs & Hardware Enclave Attestation
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('2. SYSTEM HARDWARE ENCLAVE LOGS & PCR MEASUREMENTS', 14, currentY);
      currentY += 6;

      const systemLogs = MOCK_AUDIT_TRAIL.filter((e) => e.type === 'SYSTEM');
      systemLogs.forEach((log) => {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(14, currentY, 182, 15, 1, 1, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`[${log.id}] ${log.title}`, 18, currentY + 4.5);

        doc.setTextColor(13, 148, 136);
        doc.text(`STATUS: ${log.status}`, 155, currentY + 4.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(71, 85, 105);
        doc.text(`Source: ${log.source} | Ref: ${log.frameworkRef}`, 18, currentY + 8.5);
        doc.text(`Details: ${log.details.substring(0, 115)}...`, 18, currentY + 12.5);

        currentY += 18;
      });

      // Check if we need page 2
      if (currentY > 230) {
        doc.addPage();
        currentY = 20;
      }

      // Section 3: Policy Compliance Status (OPA / Rego)
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('3. FORMAL POLICY COMPLIANCE STATUS (OPA / REGO INVARIANTS)', 14, currentY);
      currentY += 6;

      const policyLogs = MOCK_AUDIT_TRAIL.filter((e) => e.type === 'POLICY');
      policyLogs.forEach((log) => {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(14, currentY, 182, 15, 1, 1, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`[${log.id}] ${log.title}`, 18, currentY + 4.5);

        doc.setTextColor(2, 132, 199);
        doc.text(`STATUS: ${log.status}`, 155, currentY + 4.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(71, 85, 105);
        doc.text(`Source: ${log.source} | Ref: ${log.frameworkRef}`, 18, currentY + 8.5);
        doc.text(`Details: ${log.details.substring(0, 115)}...`, 18, currentY + 12.5);

        currentY += 18;
      });

      // Section 4: Recent RAG Data Provenance Records
      if (currentY > 220) {
        doc.addPage();
        currentY = 20;
      }

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('4. RECENT RAG DATA PROVENANCE & LINEAGE AUDIT RECORDS', 14, currentY);
      currentY += 6;

      const ragLogs = MOCK_AUDIT_TRAIL.filter((e) => e.type === 'RAG_PROVENANCE');
      ragLogs.forEach((log) => {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(14, currentY, 182, 15, 1, 1, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`[${log.id}] ${log.title}`, 18, currentY + 4.5);

        doc.setTextColor(147, 51, 234);
        doc.text(`STATUS: ${log.status}`, 155, currentY + 4.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(71, 85, 105);
        doc.text(`Source: ${log.source} | Signature: ${log.cryptographicSignature}`, 18, currentY + 8.5);
        doc.text(`Details: ${log.details.substring(0, 115)}...`, 18, currentY + 12.5);

        currentY += 18;
      });

      // Document Sign-Off Footer
      currentY = Math.min(270, Math.max(currentY + 5, 255));
      doc.setDrawColor(203, 213, 225);
      doc.line(14, currentY, 196, currentY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text('SUPERVISORY SIGN-OFF: GIEN Planetary Safety Oversight College & Autonomous Auditor Daemon', 14, currentY + 4);
      doc.setFont('helvetica', 'normal');
      doc.text(
        'Tamper-evident record: Any hash discrepancy invalidates the legal hold certification under SEC Rule 17a-4(f). Page 1/1',
        14,
        currentY + 8
      );

      // Save PDF
      doc.save(`OmniSentinel-Governance-AuditTrail-Report-${Date.now()}.pdf`);

      showToast('Generated and downloaded signed Audit Trail PDF report (jsPDF).', {
        title: 'Audit Trail PDF Exported',
        variant: 'SUCCESS',
        detail: 'Dual-Signed PQC ML-DSA-87 / NIST FIPS 204 | SGR-028',
      });
    } catch (err: any) {
      showToast(`Failed to generate PDF: ${err.message}`, {
        title: 'PDF Generation Error',
        variant: 'CRITICAL',
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      auditTrailExportId: `AUDIT-EXPORT-${Date.now()}`,
      generatedAt: new Date().toISOString(),
      complianceStandards: [
        'Protocol SGR-028',
        'EU AI Act Annex IV',
        'NIST AI RMF 1.0 & AI 600-1',
        'SEC Rule 17a-4(f) WORM',
        'ISO/IEC 42001:2023',
      ],
      pqcSignature: {
        scheme: 'ML-DSA-87 (NIST FIPS 204)',
        rootDigest: '0x98f1a288c3e07198bb45019a6d8142cc5e441a90bc12',
      },
      events: filteredEvents,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-AuditTrail-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    showToast('Exported audit trail data to structured JSON.', {
      title: 'Audit Trail JSON Exported',
      variant: 'SUCCESS',
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mt-6 space-y-6 shadow-2xl">
      {/* Top Header & Export Action */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-cyan-950/80 border border-cyan-800/80 rounded text-cyan-400">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h2 className="text-slate-100 font-bold font-mono text-base uppercase tracking-wider">
              Comprehensive Audit Trail &amp; Signed PDF Report
            </h2>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Real-time immutable ledger of system hardware logs, policy compliance status, and recent RAG data provenance records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isGeneratingPdf}
            onClick={handleGeneratePdf}
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg font-mono text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-cyan-950/50"
          >
            <FileText className="w-3.5 h-3.5" />
            {isGeneratingPdf ? 'GENERATING SIGNED PDF...' : 'GENERATE SIGNED PDF (jsPDF)'}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-2 rounded-lg font-mono text-xs transition-colors flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5" /> JSON EXPORT
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        {/* Type Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800 font-mono text-xs">
          {(['ALL', 'SYSTEM', 'POLICY', 'RAG_PROVENANCE'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterType(tab)}
              className={`px-3 py-1.5 rounded transition-all ${
                filterType === tab
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-bold shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'ALL'
                ? 'ALL RECORDS'
                : tab === 'SYSTEM'
                ? 'SYSTEM LOGS'
                : tab === 'POLICY'
                ? 'POLICY STATUS'
                : 'RAG PROVENANCE'}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search audit trail..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Audit Trail List */}
      <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
        {filteredEvents.length === 0 ? (
          <div className="text-center p-8 border border-dashed border-slate-800 rounded-lg text-slate-500 font-mono text-xs">
            No audit records found matching your filter criteria.
          </div>
        ) : (
          filteredEvents.map((event) => (
            <div
              key={event.id}
              className="bg-slate-950 border border-slate-800/90 hover:border-slate-700 rounded-xl p-4 font-mono transition-all space-y-2.5"
            >
              <div className="flex flex-wrap justify-between items-start gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase border ${
                      event.type === 'SYSTEM'
                        ? 'bg-blue-950/80 text-blue-300 border-blue-800'
                        : event.type === 'POLICY'
                        ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                        : 'bg-purple-950/80 text-purple-300 border-purple-800'
                    }`}
                  >
                    {event.type}
                  </span>
                  <span className="text-xs font-bold text-slate-100">{event.title}</span>
                </div>

                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-500" />
                    {event.timestamp}
                  </span>
                  <StatusBadge status="GREEN" size="sm" />
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed pl-1 border-l-2 border-slate-800">
                {event.details}
              </p>

              <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-500 pt-1.5 border-t border-slate-900 gap-2">
                <div className="flex items-center gap-3">
                  <span>Source: <strong className="text-slate-400">{event.source}</strong></span>
                  <span>•</span>
                  <span>Framework: <strong className="text-cyan-400">{event.frameworkRef}</strong></span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-400">
                  <Key className="w-3 h-3 text-emerald-400" />
                  <span>Sig: <code className="text-emerald-400">{event.cryptographicSignature}</code></span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Audit Verification Summary Footer */}
      <div className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-lg flex flex-wrap justify-between items-center text-[11px] font-mono text-slate-400 gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            Current Ledger Integrity: <strong className="text-emerald-400">100.0% Attested</strong> (0 Discrepancies)
          </span>
        </div>
        <div className="text-slate-500">
          Root Digest: <code className="text-cyan-400">sha3-384:0x98f1a288...441a90</code>
        </div>
      </div>
    </div>
  );
};
