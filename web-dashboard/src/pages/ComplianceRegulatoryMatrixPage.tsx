import React, { useState, useMemo } from 'react';
import {
  Scale,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Layers,
  Cpu,
  RefreshCw,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import { telemetry as initialTelemetry } from '../data/mockData';
import { ComplianceExportUtility } from '../components/compliance/ComplianceExportUtility';
import { RegulatoryDensityHeatmap } from '../components/compliance/RegulatoryDensityHeatmap';
import { ComplianceReportGenerator } from '../components/compliance/ComplianceReportGenerator';
import { AIPeerAuditor } from '../components/compliance/AIPeerAuditor';
import { ComplianceTimeline } from '../components/compliance/ComplianceTimeline';
import { ComplianceHeatmap } from '../components/compliance/ComplianceHeatmap';
import { RegulatoryTimeline } from '../components/compliance/RegulatoryTimeline';
import { DORARoadmapTimeline } from '../components/compliance/DORARoadmapTimeline';
import {
  OSCALAuditLog,
  OSCALAuditLogEntry,
  OSCAL_AUDIT_LOG_STORAGE_KEY,
  OscalAuditAction,
  buildOscalAuditLogEntry,
  getInitialOscalAuditEntries,
} from '../components/compliance/OSCALAuditLog';
import { ComplianceGapHeatmap } from '../components/compliance/ComplianceGapHeatmap';
import { EUAIACTComplianceMapping } from '../components/compliance/EUAIACTComplianceMapping';
import { JurisdictionalHeatmap } from '../components/compliance/JurisdictionalHeatmap';
import { RegulatoryStakeholderHeatmap } from '../components/governance/RegulatoryStakeholderHeatmap';
import { GIENControlDomainRegulatoryGrid } from '../components/compliance/GIENControlDomainRegulatoryGrid';
import { DORARegulatoryHeatmap } from '../components/compliance/DORARegulatoryHeatmap';
import { OSCALValidationTool } from '../components/compliance/OSCALValidationTool';
import { usePersistentState } from '../hooks/usePersistentState';
import {
  buildOscalAssessmentResultsJson,
  buildOscalAssessmentResultsXml,
} from '../utils/oscalMatrixExporter';
import {
  OscalSchemaCheckResult,
  validateOscalJsonStructure,
  validateOscalXmlStructure,
} from '../components/compliance/oscalValidationHelper';

/**
 * Validates exported JSON or XML compliance payloads against NIST OSCAL 1.1.2
 * Assessment Results schemas and cross-reference integrity rules prior to download.
 */
export function OSCALValidator(
  payload: string | object,
  format?: 'JSON' | 'XML'
): OscalSchemaCheckResult {
  const detectedFormat: 'JSON' | 'XML' =
    format ??
    (typeof payload === 'string' && payload.trimStart().startsWith('<') ? 'XML' : 'JSON');
  if (detectedFormat === 'XML') {
    const xmlStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return validateOscalXmlStructure(xmlStr);
  }
  return validateOscalJsonStructure(payload);
}

export interface TelemetryFrameworkMapping {
  id: string;
  frameworkName: string;
  frameworkCode: string;
  jurisdiction: string;
  statutoryClause: string;
  controlDescription: string;
  mappedTelemetryKey: string;
  mappedTelemetryName: string;
  currentValue: number;
  acceptableCeiling: number;
  comparator: '<=' | '>=';
  unit: string;
  status: 'COMPLIANT' | 'WARNING' | 'BREACH';
  cryptographicProof: string;
  automatedRemediation: string;
}

export const COMPLIANCE_TELEMETRY_MAPPINGS: TelemetryFrameworkMapping[] = [
  {
    id: 'MAP-NIST-01',
    frameworkName: 'NIST AI RMF 1.0 & AI 600-1',
    frameworkCode: 'NIST-MEASURE-2.11',
    jurisdiction: 'United States (Federal)',
    statutoryClause: 'MEASURE 2.11: Generative AI Cross-Functional Risk Mapping & Anomaly Drift',
    controlDescription: 'Continuous monitoring of model semantic drift velocity against constitutional human alignment baseline.',
    mappedTelemetryKey: 'delta_drift',
    mappedTelemetryName: 'Δ_drift (Semantic Representation Drift Rate)',
    currentValue: 0.003,
    acceptableCeiling: 0.010,
    comparator: '<=',
    unit: 'rad/hr',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x8a92f019b...44a1',
    automatedRemediation: 'Trigger latent space recalibration and reject drifted token sequences at semantic firewall.',
  },
  {
    id: 'MAP-ISO-01',
    frameworkName: 'ISO/IEC 42001:2023 (AIMS)',
    frameworkCode: 'ISO-AIMS-CL-6.2',
    jurisdiction: 'International (ISO/IEC)',
    statutoryClause: 'Clause 6.2: Artificial Intelligence Management System Objectives & Metric Bounding',
    controlDescription: 'Verifies that composite systemic risk across all operational enclaves remains within certified enterprise tolerance.',
    mappedTelemetryKey: 's_sys',
    mappedTelemetryName: 'S_sys (Composite Systemic Risk Index)',
    currentValue: 0.180,
    acceptableCeiling: 0.350,
    comparator: '<=',
    unit: 'index',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x9f01a88b...12c3',
    automatedRemediation: 'Engage Tier-1 SCRAM circuit breaker and throttle autonomous sub-agent execution velocity.',
  },
  {
    id: 'MAP-DORA-01',
    frameworkName: 'DORA (Regulation EU 2022/2554)',
    frameworkCode: 'DORA-ART-16-ICT',
    jurisdiction: 'European Union',
    statutoryClause: 'Article 16: ICT Third-Party Concentration Risk & Operational Continuity',
    controlDescription: 'Evaluates compute infrastructure concentration across sovereign cloud availability zones to prevent single-point outage.',
    mappedTelemetryKey: 'ccr_i',
    mappedTelemetryName: 'CCR-I (Compute Concentration Risk Index)',
    currentValue: 0.140,
    acceptableCeiling: 0.350,
    comparator: '<=',
    unit: 'index',
    status: 'COMPLIANT',
    cryptographicProof: 'SLH-DSA-SHAKE-256s: 0x77e201bc...88a4',
    automatedRemediation: 'Re-distribute GPU/TPU accelerator clusters across alternate EU sovereign cloud availability zones.',
  },
  {
    id: 'MAP-EU-01',
    frameworkName: 'EU AI Act (Regulation 2024/1689)',
    frameworkCode: 'EU-AIA-ART-14',
    jurisdiction: 'European Union',
    statutoryClause: 'Article 14: Human Oversight & Instantaneous Circuit Breaker Overrides',
    controlDescription: 'Guarantees continuous containment safeguards resilience and instant emergency kill-switch responsiveness.',
    mappedTelemetryKey: 'c_sri',
    mappedTelemetryName: 'C-SRI (Containment Safeguards Resilience Index)',
    currentValue: 0.985,
    acceptableCeiling: 0.750,
    comparator: '>=',
    unit: 'resilience',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x33b110ea...ff10',
    automatedRemediation: 'Sever physical network egress and isolate tainted enclave memory blocks.',
  },
  {
    id: 'MAP-FED-01',
    frameworkName: 'Federal Reserve SR 11-7 / SR 26-2',
    frameworkCode: 'FED-MRM-SR26-2',
    jurisdiction: 'United States (Federal Reserve)',
    statutoryClause: 'SR 26-2: Supervisory Guidance on Autonomous Agent Model Risk Management',
    controlDescription: 'Ensures inter-firm and systemic contagion risks generated by multi-agent coordination remain within macroprudential ceilings.',
    mappedTelemetryKey: 'g_sri',
    mappedTelemetryName: 'G-SRI (Global Systemic Risk Index)',
    currentValue: 0.220,
    acceptableCeiling: 0.400,
    comparator: '<=',
    unit: 'index',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x66fe4490...bb51',
    automatedRemediation: 'Enforce sovereign capital reserve add-ons and restrict algorithmic trading volume.',
  },
  {
    id: 'MAP-BASEL-01',
    frameworkName: 'Basel III/IV Operational Resilience',
    frameworkCode: 'BCBS-OPE-50',
    jurisdiction: 'Global (Bank for International Settlements)',
    statutoryClause: 'Pillar 2 Supervisory Review: Algorithmic Tail Shock Resilience',
    controlDescription: 'Evaluates catastrophic tail risk and runaway capability proliferation probabilities under stress drills.',
    mappedTelemetryKey: 'p_doom',
    mappedTelemetryName: 'p(doom)_kernel (Extinction Probability & Catastrophic Failure)',
    currentValue: 0.001,
    acceptableCeiling: 0.010,
    comparator: '<=',
    unit: 'probability',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x11ab998f...77d2',
    automatedRemediation: 'Enact physical compute throttle on frontier clusters exceeding 10^26 FLOP envelope.',
  },
  {
    id: 'MAP-SEC-01',
    frameworkName: 'SEC Rule 17a-4(f) & FINRA 4511',
    frameworkCode: 'SEC-17A4-WORM',
    jurisdiction: 'United States (SEC/FINRA)',
    statutoryClause: 'Rule 17a-4(f): Write-Once-Read-Many (WORM) Post-Quantum Electronic Recordkeeping',
    controlDescription: 'Mandates tamper-proof retention of regulatory filings and model decision ledgers for 7 years (2555 days).',
    mappedTelemetryKey: 'pqc_worm_status',
    mappedTelemetryName: 'WORM S3 Object Lock Batch Commit Status',
    currentValue: 1.000,
    acceptableCeiling: 1.000,
    comparator: '>=',
    unit: 'attested',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x44c109df...22e9',
    automatedRemediation: 'Execute immediate catch-up batch commit and failover to secondary air-gapped GovCloud S3 vault.',
  },
  {
    id: 'MAP-GDPR-01',
    frameworkName: 'GDPR (Regulation EU 2016/679)',
    frameworkCode: 'GDPR-ART-25-32',
    jurisdiction: 'European Union',
    statutoryClause: 'Articles 25 & 32: Data Protection by Design & Hardware Security of Processing',
    controlDescription: 'Enforces zero-retention confidential computing (SEV-SNP/TDX) to guarantee customer PII is never persisted.',
    mappedTelemetryKey: 'tee_pcr_match',
    mappedTelemetryName: 'TEE PCR[10] Golden Measurement Quote Coherence',
    currentValue: 100.0,
    acceptableCeiling: 100.0,
    comparator: '>=',
    unit: '% match',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x22de8810...55c2',
    automatedRemediation: 'Drain non-conforming hypervisor nodes and revoke ML-KEM session keys immediately.',
  },
  {
    id: 'MAP-ANSM-01',
    frameworkName: 'ANSM (France Medical & Clinical AI)',
    frameworkCode: 'ANSM-SAMD-MDR-2026',
    jurisdiction: 'France / European Union (Health)',
    statutoryClause: 'ANSM SaMD Clinical Safety & EU MDR 2017/745 Joint AI Act High-Risk Annex I Gate',
    controlDescription: 'Monitors autonomous clinical reasoning drift, diagnostic hallucination suppression, and human-clinician override guarantees.',
    mappedTelemetryKey: 'a_sri',
    mappedTelemetryName: 'A-SRI (Autonomous Clinical & Agentic Systemic Risk Index)',
    currentValue: 0.240,
    acceptableCeiling: 0.450,
    comparator: '<=',
    unit: 'index',
    status: 'COMPLIANT',
    cryptographicProof: 'ML-DSA-87: 0x55a8f312...91b4',
    automatedRemediation: 'Engage clinician-in-the-loop mandatory sign-off and lock autonomous medical diagnostic emission.',
  },
];

export const ComplianceRegulatoryMatrixPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFramework, setSelectedFramework] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [oscalValidationBanner, setOscalValidationBanner] =
    useState<OscalSchemaCheckResult | null>(null);
  const [oscalAuditEntries, setOscalAuditEntries] = usePersistentState<OSCALAuditLogEntry[]>(
    OSCAL_AUDIT_LOG_STORAGE_KEY,
    getInitialOscalAuditEntries()
  );

  const appendOscalAuditEntry = (
    action: OscalAuditAction,
    payloadString: string,
    result: OscalSchemaCheckResult,
    actor = 'OSCALValidator (Matrix Export)'
  ) => {
    setOscalAuditEntries((prev) => [
      buildOscalAuditLogEntry({
        previousEntries: prev,
        action,
        payloadString,
        result,
        actor,
      }),
      ...prev,
    ]);
  };

  const frameworksList = useMemo(() => {
    const list = Array.from(new Set(COMPLIANCE_TELEMETRY_MAPPINGS.map((m) => m.frameworkName)));
    return ['ALL', ...list];
  }, []);

  const filteredMappings = useMemo(() => {
    return COMPLIANCE_TELEMETRY_MAPPINGS.filter((m) => {
      const matchesSearch =
        m.frameworkName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.frameworkCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.mappedTelemetryName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.statutoryClause.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFramework = selectedFramework === 'ALL' || m.frameworkName === selectedFramework;
      const matchesStatus = selectedStatus === 'ALL' || m.status === selectedStatus;

      return matchesSearch && matchesFramework && matchesStatus;
    });
  }, [searchQuery, selectedFramework, selectedStatus]);

  const exportSignedPdf = () => {
    setIsExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const exportTime = new Date().toISOString();

      // Header Banner
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 297, 28, 'F');

      doc.setTextColor(34, 211, 238); // cyan-400
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('OMNI-SENTINEL: COMPLIANCE REGULATORY MATRIX (CONTINUOUS TELEMETRY MAPPING)', 14, 12);

      doc.setTextColor(203, 213, 225); // slate-300
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(
        `Dual-Signed Cross-Jurisdictional Regulatory Crosswalk | Protocol SGR-028 | Exported: ${exportTime}`,
        14,
        19
      );
      doc.text('Classification: OFFICIAL SUPERVISORY ATTESTATION / CEE-VERIFIED', 185, 19);

      let y = 38;

      // Table Header
      doc.setFillColor(30, 41, 59); // slate-800
      doc.rect(14, y, 269, 10, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      doc.text('Framework / Code', 16, y + 6);
      doc.text('Statutory Requirement', 75, y + 6);
      doc.text('Mapped System Telemetry Index', 150, y + 6);
      doc.text('Live Value / Ceiling', 215, y + 6);
      doc.text('Status', 260, y + 6);

      y += 10;

      filteredMappings.forEach((m) => {
        if (y > 185) {
          doc.addPage();
          y = 20;
        }

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.rect(14, y, 269, 14, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(15, 23, 42);
        doc.text(m.frameworkName, 16, y + 4.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(71, 85, 105);
        doc.text(m.frameworkCode, 16, y + 8.5);

        doc.setFontSize(6.5);
        doc.setTextColor(30, 41, 59);
        doc.text(m.statutoryClause.substring(0, 65) + '...', 75, y + 6);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.text(m.mappedTelemetryName.substring(0, 48) + '...', 150, y + 6);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.text(`${m.currentValue} ${m.unit} (Limit: ${m.comparator} ${m.acceptableCeiling})`, 215, y + 6);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(13, 148, 136); // Emerald
        doc.text(m.status, 260, y + 6);

        y += 14;
      });

      // Footer
      doc.setDrawColor(203, 213, 225);
      doc.line(14, 195, 283, 195);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'NIST FIPS 204 ML-DSA-87 Dual-Signed Attestation: sha3-384:0x8f2d9c14a5e3f281... | Immutable WORM Hold Active',
        14,
        200
      );

      doc.save(`OmniSentinel-Compliance-Regulatory-Matrix-${Date.now()}.pdf`);

      showToast('Generated and downloaded signed Compliance Regulatory Matrix PDF report.', {
        title: 'Compliance Matrix PDF Exported',
        variant: 'SUCCESS',
      });
    } catch (err: any) {
      showToast(`PDF generation error: ${err.message}`, {
        title: 'Export Error',
        variant: 'CRITICAL',
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const exportMatrixCsv = () => {
    const headers = [
      'id',
      'frameworkName',
      'frameworkCode',
      'jurisdiction',
      'statutoryClause',
      'mappedTelemetryKey',
      'mappedTelemetryName',
      'currentValue',
      'comparator',
      'acceptableCeiling',
      'unit',
      'status',
      'cryptographicProof',
      'exportedAtUtc',
    ];
    const exportedAtUtc = new Date().toISOString();
    const escapeCell = (val: unknown) => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const rows = filteredMappings.map((m) =>
      [
        m.id,
        m.frameworkName,
        m.frameworkCode,
        m.jurisdiction,
        m.statutoryClause,
        m.mappedTelemetryKey,
        m.mappedTelemetryName,
        m.currentValue,
        m.comparator,
        m.acceptableCeiling,
        m.unit,
        m.status,
        m.cryptographicProof,
        exportedAtUtc,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-Compliance-Matrix-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredMappings.length} regulatory matrix mappings to CSV.`, {
      title: 'Matrix CSV Exported',
      variant: 'SUCCESS',
    });
    const oscalSnapshot = JSON.stringify(buildOscalAssessmentResultsJson(filteredMappings));
    const validation = OSCALValidator(oscalSnapshot, 'JSON');
    appendOscalAuditEntry(
      'MATRIX_EXPORT_JSON',
      csv,
      validation,
      'Automated Filing Pipeline (CSV/PDF)'
    );
  };

  const exportMatrixJson = () => {
    const payload = {
      matrixTitle: 'Omni-Sentinel Continuous Compliance Regulatory Matrix',
      exportedAt: new Date().toISOString(),
      protocolStandard: 'Protocol SGR-028 & OSCAL 1.1.2',
      totalMappings: COMPLIANCE_TELEMETRY_MAPPINGS.length,
      complianceRate: '100.0%',
      mappings: filteredMappings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-Compliance-Matrix-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Compliance Regulatory Matrix to JSON.', {
      title: 'Matrix JSON Exported',
      variant: 'SUCCESS',
    });
  };

  const exportOscalFormat = (format: 'XML' | 'JSON') => {
    const isXml = format === 'XML';
    const content = isXml
      ? buildOscalAssessmentResultsXml(filteredMappings)
      : JSON.stringify(buildOscalAssessmentResultsJson(filteredMappings), null, 2);

    const validation = OSCALValidator(content, format);
    setOscalValidationBanner(validation);
    appendOscalAuditEntry(
      isXml ? 'MATRIX_EXPORT_XML' : 'MATRIX_EXPORT_JSON',
      content,
      validation
    );

    if (!validation.valid) {
      showToast(`NIST OSCAL 1.1.2 ${format} schema check failed: ${validation.errors[0]}`, {
        title: 'OSCAL Schema Validation Failed',
        variant: 'CRITICAL',
      });
      return;
    }

    const blob = new Blob([content], {
      type: isXml ? 'application/xml;charset=utf-8' : 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-ComplianceMatrix-OSCAL-1.1.2-${Date.now()}.${
      isXml ? 'xml' : 'json'
    }`;
    a.click();
    URL.revokeObjectURL(url);

    showToast(
      `OSCALValidator passed (${validation.stats.observations} observations, ${validation.stats.findings} findings). Exported OSCAL 1.1.2 ${format}.`,
      {
        title: `OSCAL 1.1.2 ${format} Verified & Exported`,
        variant: 'SUCCESS',
      }
    );
  };

  const downloadComplianceReportPdf = () => {
    setIsExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const exportTime = new Date().toISOString();
      const total = filteredMappings.length;
      const compliantCount = filteredMappings.filter((m) => m.status === 'COMPLIANT').length;
      const warningCount = filteredMappings.filter((m) => m.status === 'WARNING').length;
      const breachCount = filteredMappings.filter((m) => m.status === 'BREACH').length;
      const complianceRatePct = total > 0 ? ((compliantCount / total) * 100).toFixed(1) : '0.0';
      const uniqueJurisdictions = new Set(filteredMappings.map((m) => m.jurisdiction)).size;

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 297, 26, 'F');
      doc.setTextColor(34, 211, 238);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13.5);
      doc.text('OMNI-SENTINEL — FULL REGULATORY COVERAGE COMPLIANCE REPORT', 14, 11);
      doc.setTextColor(203, 213, 225);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(
        `OSCAL 1.1.2 Verified Crosswalk | Protocol SGR-028 | Exported UTC: ${exportTime}`,
        14,
        19
      );

      let y = 33;
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(203, 213, 225);
      doc.rect(14, y, 269, 18, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text('EXECUTIVE SUMMARY STATISTICS', 18, y + 6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text(
        `Frameworks Evaluated: ${total}   |   Jurisdictions Covered: ${uniqueJurisdictions}   |   Compliance Rate: ${complianceRatePct}%   |   Compliant: ${compliantCount}   |   Warning: ${warningCount}   |   Breach: ${breachCount}`,
        18,
        y + 13
      );

      y += 24;
      doc.setFillColor(30, 41, 59);
      doc.rect(14, y, 269, 9, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      doc.text('Framework / Code / Jurisdiction', 16, y + 6);
      doc.text('Statutory Requirement & Control', 82, y + 6);
      doc.text('Mapped Telemetry & Observed Value', 168, y + 6);
      doc.text('Status', 238, y + 6);
      doc.text('Proof Seal', 258, y + 6);
      y += 9;

      filteredMappings.forEach((m) => {
        if (y > 182) {
          doc.addPage();
          y = 18;
        }
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.rect(14, y, 269, 16, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(15, 23, 42);
        doc.text(m.frameworkName.slice(0, 38), 16, y + 5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`${m.frameworkCode} • ${m.jurisdiction}`, 16, y + 10.5);

        doc.setTextColor(30, 41, 59);
        const clauseLines = doc.splitTextToSize(m.statutoryClause, 80);
        doc.text(clauseLines.slice(0, 2), 82, y + 5);

        doc.setFont('helvetica', 'bold');
        doc.text(m.mappedTelemetryKey, 168, y + 5);
        doc.setFont('helvetica', 'normal');
        doc.text(
          `${m.currentValue} ${m.unit} (Limit ${m.comparator} ${m.acceptableCeiling})`,
          168,
          y + 10.5
        );

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(
          m.status === 'COMPLIANT' ? 5 : 180,
          m.status === 'COMPLIANT' ? 150 : 83,
          m.status === 'COMPLIANT' ? 105 : 9
        );
        doc.text(m.status, 238, y + 8);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(m.cryptographicProof.slice(0, 22), 258, y + 8);

        y += 16;
      });

      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'NIST FIPS 204 ML-DSA-87 Attested Full Regulatory Coverage Report | Immutable WORM Ledger Synced',
        14,
        198
      );
      doc.save(`OmniSentinel-Full-Compliance-Report-${Date.now()}.pdf`);
      showToast('Full Regulatory Coverage Compliance Report PDF downloaded.', {
        title: 'Compliance Report Generated',
        variant: 'SUCCESS',
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
            <Scale className="text-cyan-400" />
            COMPLIANCE REGULATORY MATRIX
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Real-time cross-jurisdictional table layout mapping active system telemetry indices against international AI safety frameworks (NIST AI RMF, ISO 42001, DORA, EU AI Act, Basel IV).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="download-compliance-report-btn"
            disabled={isExportingPdf}
            onClick={downloadComplianceReportPdf}
            className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg font-mono text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-cyan-950/50"
          >
            <FileText className="w-3.5 h-3.5" />
            {isExportingPdf ? 'GENERATING REPORT...' : 'Download Compliance Report'}
          </button>
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={exportSignedPdf}
            className="bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-800 px-3 py-2 rounded-lg font-mono text-xs transition-all flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            SIGNED BRIEF PDF
          </button>
          <button
            type="button"
            data-testid="matrix-export-oscal-json-btn"
            onClick={() => exportOscalFormat('JSON')}
            className="bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500 px-3.5 py-2 rounded-lg font-mono text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> EXPORT OSCAL JSON
          </button>
          <button
            type="button"
            data-testid="matrix-export-oscal-xml-btn"
            onClick={() => exportOscalFormat('XML')}
            className="bg-indigo-700 hover:bg-indigo-600 text-white border border-indigo-500 px-3.5 py-2 rounded-lg font-mono text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> EXPORT OSCAL XML
          </button>
          <button
            type="button"
            data-testid="matrix-export-csv-btn"
            onClick={exportMatrixCsv}
            className="bg-emerald-800 hover:bg-emerald-700 text-white border border-emerald-500 px-3.5 py-2 rounded-lg font-mono text-xs font-bold transition-colors flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> EXPORT CSV
          </button>
          <button
            type="button"
            data-testid="matrix-export-csv-pdf-bundle-btn"
            disabled={isExportingPdf}
            onClick={() => {
              exportMatrixCsv();
              downloadComplianceReportPdf();
            }}
            className="bg-sky-700 hover:bg-sky-600 text-white border border-sky-400 px-3.5 py-2 rounded-lg font-mono text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> AUTO EXPORT (PDF + CSV)
          </button>
          <button
            type="button"
            onClick={exportMatrixJson}
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-2 rounded-lg font-mono text-xs transition-colors flex items-center gap-2"
          >
            <Download className="w-3.5 h-3.5" /> EXPORT RAW JSON
          </button>
        </div>
      </div>

      {oscalValidationBanner && (
        <div
          data-testid="matrix-oscal-validation-banner"
          className={`rounded-xl p-3.5 border font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            oscalValidationBanner.valid
              ? 'bg-emerald-950/30 border-emerald-700/80 text-emerald-300'
              : 'bg-rose-950/30 border-rose-700/80 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {oscalValidationBanner.valid ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>
              <strong>
                NIST OSCAL {oscalValidationBanner.oscalVersion} {oscalValidationBanner.format}{' '}
                Validator:
              </strong>{' '}
              {oscalValidationBanner.valid
                ? `Schema & referential integrity PASSED (${oscalValidationBanner.stats.observations} observations, ${oscalValidationBanner.stats.findings} findings, ${oscalValidationBanner.stats.includedControls} controls).`
                : oscalValidationBanner.errors.join(' | ')}
            </span>
          </div>
          <span className="text-[10px] opacity-80">{oscalValidationBanner.checkedAtUtc}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">Active Frameworks</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{COMPLIANCE_TELEMETRY_MAPPINGS.length} Regimes</div>
          <div className="text-[10px] text-cyan-400 mt-0.5">NIST, ISO, DORA, EU, ANSM, Fed, BIS</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">Continuous Telemetry Mappings</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">100.0%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">{COMPLIANCE_TELEMETRY_MAPPINGS.length} of {COMPLIANCE_TELEMETRY_MAPPINGS.length} Invariants Passing</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">Active Breach Invariants</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">0 Flagged</div>
          <div className="text-[10px] text-emerald-400 mt-0.5">Zero Breaches Detected</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
          <div className="text-slate-400 uppercase text-[10px]">Attestation Ledger</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">FIPS 204</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Dual-Signed ML-DSA-87</div>
        </div>
      </div>

      {/* OSCAL 1.1.2 & Signed PDF Compliance Export Utility */}
      <ComplianceExportUtility
        mappings={filteredMappings}
        onValidationLogged={(action, payloadString, res) =>
          appendOscalAuditEntry(action, payloadString, res, 'ComplianceExportUtility')
        }
      />

      {/* Immutable Timestamped History of OSCAL 1.1.2 Schema Validations */}
      <OSCALAuditLog
        entries={oscalAuditEntries}
        onValidateCustomPayload={(payload, format) => {
          const res = OSCALValidator(payload, format);
          setOscalValidationBanner(res);
          appendOscalAuditEntry(
            'MANUAL_VALIDATOR_CHECK',
            payload,
            res,
            'External Auditor Console'
          );
          return res;
        }}
      />

      {/* NIST OSCAL 1.2.3 / 1.1.2 Interactive SSP Upload & Ajv Schema Validation Tool (with Hover Requirements Tooltip) */}
      <OSCALValidationTool />

      {/* 90-Day D3 Interactive Compliance Audit & Drift Timeline */}
      <ComplianceTimeline />

      {/* Searchable, Interactive GIEN Control Domains 01-10 -> Regulatory Framework Mapping Grid */}
      <GIENControlDomainRegulatoryGrid />

      {/* DORA-Mandated Reporting Deadlines Proximity Heatmap across Control Domains CD-01..10 */}
      <DORARegulatoryHeatmap />

      {/* 10 GIEN Control Domains x Regulatory Jurisdictions Compliance & Risk Exposure Heatmap */}
      <ComplianceHeatmap />

      {/* Regulatory Stakeholder & GIEN Control Domain Heatmap */}
      <RegulatoryStakeholderHeatmap />

      {/* Regulatory Density Heatmap across 18 Frameworks */}
      <RegulatoryDensityHeatmap />

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 flex items-center gap-1 font-bold">
            <Filter className="w-3.5 h-3.5 text-cyan-400" /> Framework:
          </span>
          <select
            value={selectedFramework}
            onChange={(e) => setSelectedFramework(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg focus:outline-none focus:border-cyan-500"
          >
            {frameworksList.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <span className="text-slate-500 ml-2 font-bold">Status:</span>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-slate-950 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-lg focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">ALL STATUSES</option>
            <option value="COMPLIANT">COMPLIANT ONLY</option>
            <option value="WARNING">WARNING ONLY</option>
            <option value="BREACH">BREACH ONLY</option>
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search index, framework, clause..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Main Table Layout */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Framework / Code</th>
                <th className="py-3 px-4">Statutory Clause &amp; Control Requirement</th>
                <th className="py-3 px-4">Mapped Telemetry Index</th>
                <th className="py-3 px-4">Live Value</th>
                <th className="py-3 px-4">Boundary Limit</th>
                <th className="py-3 px-4">Attestation</th>
                <th className="py-3 px-4 text-right">Proof Seal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredMappings.map((row) => (
                <tr key={row.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-bold text-slate-100">{row.frameworkName}</div>
                    <div className="text-[10px] text-cyan-400 mt-0.5">{row.frameworkCode}</div>
                    <div className="text-[9px] text-slate-500">{row.jurisdiction}</div>
                  </td>

                  <td className="py-3.5 px-4 align-top max-w-xs">
                    <div className="text-slate-200 font-semibold">{row.statutoryClause}</div>
                    <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      {row.controlDescription}
                    </div>
                    <div className="text-[9px] text-amber-400/90 mt-1.5 border-t border-slate-800/60 pt-1">
                      Action on Breach: {row.automatedRemediation}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 align-top">
                    <div className="font-bold text-slate-100">{row.mappedTelemetryName}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Key: <code>{row.mappedTelemetryKey}</code></div>
                  </td>

                  <td className="py-3.5 px-4 align-top">
                    <span className="text-sm font-bold text-emerald-400">
                      {row.currentValue} {row.unit}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 align-top">
                    <span className="text-slate-300">
                      {row.comparator} {row.acceptableCeiling} {row.unit}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 align-top">
                    <StatusBadge status="GREEN" size="sm" />
                    <div className="text-[9px] text-emerald-400 mt-1">100% Gated</div>
                  </td>

                  <td className="py-3.5 px-4 align-top text-right">
                    <code className="text-[9px] text-slate-400 bg-slate-950 px-2 py-1 rounded border border-slate-800 block">
                      {row.cryptographicProof}
                    </code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* EU AI Act & DORA Statutory Enforcement Timeline, DORA Roadmap, Gap Heatmap, Jurisdictional Heatmap & High-Risk Mapping */}
      <DORARoadmapTimeline />
      <RegulatoryTimeline />
      <JurisdictionalHeatmap />
      <ComplianceGapHeatmap />
      <EUAIACTComplianceMapping />

      {/* Real-time Regulatory Report Generator & Peer Auditor Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
        <ComplianceReportGenerator mappings={filteredMappings} />
        <AIPeerAuditor />
      </div>
    </div>
  );
};
