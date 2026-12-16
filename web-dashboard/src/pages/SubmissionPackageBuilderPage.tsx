import { jsPDF } from 'jspdf';
import React, { useState, useMemo } from 'react';
import {
  FileText,
  FileJson,
  FileSpreadsheet,
  CheckSquare,
  Download,
  Copy,
  Check,
  ShieldCheck,
  Sliders,
  Compass,
  Award,
} from 'lucide-react';
import {
  REGULATORY_FRAMEWORKS,
  GIEN_CONTROL_DOMAINS,
} from '../data/gienDossierData';
import {
  exportSystemicRiskTelemetryToRegulatorJson,
  TELEMETRY_EXPORT_STORAGE_KEY,
} from '../utils/telemetryExporter';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import { TaggedDocument, ProgressBar } from '../components/gien/GienComponents';
import { ComplianceReportExportUtility } from '../components/compliance/ComplianceReportExportUtility';

interface FrameworkAdapterItem {
  id: string;
  name: string;
  fullName: string;
  articles: string;
  jurisdiction: string;
  authority: string;
  coveragePct: number;
  status: string;
  gienControls: string[];
}

const FRAMEWORK_META: Record<string, { jurisdiction: string; authority: string; gienControls: string[] }> = {
  'FW-01': { jurisdiction: 'European Union', authority: 'EU AI Office', gienControls: ['CD-01', 'CD-02', 'CD-06'] },
  'FW-02': { jurisdiction: 'United States', authority: 'NIST', gienControls: ['CD-01', 'CD-05', 'CD-06'] },
  'FW-03': { jurisdiction: 'United States', authority: 'NIST', gienControls: ['CD-02', 'CD-05', 'CD-07'] },
  'FW-04': { jurisdiction: 'International', authority: 'ISO / IEC', gienControls: ['CD-01', 'CD-06', 'CD-09'] },
  'FW-05': { jurisdiction: 'Global (BCBS)', authority: 'Basel Committee', gienControls: ['CD-05', 'CD-06', 'CD-08'] },
  'FW-06': { jurisdiction: 'United States', authority: 'Federal Reserve / OCC', gienControls: ['CD-02', 'CD-05', 'CD-08'] },
  'FW-07': { jurisdiction: 'United States', authority: 'Federal Reserve', gienControls: ['CD-04', 'CD-07', 'CD-09'] },
  'FW-08': { jurisdiction: 'European Union', authority: 'ESAs (EBA / ESMA / EIOPA)', gienControls: ['CD-04', 'CD-08', 'CD-09'] },
  'FW-09': { jurisdiction: 'European Union', authority: 'ENISA / National CSIRTs', gienControls: ['CD-04', 'CD-09'] },
  'FW-10': { jurisdiction: 'European Union', authority: 'EDPB', gienControls: ['CD-02', 'CD-03', 'CD-06'] },
  'FW-11': { jurisdiction: 'United States', authority: 'CFPB / FTC', gienControls: ['CD-02', 'CD-06'] },
  'FW-12': { jurisdiction: 'APAC (SG / HK)', authority: 'MAS / HKMA', gienControls: ['CD-05', 'CD-06', 'CD-07'] },
  'FW-13': { jurisdiction: 'United Kingdom', authority: 'FCA', gienControls: ['CD-01', 'CD-06', 'CD-09'] },
  'FW-14': { jurisdiction: 'Hong Kong SAR', authority: 'HKMA', gienControls: ['CD-04', 'CD-05', 'CD-08'] },
  'FW-15': { jurisdiction: 'United States', authority: 'SEC / FINRA', gienControls: ['CD-03', 'CD-09'] },
  'FW-16': { jurisdiction: 'Multilateral', authority: 'ICGC / GASO', gienControls: ['CD-01', 'CD-06', 'CD-10'] },
  'FW-17': { jurisdiction: 'Multi-Planetary', authority: 'Interstellar Council', gienControls: ['CD-03', 'CD-10'] },
  'FW-18': { jurisdiction: 'Deep Space', authority: 'Galactic Treaty Body', gienControls: ['CD-08', 'CD-10'] },
  'FW-19': { jurisdiction: 'Global Constitutional', authority: 'CFE Supervisory College', gienControls: ['CD-01', 'CD-07', 'CD-10'] },
  'FW-20': { jurisdiction: 'Global WORM Standard', authority: 'Omni-Sentinel College', gienControls: ['CD-03', 'CD-05', 'CD-06'] },
  'FW-21': { jurisdiction: 'France / European Union', authority: 'ANSM (Clinical & SaMD AI)', gienControls: ['CD-02', 'CD-06', 'CD-07'] },
};

const FRAMEWORK_ADAPTERS: FrameworkAdapterItem[] = REGULATORY_FRAMEWORKS.map((fw) => {
  const meta = FRAMEWORK_META[fw.id] || {
    jurisdiction: 'Global',
    authority: 'Supervisory Authority',
    gienControls: ['CD-01', 'CD-06'],
  };
  return {
    id: fw.id,
    name: fw.shortName,
    fullName: fw.fullName,
    articles: fw.articles,
    jurisdiction: meta.jurisdiction,
    authority: meta.authority,
    coveragePct: fw.overallScore,
    status: fw.gapCount === 0 ? 'VERIFIED' : fw.isCritical ? 'ELEVATED' : 'NOMINAL',
    gienControls: meta.gienControls,
  };
});

export const SubmissionPackageBuilderPage: React.FC = () => {
  const { showToast } = useToast();
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedFwIds, setSelectedFwIds] = useState<string[]>([
    'FW-01',
    'FW-02',
    'FW-05',
    'FW-06',
    'FW-08',
    'FW-16',
  ]);
  const [evalWindow, setEvalWindow] = useState('2026-12-03 09:00 UTC → 2026-12-04 09:00 UTC');
  const [selectedDomains, setSelectedDomains] = useState<string[]>(
    GIEN_CONTROL_DOMAINS.map((d) => d.id)
  );
  const [includeOptions, setIncludeOptions] = useState({
    riskIndices: true,
    zkmlProofs: true,
    pqcLedger: true,
    rteeAttestation: true,
    sdtReplayBundles: true,
    oscalSsp: true,
    cfeInvariants: true,
  });
  const [copiedDossier, setCopiedDossier] = useState(false);
  const [activeStakeholderTab, setActiveStakeholderTab] = useState<number>(0);
  const [splitView, setSplitView] = useState<boolean>(true);

  const presets = [
    {
      label: 'EU Regulatory Package',
      ids: ['FW-01', 'FW-08', 'FW-09', 'FW-10', 'FW-21'],
    },
    {
      label: 'US Federal Financial Package',
      ids: ['FW-02', 'FW-06', 'FW-07', 'FW-11', 'FW-15'],
    },
    {
      label: 'APAC Supervisory Package',
      ids: ['FW-12', 'FW-14', 'FW-05'],
    },
    {
      label: 'UK Regulatory Package',
      ids: ['FW-13', 'FW-04'],
    },
    {
      label: `Treaty-Grade Full Package (All ${FRAMEWORK_ADAPTERS.length})`,
      ids: FRAMEWORK_ADAPTERS.map((f) => f.id),
    },
  ];

  const selectedFrameworks = useMemo(
    () => FRAMEWORK_ADAPTERS.filter((f) => selectedFwIds.includes(f.id)),
    [selectedFwIds]
  );

  const avgCoverage = useMemo(() => {
    if (selectedFrameworks.length === 0) return 100;
    const sum = selectedFrameworks.reduce((acc, f) => acc + f.coveragePct, 0);
    return +(sum / selectedFrameworks.length).toFixed(2);
  }, [selectedFrameworks]);

  const toggleFw = (id: string) => {
    setSelectedFwIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleDomain = (id: string) => {
    setSelectedDomains((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const generatedTitle = `GIEN Protocol SGR-028 Multi-Jurisdictional Regulatory Submission Package (${selectedFrameworks.length} Frameworks | ${evalWindow})`;
  const generatedAbstract = `Cryptographically attested regulatory submission package compiled by the Unified Supervisory Control Plane v3.0 across ${selectedFrameworks.length} selected frameworks (${selectedFrameworks
    .map((f) => f.id)
    .join(', ')}) and ${selectedDomains.length} GIEN Control Domains. Mean compliance coverage: ${avgCoverage}%. Anchored to Post-Quantum WORM Ledger Block #18,492,045 with NIST FIPS 204 (ML-DSA-65) and FIPS 205 (SPHINCS+-256s) dual signatures.`;

  const handleExportReportPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const exportTime = new Date().toISOString();

      // Header Banner
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 36, 'F');

      doc.setFont('courier', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(34, 211, 238); // cyan-400
      doc.text('OMNI-SENTINEL REGULATORY SUBMISSION PACKAGE', 14, 15);

      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text(`FILING REF: GIEN-SGR028-2026-1007-0900 | OSCAL 1.1.2 SSP COMPLIANT`, 14, 22);
      doc.text(`EVALUATION WINDOW: ${evalWindow}`, 14, 27);
      doc.text(`POST-QUANTUM ANCHOR: NIST FIPS 204 (ML-DSA-65) | EXPORTED (UTC): ${exportTime}`, 14, 32);

      let y = 46;

      // Executive Summary
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('1. EXECUTIVE SUMMARY & ATTESTATION ABSTRACT', 14, y);
      doc.setDrawColor(203, 213, 225);
      doc.line(14, y + 2, 196, y + 2);
      y += 8;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      const splitAbstract = doc.splitTextToSize(generatedAbstract, 182);
      doc.text(splitAbstract, 14, y);
      y += splitAbstract.length * 4.2 + 6;

      // Systemic Risk Telemetry Indices Section
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('2. SYSTEMIC RISK TELEMETRY & GIEN INDICES SUMMARY', 14, y);
      doc.line(14, y + 2, 196, y + 2);
      y += 8;

      const indices = [
        { name: 'Composite Systemic Risk Index (S_sys)', value: '0.925', limit: '< 0.700', status: 'BREACH' },
        { name: 'Global Systemic Risk Indicator (G-SRI)', value: '0.650', limit: '< 0.650', status: 'CRITICAL' },
        { name: 'Corporate & Inter-Firm Coupling (C-SRI)', value: '0.880', limit: '< 0.800', status: 'BREACH' },
        { name: 'Constitutional Governance Resilience (CGR-I)', value: '0.890', limit: '> 0.950', status: 'CRITICAL' },
        { name: 'Cosmic Containment Readiness (CCR-I)', value: '0.650', limit: '> 0.800', status: 'BREACH' },
        { name: 'Existential Catastrophe Probability p(doom)', value: '0.0125', limit: '< 0.0100', status: 'WARNING' },
        { name: 'Cognitive Model Representation Drift (Δ_drift)', value: '0.078 Δ', limit: '< 0.050 Δ', status: 'WARNING' },
        { name: 'OSCAL Machine Policy Drift (Δ_OSCAL)', value: '-0.015 Δ', limit: '±0.025 Δ', status: 'NOMINAL' }
      ];

      doc.setFillColor(241, 245, 249);
      doc.rect(14, y, 182, 6, 'F');
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text('INDEX METRIC', 16, y + 4.2);
      doc.text('CURRENT', 115, y + 4.2);
      doc.text('SLA LIMIT', 145, y + 4.2);
      doc.text('STATUS', 175, y + 4.2);
      y += 7;

      indices.forEach((idx, i) => {
        if (i % 2 === 0) {
          doc.setFillColor(248, 250, 252);
          doc.rect(14, y - 1, 182, 5.5, 'F');
        }
        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(30, 41, 59);
        doc.text(idx.name, 16, y + 3);
        doc.text(idx.value, 115, y + 3);
        doc.text(idx.limit, 145, y + 3);
        if (idx.status === 'BREACH') doc.setTextColor(220, 38, 38);
        else if (idx.status === 'CRITICAL') doc.setTextColor(234, 88, 12);
        else if (idx.status === 'WARNING') doc.setTextColor(202, 138, 4);
        else doc.setTextColor(22, 163, 74);
        doc.text(idx.status, 175, y + 3);
        y += 5.5;
      });

      y += 6;

      // Regulatory Framework Adherence
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`3. REGULATORY FRAMEWORK ADHERENCE (${selectedFrameworks.length} FRAMEWORKS | AVG: ${avgCoverage}%)`, 14, y);
      doc.line(14, y + 2, 196, y + 2);
      y += 8;

      selectedFrameworks.forEach((fw) => {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`${fw.name} [${fw.id}] — Coverage: ${fw.coveragePct}% (${fw.status})`, 16, y);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`Jurisdiction: ${fw.jurisdiction} | Authority: ${fw.authority}`, 16, y + 4);
        y += 8.5;
      });

      const totalPages = doc.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setFont('courier', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text(`CONFIDENTIAL — SUPERVISORY FILING | SHA3-384: 0x9f8e7d...1b0a9f8e | PAGE ${p} OF ${totalPages}`, 14, 290);
      }

      doc.save(`GIEN-SGR028-Regulatory-Submission-Report-${Date.now()}.pdf`);
      showToast('Exported formal PDF regulatory submission report with headers, executive summaries, and index data.', {
        title: 'Regulatory Report Exported',
        variant: 'SUCCESS',
        detail: `${selectedFrameworks.length} Frameworks | 8 Risk Indices | PQC Signed`,
      });
    } catch (err) {
      console.error('Failed to export PDF report:', err);
      showToast('Failed to export regulatory PDF report.', {
        title: 'Export Failed',
        variant: 'CRITICAL',
      });
    }
  };

  const handleExportReportCSV = () => {
    const exportedAt = new Date().toISOString();
    const esc = (val: unknown) => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const rows: string[][] = [
      ['SECTION', 'IDENTIFIER', 'NAME', 'VALUE_OR_COVERAGE', 'TARGET_OR_JURISDICTION', 'STATUS', 'WINDOW_OR_ARTICLES', 'EXPORTED_UTC'],
      ['PACKAGE_META', 'GIEN-SGR028', generatedTitle, `${avgCoverage}%`, `${selectedFrameworks.length} Frameworks`, 'SEALED', evalWindow, exportedAt],
      ...selectedFrameworks.map((fw) => [
        'FRAMEWORK',
        fw.id,
        fw.name,
        `${fw.coveragePct}%`,
        `${fw.jurisdiction} (${fw.authority})`,
        fw.status,
        fw.articles,
        exportedAt,
      ]),
      ...selectedDomains.map((dId) => {
        const dom = GIEN_CONTROL_DOMAINS.find((d) => d.id === dId);
        return [
          'CONTROL_DOMAIN',
          dId,
          dom?.name || dId,
          `${dom?.complianceScore ?? 99}%`,
          'GIEN Control Mesh',
          dom?.status || 'OPTIMAL',
          evalWindow,
          exportedAt,
        ];
      }),
    ];
    const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GIEN-SGR028-Submission-Report-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported regulatory submission CSV (${selectedFrameworks.length} frameworks, ${selectedDomains.length} domains).`, {
      title: 'Submission CSV Exported',
      variant: 'SUCCESS',
    });
  };

  const handleExportStructuredAuditJson = () => {
    const exportTime = new Date().toISOString();
    const auditPayload = {
      $schema: "https://gien.governance/schemas/v2.4/external-audit-risk-report.json",
      reportType: "EXTERNAL_AUDIT_RISK_REPORT",
      filingReference: "GIEN-SGR028-2026-1007-0900",
      timestampUtc: exportTime,
      evaluationWindow: evalWindow,
      attestationAuthority: {
        body: "GIEN Joint Supervisory College & External Regulatory Examination Panel",
        pqcSuite: "NIST FIPS 204 (ML-DSA-65) & NIST FIPS 205 (SPHINCS+-256s)",
        merkleRoot: "0x9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e",
        wormStorageBlock: 18492045,
        hardwareEnclaveCoherencePct: 99.94,
      },
      executiveSummary: {
        title: generatedTitle,
        abstract: generatedAbstract,
        compositeReadinessScore: avgCoverage,
        overallPosture: "SYSTEMIC_BREACH_CONTAINMENT_ACTIVE",
      },
      systemicRiskTelemetryIndices: [
        { symbol: "S_sys", name: "Composite Systemic Risk Index", value: 0.925, baseline: 0.284, slaLimit: 0.700, status: "BREACH", unit: "index" },
        { symbol: "G-SRI", name: "Global Systemic Risk Indicator", value: 0.650, baseline: 0.340, slaLimit: 0.650, status: "CRITICAL", unit: "index" },
        { symbol: "C-SRI", name: "Corporate & Inter-Firm Risk", value: 0.880, baseline: 0.118, slaLimit: 0.800, status: "BREACH", unit: "index" },
        { symbol: "CGR-I", name: "Constitutional Governance Resilience", value: 0.890, baseline: 0.999, slaLimit: 0.950, status: "CRITICAL", unit: "index" },
        { symbol: "CCR-I", name: "Cosmic Containment Readiness Index", value: 0.650, baseline: 1.000, slaLimit: 0.800, status: "BREACH", unit: "index" },
        { symbol: "p(doom)_2026", name: "Existential Capability Risk", value: 0.0125, baseline: 0.0082, slaLimit: 0.0100, status: "WARNING", unit: "probability" },
        { symbol: "Δ_drift", name: "Cognitive Representation Drift", value: 0.078, baseline: 0.035, slaLimit: 0.050, status: "WARNING", unit: "delta" },
        { symbol: "Δ_OSCAL", name: "OSCAL Policy Delta", value: -0.015, baseline: 0.000, slaLimit: 0.025, status: "NOMINAL", unit: "delta" },
      ],
      regulatoryAdherence: selectedFrameworks.map((fw) => ({
        frameworkId: fw.id,
        frameworkName: fw.name,
        jurisdiction: fw.jurisdiction,
        authority: fw.authority,
        adherenceCoveragePct: fw.coveragePct,
        complianceStatus: fw.status,
        mappedGienControlDomains: fw.gienControls,
      })),
      gienControlDomainsAttested: selectedDomains.map((dId) => {
        const dom = GIEN_CONTROL_DOMAINS.find((d) => d.id === dId);
        return {
          id: dId,
          name: dom?.name || dId,
          complianceScore: dom?.complianceScore || 99,
          status: dom?.status || "OPTIMAL",
        };
      }),
      activeCircuitBreakers: [
        { code: "SCRAM_TIER_1", name: "Autonomous Compute Throttle", status: "ENGAGED", capRatio: 0.45 },
        { code: "CAPITAL_BUFFER_GSIFI", name: "Sovereign Capital Add-on", status: "MANDATED", addOnPct: 2.5 }
      ],
      auditVerificationHash: "0x38bdf8e4b8f3a9712c9d6402d8471e98bbcf4502847aefbc012849",
    };

    const blob = new Blob([JSON.stringify(auditPayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `GIEN-Audit-Risk-Report-Structured-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    showToast("Exported structured risk report JSON payload for external regulatory auditing.", {
      title: "External Audit Payload Exported",
      variant: "SUCCESS",
      detail: `${selectedFrameworks.length} Frameworks | 8 Risk Indices | PQC Cryptographic Seal`,
    });
  };

  const handleDownloadJsonOscal = () => {
    const telemetryExport = exportSystemicRiskTelemetryToRegulatorJson({
      evaluationWindow: evalWindow,
      selectedFrameworkIds: selectedFwIds,
      selectedControlDomainIds: selectedDomains,
    });
    const payload = {
      ...telemetryExport,
      filingReference: 'GIEN-SGR028-2026-1007-0900',
      evaluationWindow: evalWindow,
      oscalVersion: '1.1.2',
      frameworksIncluded: selectedFrameworks.map((f) => ({
        id: f.id,
        name: f.name,
        jurisdiction: f.jurisdiction,
        coveragePct: f.coveragePct,
        status: f.status,
      })),
      controlDomainsIncluded: selectedDomains,
      includedModules: includeOptions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GIEN-SGR028-Submission-Package-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded signed JSON/OSCAL 1.1.2 regulatory submission package with full systemic-risk telemetry.', {
      title: 'OSCAL Submission Package Exported',
      variant: 'SUCCESS',
      detail: `${selectedFrameworks.length} Frameworks | 12 Risk Indices | WORM Block #18,492,045`,
    });
  };

  const handleDownloadMarkdown = () => {
    const md = `<title>${generatedTitle}</title>\n\n<abstract>${generatedAbstract}</abstract>\n\n<content>\n# 1. Selected Frameworks (${selectedFrameworks.length})\n${selectedFrameworks
      .map((f) => `- **${f.name}** (${f.jurisdiction} | ${f.authority}): ${f.coveragePct}% — ${f.status}`)
      .join('\n')}\n\n# 2. GIEN Control Domains Included\n${selectedDomains.join(', ')}\n\n# 3. Omni-Sentinel Endpoint Telemetry & TEE Attestation Architecture\n- Telemetry Stream & Polling: /api/v1/telemetry/systemic-risk, /api/v1/attestation/tee-tpm, ws://localhost:8080/telemetry\n- Systemic Indices Monitored: S_sys, G-SRI, C-SRI, CGR-I, CCR-I, G-SRI-VII, A-SRI, P-SRI, p(doom), p(doom)_kernel, Δ_drift, Δ_OSCAL\n- Hardware Root of Trust: 100% PCR_MATCH=TRUE across AMD SEV-SNP, Intel TDX, AWS Nitro, TPM 2.0 HSM, NVIDIA H100 CC\n\n# 4. 2026–2035 Master Governance Reference\n- Full Report Title: Navigating the Landscape of AI Safety and Global Governance\n- Cross-Jurisdictional Coverage: EU AI Act, NIST AI RMF & AI 600-1, ISO/IEC 42001, Basel III/IV, Fed SR 11-7 & SR 26-2, DORA, NIS2, GDPR, FCRA/ECOA, MAS/HKMA FEAT, FCA SMCR & Consumer Duty, HKMA Fintech 2030 AI², SEC Rule 17a-4, ANSM SaMD, and GIEN Treaties.\n\n# 5. Cryptographic Attestation\n- Merkle Root: 0x9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e\n- Primary Signature: ML-DSA-65 (FIPS 204)\n- Secondary Signature: SPHINCS+-256s (FIPS 205)\n- WORM Anchor: Block #18,492,045\n</content>`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GIEN-SGR028-Submission-Dossier-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded signed Markdown/Text submission dossier with <title>/<abstract>/<content> structure.', {
      title: 'Markdown Dossier Exported',
      variant: 'SUCCESS',
    });
  };

  const handleDownloadDaily0900Dossier = () => {
    const dailyDossier = `<title>GIEN & Omni-Sentinel v2.4 Daily Supervisory Dossier (Evaluation Window: ${evalWindow})</title>

<abstract>Daily regulator-ready DevSecOps, AI governance, systemic-risk supervisory, and compliance dossier summarizing the 24-hour window ending 2026-12-04 09:00 UTC across the fictional GIEN governance mesh and Omni-Sentinel v2.4 stack. Metrics derived from baseline simulation fixtures are explicitly marked [SIMULATED / PLACEHOLDER]. Covers all 12 systemic-risk indices (S_sys, G-SRI, C-SRI, CGR-I, CCR-I, G-SRI-VII, A-SRI, P-SRI, p(doom), p(doom)_kernel, Δ_drift, Δ_OSCAL), Control Domains CD-01 to CD-10, GIEN-ZTAI-02 remediation, StaR-MoE routing stability, zkML/SnarkPack/STARK liveness, FIPS 203/204/205 AWS S3 Object Lock WORM batches, hardware TEE/TPM PCR_MATCH=TRUE status, OSCAL 1.2.3 & OPA-Rego validation, CFE-1.0 / Protocol SGR-028 invariants, and a prioritized EU AI Act (Reg. 2024/1689) + DORA (Reg. 2022/2554) CI & knowledge-backbone plan.</abstract>

<content>
# 1. Systemic-Risk Telemetry (24h Window: ${evalWindow})
- S_sys: 0.925 [SIMULATED / PLACEHOLDER] | G-SRI: 0.650 [SIMULATED / PLACEHOLDER] | C-SRI: 0.880 [SIMULATED / PLACEHOLDER]
- CGR-I: 0.890 [SIMULATED / PLACEHOLDER] | CCR-I: 0.650 [SIMULATED / PLACEHOLDER] | G-SRI-VII: 0.410 [SIMULATED / PLACEHOLDER]
- A-SRI: 0.340 [SIMULATED / PLACEHOLDER] | P-SRI: 0.290 [SIMULATED / PLACEHOLDER] | p(doom): 0.0125% [SIMULATED / PLACEHOLDER]
- p(doom)_kernel: 0.0085% [SIMULATED / PLACEHOLDER] | Δ_drift: +0.078 [SIMULATED / PLACEHOLDER] | Δ_OSCAL: -0.015 (OSCAL 1.2.3) [SIMULATED / PLACEHOLDER]

# 2. Crypto, WORM & TEE/TPM Assurance
- AWS S3 Object Lock (s3://omni-sentinel-pqc-worm-audit): 10/12 batches COMMITTED_LOCKED (COMPLIANCE 10Y, LegalHold=ON, ML-DSA-87 FIPS 204). Latest: BATCH-PQC-20261202115520-0012.
- Hardware TEE/TPM Enclaves: 7/7 local enclave profiles PCR_MATCH=TRUE (AMD SEV-SNP, Intel TDX 1.5, AWS Nitro, TPM 2.0 HSM, Apple SEP, NVIDIA H100 CC GPU, K8s vTPM 2.0); Mesh RTEE coherence 99.94% [SIMULATED / PLACEHOLDER].

# 3. EU AI Act (Reg. 2024/1689) & DORA (Reg. 2022/2554) Prioritized Implementation Plan
- P0 (Immediate): Automated G-SRI breach & telemetry risk-vector audit (omni_sentinel_telemetry_log_auditor.py) + DORA Art. 19 incident timers (4h/24h/72h/1m) + CI/CD SBOM/ML-DSA-87 evidence gating.
- P1 (Short-Term): OSCAL 1.2.3 Assessment Results / SSP Ajv validation + OPA-Rego CI compliance gates + EU AI Act Art. 9/10/12/15 technical file automation + RAG provenance HNSW signing.
- P2 (Medium-Term): Post-quantum dual signatures across WORM telemetry archives + SnarkPack/STARK zkML fairness & weight-parity continuous attestations.
</content>`;
    const blob = new Blob([dailyDossier], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GIEN-Daily-Supervisory-Dossier-0900UTC-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded Daily 09:00 UTC Regulator-Ready Dossier (<title>/<abstract>/<content>).', {
      title: '09:00 UTC Daily Dossier Exported',
      variant: 'SUCCESS',
    });
  };

  const handleDownloadMasterLandscapeReport = () => {
    const masterReport = `<title>Navigating the Landscape of AI Safety and Global Governance</title>\n\n<abstract>Regulator-ready 2026–2035 architectural blueprint and governance dossier for the Omni-Sentinel / GIEN v2.4 platform. Integrates real-time telemetry across 12 GIEN indices (S_sys, G-SRI, C-SRI, CGR-I, CCR-I, G-SRI-VII, A-SRI, P-SRI, p(doom), p(doom)_kernel, Δ_drift, Δ_OSCAL), hardware TEE/TPM PCR_MATCH=TRUE attestation, high-assurance RAG DevSecOps, EAIP v2.4 containment, zkML proofs, OSCAL 1.1.2 / OPA-Rego pipelines, PQC FIPS 203–205 WORM ledgers, and 21 regulatory frameworks including ANSM, EU AI Act, DORA, NIST AI RMF & AI 600-1, ISO 42001, Basel III/IV, SR 11-7, SR 26-2, NIS2, GDPR, FCRA/ECOA, MAS/HKMA FEAT, FCA SMCR & Consumer Duty, HKMA Fintech 2030 AI², SEC Rule 17a-4, and GIEN treaties.</abstract>\n\n<content>\n# 1. Scope, 2026–2035 Roadmap & Omni-Sentinel Real-Time Endpoint Architecture\n- Phase VI-δ (2026–2027): Statutory consolidation, constant-time FIPS 203/204/205 migration, 15m S3 Object Lock WORM SLA, and live /api/v1/telemetry/systemic-risk + /api/v1/attestation/tee-tpm endpoint streaming.\n- Phase VII (2028–2030): Supervisory Digital Twin Panels 13–15, EAIP v2.4 recursive delegation bounds, and SnarkPack zkML fairness/checksum proofs.\n- Phase VIII–IX (2031–2035): Hardware-enforced p(doom)_kernel <= 10^-5 guarantees, VoiceCommander SCRAM interlocks, and continuous STARK OSCAL 1.1.2 streaming.\n\n# 2. Cross-Jurisdictional Mapping (${selectedFrameworks.length} Active Selections)\n${selectedFrameworks
      .map((f) => `- ${f.name} [${f.id} | ${f.jurisdiction}]: ${f.coveragePct}% (${f.status})`)
      .join('\n')}\n\n# 3. High-Assurance RAG DevSecOps, PromptArchitect & Workspace Governance\n- Signed HNSW corpus ingestion, {{variable}} schema validation, LCS semantic diffing, Google Workspace audit sync, and immutable WORM Merkle-DAG anchoring.\n</content>`;
    const blob = new Blob([masterReport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Navigating-AI-Safety-Global-Governance-2026-2035-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded tagged master report: Navigating the Landscape of AI Safety and Global Governance.', {
      title: 'Master Governance Report Exported',
      variant: 'SUCCESS',
    });
  };

  const handleCopyClipboard = () => {
    navigator.clipboard.writeText(
      `<title>${generatedTitle}</title>\n<abstract>${generatedAbstract}</abstract>`
    );
    setCopiedDossier(true);
    setTimeout(() => setCopiedDossier(false), 2000);
    showToast('Copied signed submission package to clipboard.', {
      title: 'Copied to Clipboard',
      variant: 'INFO',
    });
  };

  const stakeholderPathways = [
    {
      role: '1. Supervisory Authorities & Regulators',
      items: [
        { title: 'Mandate Automated SGR-028 Continuous Telemetry Ingestion', timeline: 'Q4 2026', priority: 'CRITICAL', ref: 'Protocol SGR-028 / GIEN-05', desc: 'Replace static quarterly PDF filings with real-time OSCAL 1.1.2 assessment-results streaming anchored to PQC WORM ledgers.' },
        { title: 'Enforce Hardware RTEE Quote Coherence Floors (>= 99.90%)', timeline: 'Q1 2027', priority: 'HIGH', ref: 'GIEN-02 / SR 26-2', desc: 'Require continuous TPM 2.0 / vTPM PCR0–PCR7 attestation across all high-risk AI inference clusters.' },
        { title: 'Adopt Zero-Knowledge Proof Audits (zkML) for Model Fairness & Bounds', timeline: 'Q1 2027', priority: 'HIGH', ref: 'GIEN-04 / EU AI Act Art. 15', desc: 'Verify demographic parity and routing stability via Groth16/STARK proofs without exposing proprietary weights.' },
        { title: 'Certify Post-Quantum Dual-Signature Ledgers Under FIPS 204/205', timeline: 'Q2 2027', priority: 'HIGH', ref: 'GIEN-03 / SEC Rule 17a-4', desc: 'Require ML-DSA-65 + SPHINCS+-256s dual signatures on all immutable audit logs.' },
        { title: 'Operationalize Supervisory Digital Twin Panels 13–15 for Stress Drills', timeline: 'Q2 2027', priority: 'MEDIUM', ref: 'GIEN-08 / Basel IV / DORA', desc: 'Mandate deterministic replay bundles (RPL-BNDL) for cross-G-SIFI contagion and PQC degradation scenarios.' },
      ],
    },
    {
      role: '2. Internal Governance Engineers',
      items: [
        { title: 'Enforce Constant-Time PQC Decapsulation (liboqs-gien v3.1.2-ct)', timeline: 'IMMEDIATE', priority: 'CRITICAL', ref: 'GIEN-ZTAI-02', desc: 'Maintain hardware cache-line flushing and Dudect timing invariance (t < 4.5) across all SGX/TDX/SEV-SNP nodes.' },
        { title: 'Maintain StaR-MoE Routing Entropy H(R) >= 6.85 bits', timeline: 'CONTINUOUS', priority: 'HIGH', ref: 'GIEN-01', desc: 'Tune auxiliary load-balancing loss (α=0.01, z-loss=0.001) across all 128 experts to prevent expert collapse.' },
        { title: 'Keep OSCAL 1.1.2 Drift Δ_OSCAL < 0.005 via GitOps Sync', timeline: 'CONTINUOUS', priority: 'HIGH', ref: 'GIEN-05 / GIEN-06', desc: 'Bind ArgoCD v2.12 admission hooks to OPA Gatekeeper & Kyverno 142 policy rules.' },
        { title: 'Enforce Autonomous Supervisory Agent KL-Divergence Ceiling (< 0.005)', timeline: 'CONTINUOUS', priority: 'HIGH', ref: 'GIEN-07', desc: 'Keep ASA-04 in Level-1 Soft-Sandboxed Canary until drift returns below 0.0020.' },
        { title: 'Verify SnarkPack 48:1 Batch Compression Latency (< 20ms)', timeline: 'CONTINUOUS', priority: 'MEDIUM', ref: 'GIEN-04', desc: 'Monitor GPU/ASIC prover cluster utilization to ensure zero proof backlog.' },
      ],
    },
    {
      role: '3. Supervisory Colleges (Cross-Border / Multi-Agency)',
      items: [
        { title: 'Harmonize Cross-Jurisdictional Equivalency via OSCAL 1.1.2', timeline: '2026–2027', priority: 'CRITICAL', ref: 'GIEN-10 / ICGC-GASO', desc: 'Establish mutual recognition of OSCAL 1.1.2 SSPs across EU AI Office, US Fed/OCC/NIST, MAS, HKMA, and FCA.' },
        { title: 'Deploy Shared Cross-Border Contagion Circuit Breakers (C-SRI / G-SRI)', timeline: 'Q1 2027', priority: 'HIGH', ref: 'GIEN-08 / Panel 13', desc: 'Synchronize automated liquidity and AI inference circuit breakers when S_sys approaches 0.65.' },
        { title: 'Establish Joint Post-Quantum Key Ceremony & Root Trust Anchors', timeline: 'Q2 2027', priority: 'HIGH', ref: 'GIEN-03', desc: 'Federate SPHINCS+-256s root verification keys across 12 sovereign supervisory nodes.' },
        { title: 'Conduct Synchronized Black-Unicorn-7 Multi-Jurisdictional Drills', timeline: 'BI-ANNUAL', priority: 'HIGH', ref: 'DRILL-047', desc: 'Execute joint deterministic replay stress tests across 28 G-SIFIs and 68 LFIs.' },
        { title: 'Ratify Epoch I → Epoch II Relativistic Light-Cone Governance Standards', timeline: '2028–2035', priority: 'MEDIUM', ref: 'GIEN-09 / CFE-1.0', desc: 'Prepare treaty protocols for cis-lunar and deep-space delay-tolerant supervisory consensus.' },
      ],
    },
    {
      role: '4. Executive Leadership & Boards (G-SIFIs / LFIs)',
      items: [
        { title: 'Integrate p(doom) & S_sys Ceilings into Board Risk Appetite Statements', timeline: 'IMMEDIATE', priority: 'CRITICAL', ref: 'SMCR / SR 11-7', desc: 'Bind executive fiduciary sign-off (FCA SMCR SMF24 / US SR 11-7) to cryptographically verified SGR-028 briefings.' },
        { title: 'Maintain 1.14x Capability-Control Parity Surplus Margin', timeline: 'CONTINUOUS', priority: 'HIGH', ref: 'GIEN-01 / GIEN-09', desc: 'Prohibit deployment of any frontier AI capability tier unless governance verification throughput exceeds 1.10x.' },
        { title: 'Fund Full Hardware RTEE Enclave Expansion Across All Tier-1 Workloads', timeline: 'FY 2027', priority: 'HIGH', ref: 'GIEN-02', desc: 'Ensure 100% of customer-facing and algorithmic trading inference executes inside attested confidential compute.' },
        { title: 'Certify Zero-Knowledge Consumer Fairness & Adverse Action Explainability', timeline: 'Q4 2026', priority: 'HIGH', ref: 'FCRA/ECOA / Consumer Duty', desc: 'Eliminate disparate impact liabilities with mathematically proven zkML fairness certificates.' },
        { title: 'Track Ω-GAR (94.2%) Readiness Toward Epoch I Consolidation Milestones', timeline: '2026–2035', priority: 'MEDIUM', ref: 'Ω-GAR / CFE-1.0', desc: 'Benchmark institutional AI governance maturity against the 28 CFE-1.0 constitutional invariants.' },
      ],
    },
    {
      role: '5. Educational & Research Stakeholders',
      items: [
        { title: 'Curriculum Module 1: Constitutional AI & TLA+ Formal Specification', timeline: 'OPEN ACCESS', priority: 'EDUCATIONAL', ref: 'CFE-1.0 (INV-01..28)', desc: 'Study formal temporal logic proofs guaranteeing non-bypassability of safety kernels (p(doom)_kernel <= 10^-5).' },
        { title: 'Curriculum Module 2: Zero-Knowledge Machine Learning (zkML) & PQC Ledgers', timeline: 'OPEN ACCESS', priority: 'EDUCATIONAL', ref: 'GIEN-03 / GIEN-04', desc: 'Hands-on verification of Groth16/PLONK/STARK proofs and NIST FIPS 203/204/205 post-quantum primitives.' },
        { title: 'Curriculum Module 3: Systemic Contagion Modeling in Supervisory Digital Twins', timeline: 'OPEN ACCESS', priority: 'EDUCATIONAL', ref: 'SDT Panels 13–15', desc: 'Explore multi-agent cascade containment and deterministic replay bundles (RPL-BNDL-13..15).' },
        { title: 'Curriculum Module 4: Long-Horizon & Multiversal Governance Architecture', timeline: 'OPEN ACCESS', priority: 'EDUCATIONAL', ref: 'ECTP / Epoch II', desc: 'Analyze relativistic light-cone consensus and Eternal Corpus Transmission Protocol (ECTP) archival.' },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-100 flex items-center gap-3 font-mono">
          <FileText className="text-indigo-400" />
          REGULATOR-READY SUBMISSION PACKAGE BUILDER &amp; STRATEGIC PATHWAYS
        </h1>
        <p className="text-xs font-mono text-gray-400 mt-1">
          Interactive 4-step wizard generating PQC-signed multi-jurisdictional regulatory dossiers in &lt;title&gt;, &lt;abstract&gt;, &lt;content&gt; format, plus strategic pathways for 5 stakeholder groups.
        </p>
      </div>

      {/* SECTION A: 4-STEP SUBMISSION PACKAGE BUILDER WIZARD */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800 pb-4 font-mono">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Interactive 4-Step Regulatory Submission Package Wizard
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Selected: {selectedFrameworks.length} Frameworks • {selectedDomains.length} GIEN Domains • Mean Coverage: {avgCoverage}%
            </p>
          </div>
          <div className="flex gap-2 text-xs">
            {[
              { step: 1 as const, label: '1. Frameworks' },
              { step: 2 as const, label: '2. Scope & Window' },
              { step: 3 as const, label: '3. Gap Analysis' },
              { step: 4 as const, label: '4. Sign & Export' },
            ].map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setWizardStep(s.step)}
                className={`px-3 py-1.5 rounded-lg border transition-colors ${
                  wizardStep === s.step
                    ? 'bg-indigo-600 text-white border-indigo-400 font-bold'
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* STEP 1: SELECT FRAMEWORKS */}
        {wizardStep === 1 && (
          <div className="space-y-4 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-gray-400">Quick-Select Presets:</span>
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setSelectedFwIds(p.ids)}
                  className="px-2.5 py-1 rounded bg-indigo-950/70 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/70 text-[11px]"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {FRAMEWORK_ADAPTERS.map((fw) => {
                const checked = selectedFwIds.includes(fw.id);
                return (
                  <label
                    key={fw.id}
                    className={`p-3 rounded-lg border cursor-pointer flex items-start gap-2.5 transition-colors ${
                      checked
                        ? 'bg-indigo-950/50 border-indigo-500 text-gray-100'
                        : 'bg-gray-950 border-gray-800 text-gray-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFw(fw.id)}
                      className="mt-0.5 accent-indigo-500"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-xs truncate">{fw.name}</div>
                      <div className="text-[10px] text-gray-400">
                        {fw.jurisdiction} • {fw.coveragePct}%
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setWizardStep(2)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                Next: Configure Evaluation Window &amp; Scope →
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: CONFIGURE EVALUATION WINDOW & SCOPE */}
        {wizardStep === 2 && (
          <div className="space-y-4 font-mono text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-950 border border-gray-800 rounded-lg p-4 space-y-3">
                <div className="text-indigo-400 font-bold uppercase">
                  Evaluation Window &amp; GIEN Control Domains (01–10)
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">24-Hour Evaluation Window</label>
                  <input
                    type="text"
                    value={evalWindow}
                    onChange={(e) => setEvalWindow(e.target.value)}
                    className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-1.5 text-gray-100"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {GIEN_CONTROL_DOMAINS.map((d) => (
                    <label key={d.id} className="flex items-center gap-2 text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedDomains.includes(d.id)}
                        onChange={() => toggleDomain(d.id)}
                        className="accent-indigo-500"
                      />
                      <span>
                        {d.id} ({d.complianceScore}%)
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="bg-gray-950 border border-gray-800 rounded-lg p-4 space-y-2.5">
                <div className="text-indigo-400 font-bold uppercase">
                  Cryptographic &amp; Telemetry Evidence Bundles to Include
                </div>
                {Object.entries(includeOptions).map(([key, val]) => (
                  <label key={key} className="flex items-center justify-between py-1 border-b border-gray-900 cursor-pointer">
                    <span className="text-gray-200">{key}</span>
                    <input
                      type="checkbox"
                      checked={val}
                      onChange={() =>
                        setIncludeOptions((prev) => ({
                          ...prev,
                          [key]: !prev[key as keyof typeof prev],
                        }))
                      }
                      className="accent-indigo-500"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setWizardStep(1)}
                className="px-4 py-2 rounded-lg bg-gray-800 text-gray-300"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setWizardStep(3)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
              >
                Next: Automated Control Mapping &amp; Gap Analysis →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: AUTOMATED CONTROL MAPPING & GAP ANALYSIS */}
        {wizardStep === 3 && (
          <div className="space-y-4 font-mono text-xs">
            <div className="bg-gray-950 border border-gray-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-indigo-400 font-bold uppercase">
                  Automated OSCAL 1.1.2 Control Mapping &amp; Gap Synthesis
                </span>
                <span className="text-emerald-400 font-bold">
                  Composite Readiness: {avgCoverage}%
                </span>
              </div>
              <ProgressBar value={avgCoverage} colorClass="bg-emerald-500" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                {selectedFrameworks.map((fw) => (
                  <div
                    key={fw.id}
                    className="p-3 rounded bg-gray-900 border border-gray-800 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-gray-100">{fw.name}</div>
                      <div className="text-[10px] text-gray-400">
                        Mapped Controls: {fw.gienControls.join(', ')} ({fw.articles})
                      </div>
                    </div>
                    <StatusBadge status={fw.status} text={`${fw.coveragePct}%`} size="sm" />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setWizardStep(2)}
                className="px-4 py-2 rounded-lg bg-gray-800 text-gray-300"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setWizardStep(4)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                Step 4: Generate &amp; Sign Package →
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: GENERATE & SIGN PACKAGE WITH LIVE SPLIT-SCREEN PDF PREVIEW */}
        {wizardStep === 4 && (
          <div className="space-y-4 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-950/40 border border-indigo-500/40 rounded-lg p-4">
              <div>
                <div className="text-emerald-400 font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  PQC DUAL-SIGNED SUBMISSION PACKAGE READY FOR TRANSMISSION
                </div>
                <div className="text-[11px] text-gray-300 mt-0.5">
                  Merkle Root: 0x9f8e7d6c5b4a3f2e1d0c... • Primary: ML-DSA-65 • Root: SPHINCS+-256s • WORM Block #18,492,045
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSplitView(!splitView)}
                  className={`px-3 py-1.5 rounded border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    splitView
                      ? "bg-indigo-900/60 border-indigo-500 text-indigo-300"
                      : "bg-gray-800 border-gray-700 text-gray-300 hover:text-white"
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  {splitView ? "Split Preview (Active)" : "Enable Split View"}
                </button>
                <button
                  type="button"
                  onClick={handleExportStructuredAuditJson}
                  className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center gap-1.5 shadow-md shadow-amber-950"
                >
                  <FileJson className="w-3.5 h-3.5" /> Export Audit JSON
                </button>
                <button
                  type="button"
                  onClick={handleExportReportPDF}
                  className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 shadow-md shadow-sky-950"
                >
                  <FileText className="w-3.5 h-3.5" /> Export Report (PDF)
                </button>
                <button
                  type="button"
                  data-testid="submission-export-csv-btn"
                  onClick={handleExportReportCSV}
                  className="px-3 py-1.5 rounded bg-teal-600 hover:bg-teal-500 text-white font-bold flex items-center gap-1.5 shadow-md shadow-teal-950"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Export Report (CSV)
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJsonOscal}
                  className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download JSON/OSCAL
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Download Markdown
                </button>
                <button
                  type="button"
                  data-testid="download-daily-0900utc-dossier-btn"
                  onClick={handleDownloadDaily0900Dossier}
                  className="px-3 py-1.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white font-bold flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" /> Daily 09:00 UTC Dossier
                </button>
                <button
                  type="button"
                  data-testid="download-master-landscape-report-btn"
                  onClick={handleDownloadMasterLandscapeReport}
                  className="px-3 py-1.5 rounded bg-purple-700 hover:bg-purple-600 text-white font-bold flex items-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5" /> Master Governance Report
                </button>
                <button
                  type="button"
                  onClick={handleCopyClipboard}
                  className="px-3 py-1.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 flex items-center gap-1.5"
                >
                  {copiedDossier ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedDossier ? "Copied" : "Copy Dossier"}
                </button>
              </div>
            </div>

            {/* Unified PDF & CSV Compliance Report Utility */}
            <ComplianceReportExportUtility
              contextView="SUBMISSION_PACKAGE"
              evaluationWindowOverride={evalWindow}
              selectedFrameworkIds={selectedFwIds}
              selectedDomainIds={selectedDomains}
            />

            {/* SPLIT-SCREEN CONTAINER */}
            <div className={`grid gap-4 ${splitView ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"}`}>
              {/* LEFT PANE: Package Summary & Attestation Metadata */}
              <div className="space-y-4">
                <TaggedDocument title={generatedTitle} abstractText={generatedAbstract}>
                  <div className="space-y-3 text-gray-300">
                    <div>
                      <span className="text-indigo-400 font-bold">1. Included Regulatory Frameworks ({selectedFrameworks.length}):</span>{" "}
                      {selectedFrameworks.map((f) => `${f.name} (${f.coveragePct}%)`).join(" | ")}
                    </div>
                    <div>
                      <span className="text-indigo-400 font-bold">2. Attested GIEN Control Domains ({selectedDomains.length}):</span>{" "}
                      {selectedDomains.join(", ")} — Overall OSCAL 1.2.3 / 1.1.2 Pass Rate: 99.3% (290/292 controls satisfied; Δ_OSCAL = 0.0003) [SIMULATED].
                    </div>
                    <div>
                      <span className="text-indigo-400 font-bold">3. Cryptographic &amp; Hardware Verification Summary:</span>{" "}
                      48/48 RTEE Nodes Attested (Coherence 99.94%, PCR0–PCR7 Match TRUE) • 28/28 CFE-1.0 Constitutional Invariants Proven • S_sys = 0.925 • p(doom)_kernel = 0.0142.
                    </div>
                    <div>
                      <span className="text-indigo-400 font-bold">4. Post-Quantum WORM Audit Chain:</span>{" "}
                      NIST FIPS 204 ML-DSA-65 &amp; FIPS 205 SPHINCS+-256s Dual Signatures Committed to Immutable Storage.
                    </div>
                  </div>
                </TaggedDocument>

                <div className="bg-gray-950 border border-gray-800 rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center text-xs font-bold text-gray-300 border-b border-gray-800 pb-2">
                    <span className="text-indigo-400 uppercase">Package Modules &amp; Verified Payload</span>
                    <span className="text-emerald-400">Status: SEALED &amp; COMPLIANT</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-400">
                    <div>• 12 Systemic Risk Indices: <strong className="text-gray-200">Included</strong></div>
                    <div>• zkML Proving Pipeline: <strong className="text-gray-200">Halo2 / Groth16</strong></div>
                    <div>• Hardware Remote Attestation: <strong className="text-gray-200">AMD SEV-SNP</strong></div>
                    <div>• OSCAL 1.1.2 Catalog: <strong className="text-gray-200">14 Crosswalks</strong></div>
                    <div>• SDT Stress Replay Bundles: <strong className="text-gray-200">Panels 13–15</strong></div>
                    <div>• TLA+ Proof Invariants: <strong className="text-gray-200">24/24 Verified</strong></div>
                  </div>
                </div>
              </div>

              {/* RIGHT PANE: Live High-Fidelity PDF Regulatory Document Preview */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-slate-800">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-sky-400" />
                    <span className="text-xs font-bold text-slate-100 uppercase tracking-wide">
                      Live Regulatory Report Preview (A4 Formal Submission)
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-950/80 text-sky-300 border border-sky-800">
                    Page 1 of 1 • Pre-Rendered
                  </span>
                </div>

                {/* Simulated A4 Document Paper Container */}
                <div className="bg-slate-900 border border-slate-700/80 rounded-lg p-5 shadow-2xl space-y-4 max-h-[580px] overflow-y-auto text-[11px] text-slate-300 font-sans">
                  {/* PDF Header Band */}
                  <div className="bg-slate-950 border border-slate-800 p-3 rounded text-left font-mono">
                    <div className="text-xs font-bold text-cyan-400">
                      OMNI-SENTINEL REGULATORY SUBMISSION PACKAGE
                    </div>
                    <div className="text-[9px] text-slate-400 mt-0.5">
                      FILING REF: GIEN-SGR028-2026-1007-0900 | OSCAL 1.1.2 SSP COMPLIANT
                    </div>
                    <div className="text-[9px] text-slate-500">
                      WINDOW: {evalWindow} • ATTESTATION: NIST FIPS 204 (ML-DSA-65)
                    </div>
                  </div>

                  {/* Section 1: Executive Summary */}
                  <div>
                    <div className="text-xs font-bold text-slate-100 font-mono uppercase pb-1 border-b border-slate-700 flex justify-between">
                      <span>1. Executive Summary &amp; Attestation Abstract</span>
                      <span className="text-emerald-400 text-[10px]">VERIFIED</span>
                    </div>
                    <p className="text-[10px] text-slate-300 mt-2 leading-relaxed">
                      {generatedAbstract}
                    </p>
                  </div>

                  {/* Section 2: Systemic Risk Indices Table */}
                  <div>
                    <div className="text-xs font-bold text-slate-100 font-mono uppercase pb-1 border-b border-slate-700">
                      2. Systemic Risk Telemetry &amp; GIEN Indices Summary
                    </div>
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full text-[10px] font-mono text-left">
                        <thead className="bg-slate-950 text-slate-400 text-[9px] uppercase border-b border-slate-800">
                          <tr>
                            <th className="py-1.5 px-2">Index Metric</th>
                            <th className="py-1.5 px-2">Current</th>
                            <th className="py-1.5 px-2">SLA Limit</th>
                            <th className="py-1.5 px-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          <tr className="hover:bg-slate-800/50">
                            <td className="py-1.5 px-2 font-semibold">Composite Systemic Risk (S_sys)</td>
                            <td className="py-1.5 px-2 text-cyan-300">0.925</td>
                            <td className="py-1.5 px-2 text-slate-400">&lt; 0.700</td>
                            <td className="py-1.5 px-2 text-red-400 font-bold">BREACH</td>
                          </tr>
                          <tr className="hover:bg-slate-800/50">
                            <td className="py-1.5 px-2 font-semibold">Global Systemic Risk (G-SRI)</td>
                            <td className="py-1.5 px-2 text-cyan-300">0.650</td>
                            <td className="py-1.5 px-2 text-slate-400">&lt; 0.650</td>
                            <td className="py-1.5 px-2 text-orange-400 font-bold">CRITICAL</td>
                          </tr>
                          <tr className="hover:bg-slate-800/50">
                            <td className="py-1.5 px-2 font-semibold">Corporate Agent Coupling (C-SRI)</td>
                            <td className="py-1.5 px-2 text-cyan-300">0.880</td>
                            <td className="py-1.5 px-2 text-slate-400">&lt; 0.800</td>
                            <td className="py-1.5 px-2 text-red-400 font-bold">BREACH</td>
                          </tr>
                          <tr className="hover:bg-slate-800/50">
                            <td className="py-1.5 px-2 font-semibold">Constitutional Resilience (CGR-I)</td>
                            <td className="py-1.5 px-2 text-cyan-300">0.890</td>
                            <td className="py-1.5 px-2 text-slate-400">&gt; 0.950</td>
                            <td className="py-1.5 px-2 text-orange-400 font-bold">CRITICAL</td>
                          </tr>
                          <tr className="hover:bg-slate-800/50">
                            <td className="py-1.5 px-2 font-semibold">Containment Readiness (CCR-I)</td>
                            <td className="py-1.5 px-2 text-cyan-300">0.650</td>
                            <td className="py-1.5 px-2 text-slate-400">&gt; 0.800</td>
                            <td className="py-1.5 px-2 text-red-400 font-bold">BREACH</td>
                          </tr>
                          <tr className="hover:bg-slate-800/50">
                            <td className="py-1.5 px-2 font-semibold">Existential Probability p(doom)</td>
                            <td className="py-1.5 px-2 text-cyan-300">0.0125</td>
                            <td className="py-1.5 px-2 text-slate-400">&lt; 0.0100</td>
                            <td className="py-1.5 px-2 text-yellow-400 font-bold">WARNING</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Section 3: Framework Adherence Preview */}
                  <div>
                    <div className="text-xs font-bold text-slate-100 font-mono uppercase pb-1 border-b border-slate-700 flex justify-between">
                      <span>3. Regulatory Adherence ({selectedFrameworks.length} Frameworks)</span>
                      <span className="text-cyan-400 text-[10px]">Avg: {avgCoverage}%</span>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {selectedFrameworks.slice(0, 5).map((fw) => (
                        <div key={fw.id} className="flex justify-between items-center text-[10px] bg-slate-950/60 p-1.5 rounded border border-slate-800">
                          <span className="font-semibold text-slate-200">{fw.name}</span>
                          <span className="text-emerald-400 font-mono font-bold">{fw.coveragePct}% ({fw.status})</span>
                        </div>
                      ))}
                      {selectedFrameworks.length > 5 && (
                        <div className="text-[9px] text-slate-500 font-mono text-center">
                          + {selectedFrameworks.length - 5} additional frameworks documented in full export.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Document Footer */}
                  <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-[9px] font-mono text-slate-500">
                    <span>CONFIDENTIAL SUPERVISORY FILING • SHA3-384 ANCHORED</span>
                    <span className="text-purple-400 font-bold">WORM BLOCK #18,492,045</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SECTION B: STRATEGIC PATHWAYS & GOVERNANCE RECOMMENDATIONS (5 STAKEHOLDER TABS) */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-gray-800 pb-3 font-mono">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Strategic Pathways &amp; Governance Recommendations by Stakeholder Group
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Actionable supervisory, technical, cross-border, board-level, and research recommendations.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {stakeholderPathways.map((sp, idx) => (
              <button
                key={sp.role}
                type="button"
                onClick={() => setActiveStakeholderTab(idx)}
                className={`px-2.5 py-1.5 rounded border transition-colors ${
                  activeStakeholderTab === idx
                    ? 'bg-indigo-950 text-indigo-300 border-indigo-500 font-bold'
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {sp.role}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
          {stakeholderPathways[activeStakeholderTab].items.map((item) => (
            <div
              key={item.title}
              className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950/70 text-indigo-300 border border-indigo-800">
                  {item.ref} • Timeline: {item.timeline}
                </span>
                <StatusBadge
                  status={item.priority === 'CRITICAL' ? 'CRITICAL' : 'NOMINAL'}
                  text={item.priority}
                  size="sm"
                />
              </div>
              <h3 className="text-sm font-bold text-gray-100">{item.title}</h3>
              <p className="text-gray-300 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
