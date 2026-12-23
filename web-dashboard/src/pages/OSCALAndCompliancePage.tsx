import React, { useState } from 'react';
import {
  FileCheck,
  Download,
  Eye,
  Search,
} from 'lucide-react';
import {
  REGULATORY_FRAMEWORKS,
  RegulatoryFrameworkSpec,
} from '../data/gienDossierData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import {
  CodeBlock,
  DetailDrawer,
  ProgressBar,
} from '../components/gien/GienComponents';
import { CrossJurisdictionalComplianceDataGrid } from '../components/compliance/CrossJurisdictionalComplianceDataGrid';
import { DoraComplianceDashboard } from '../components/compliance/DoraComplianceDashboard';
import { DORAReadinessTracker } from '../components/compliance/DORAReadinessTracker';
import { DORARiskMonitor } from '../components/compliance/DORARiskMonitor';
import { DORARoadmapTimeline } from '../components/compliance/DORARoadmapTimeline';
import { EUAIACTComplianceMapping } from '../components/compliance/EUAIACTComplianceMapping';
import { CITrustBackbone } from '../components/governance/CITrustBackbone';
import { RegulatoryTimeline } from '../components/compliance/RegulatoryTimeline';
import { ComplianceGapHeatmap } from '../components/compliance/ComplianceGapHeatmap';
import { DeploymentPipelineMonitor } from '../components/compliance/DeploymentPipelineMonitor';
import { OSCALValidationTool } from '../components/compliance/OSCALValidationTool';
import { ComplianceBreachDensityHeatmap } from '../components/compliance/ComplianceBreachDensityHeatmap';
import { generateBrandedOscalCompliancePdf } from '../utils/oscalPdfReportGenerator';
import { RegulatoryExportEngine } from '../components/compliance/RegulatoryExportEngine';
import { ComplianceAuditTrendViewer } from '../components/compliance/ComplianceAuditTrendViewer';

interface SignedOscalArtefact {
  id: string;
  filename: string;
  format: string;
  size: string;
  sha384Hash: string;
  schemaVersion: string;
  pqcSignatureStatus: string;
  previewJson: string;
}

const SIGNED_OSCAL_ARTEFACTS: SignedOscalArtefact[] = [
  {
    id: 'ART-01',
    filename: 'gien-ssp-v4.0-oscal-1.1.2.json',
    format: 'OSCAL-JSON',
    size: '428 KB',
    sha384Hash: '0x9f8a7c12...4e2b9104',
    schemaVersion: 'OSCAL 1.1.2',
    pqcSignatureStatus: 'VERIFIED',
    previewJson: JSON.stringify(
      {
        'system-security-plan': {
          uuid: '7f9a8c12-4d3e-4b91-9a10-0018492045ff',
          metadata: {
            title: 'GIEN Planetary & Multiversal Governance Mesh SSP v4.0',
            version: '4.0.12',
            'oscal-version': '1.1.2',
          },
          'control-implementation': {
            domains: 'CD-01 through CD-10',
            frameworksMapped: 20,
            deltaOscal: 0.007,
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: 'ART-02',
    filename: 'gien-opa-rego-policy-bundle-v2.4.json',
    format: 'OPA-BUNDLE',
    size: '312 KB',
    sha384Hash: '0x3c91b74e...5012a9b8',
    schemaVersion: 'OPA v0.68.0',
    pqcSignatureStatus: 'VERIFIED',
    previewJson: JSON.stringify(
      {
        bundle_id: 'urn:gien:opa:constitutional-bundle-2026',
        policies_active: 184,
        mean_evaluation_latency_ms: 0.18,
        pqc_seal: 'FIPS-204-ML-DSA-65 + FIPS-205-SPHINCS+',
      },
      null,
      2
    ),
  },
  {
    id: 'ART-03',
    filename: 'sgr-028-cross-jurisdictional-matrix.json',
    format: 'SGR-028-JSON',
    size: '518 KB',
    sha384Hash: '0x8a4f2c91...a6c7b801',
    schemaVersion: 'Protocol SGR-028 v4.2',
    pqcSignatureStatus: 'SEALED',
    previewJson: JSON.stringify(
      {
        protocol: 'SGR-028',
        frameworks: 20,
        control_domains: 10,
        worm_retention: '100-Year Object Lock COMPLIANCE Mode',
      },
      null,
      2
    ),
  },
];

export const OSCALAndCompliancePage: React.FC = () => {
  const { showToast } = useToast();
  const [selectedTier, setSelectedTier] = useState<'ALL' | 'STATUTORY' | 'TREATY'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFramework, setSelectedFramework] = useState<RegulatoryFrameworkSpec | null>(null);
  const [selectedArtefact, setSelectedArtefact] = useState<SignedOscalArtefact | null>(null);
  const [selectedRegoIdx, setSelectedRegoIdx] = useState<number>(0);

  const oscalSspJson = `{
  "system-security-plan": {
    "uuid": "7f9a8c12-4d3e-4b91-9a10-0018492045ff",
    "metadata": {
      "title": "GIEN Planetary & Multiversal Governance Mesh SSP v4.0",
      "last-modified": "2026-10-07T09:00:00Z",
      "version": "4.0.12",
      "oscal-version": "1.1.2"
    },
    "system-characteristics": {
      "system-name": "Omni-Sentinel Enterprise AI Governance Stack v2.4",
      "security-sensitivity-level": "treaty-grade-high-assurance",
      "status": { "state": "operational" }
    },
    "system-implementation": {
      "rtee-enclave-nodes": 48,
      "k8s-zero-trust-clusters": 14,
      "star-moe-experts": 128
    },
    "control-implementation": {
      "description": "GIEN Control Domains CD-01 to CD-10 Continuous Compliance Mapping",
      "implemented-requirements": [
        { "control-id": "CD-01", "satisfied": "42/42", "delta-oscal": 0.0001 },
        { "control-id": "CD-03", "satisfied": "38/38", "pqc": "ML-DSA-65 + SPHINCS+" },
        { "control-id": "CD-06", "satisfied": "72/72", "frameworks": "20/20 MAPPED" }
      ]
    }
  }
}`;

  const regoPolicies = [
    {
      name: 'gien.ztai.enclave_attestation',
      domain: 'CD-04',
      code: `package gien.ztai.enclave_attestation

default allow_inference = false

# Require hardware quote coherence >= 99.50% and PCR0-7 golden match
allow_inference {
  input.rtee.pcr_match == true
  input.rtee.coherence_score >= 99.50
  input.pqc.kem_algorithm == "ML-KEM-1024-CT"
  input.ztai_02.patched_version == "liboqs-gien-v3.1.2-ct"
}`,
    },
    {
      name: 'gien.moe.routing_stability',
      domain: 'CD-02',
      code: `package gien.moe.routing_stability

default routing_healthy = false

routing_healthy {
  input.star_moe.load_balance_coeff >= 0.95
  input.star_moe.routing_entropy_bits >= 3.85
  input.star_moe.collapse_events_24h == 0
  input.star_moe.top_k == 4
}`,
    },
    {
      name: 'gien.pqc.worm_anchor',
      domain: 'CD-03',
      code: `package gien.pqc.worm_anchor

default commit_valid = false

commit_valid {
  input.signature.primary == "FIPS-204-ML-DSA-65"
  input.signature.root_anchor == "FIPS-205-SLH-DSA-SHAKE-256s"
  input.worm.object_lock_mode == "COMPLIANCE"
  input.merkle_dag.tamper_events == 0
}`,
    },
    {
      name: 'gien.cfe.constitutional_invariants',
      domain: 'CD-01',
      code: `package gien.cfe.constitutional_invariants

default epoch_transition_permitted = false

epoch_transition_permitted {
  input.cfe_version == "CFE-1.0"
  input.invariants_verified == 24
  input.pdoom_kernel <= 0.0001
  input.systemic_risk_s_sys < 0.35
}`,
    },
  ];

  const filteredFrameworks = REGULATORY_FRAMEWORKS.filter((fw) => {
    const matchTier =
      selectedTier === 'ALL' ||
      (selectedTier === 'TREATY' ? fw.isTreatyGrade : !fw.isTreatyGrade);
    const matchQuery =
      !searchQuery.trim() ||
      fw.shortName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      fw.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      fw.articles.toLowerCase().includes(searchQuery.toLowerCase());
    return matchTier && matchQuery;
  });

  const handleDownloadArtefact = (art: SignedOscalArtefact) => {
    const blob = new Blob([art.previewJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = art.filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded machine-readable artefact ${art.filename} (${art.size}).`, {
      title: 'OSCAL / OPA Artefact Exported',
      variant: 'SUCCESS',
      detail: `SHA3-384: ${art.sha384Hash} • Schema: ${art.schemaVersion}`,
    });
  };

  const handleExportBrandedOscalPdf = () => {
    const fileName = generateBrandedOscalCompliancePdf({
      sspTitle: 'GIEN Planetary & Multiversal Governance Mesh SSP v4.0',
      oscalVersion: 'OSCAL 1.1.2',
      controlsAssessed: 466,
      controlsTotal: 472,
      deltaOscal: 0.007,
      activeRegoPolicies: 184,
      evaluations24h: '14,820,400',
      frameworks: REGULATORY_FRAMEWORKS,
    });
    showToast(`Generated formal OSCAL 1.1.2 technical compliance dossier (${fileName}).`, {
      title: 'Branded OSCAL PDF Report Exported',
      variant: 'SUCCESS',
      detail: '466/472 controls | NIST FIPS 204/205 sealed',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-100 flex items-center gap-3 font-mono">
            <FileCheck className="text-indigo-400" />
            OSCAL 1.1.2, OPA-REGO COMPLIANCE-AS-CODE &amp; {REGULATORY_FRAMEWORKS.length}-FRAMEWORK REGULATORY MATRIX
          </h1>
          <p className="text-xs font-mono text-gray-400 mt-1">
            Machine-readable OSCAL 1.1.2 System Security Plan (SSP), OPA-Rego policy engine telemetry, and interactive cross-jurisdictional compliance data-grid mapping {REGULATORY_FRAMEWORKS.length} frameworks to GIEN Control Domains CD-01 through CD-10.
          </p>
        </div>
        <button
          type="button"
          data-testid="export-oscal-branded-pdf-btn"
          onClick={handleExportBrandedOscalPdf}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-xs font-bold flex items-center gap-2 shrink-0 self-start lg:self-auto"
        >
          <Download className="w-4 h-4" /> EXPORT BRANDED OSCAL 1.1.2 PDF
        </button>
      </div>

      {/* SECTION A: OSCAL 1.1.2 & OPA-REGO COMPLIANCE-AS-CODE KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 font-mono">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-[11px] text-gray-400">OSCAL 1.1.2 CONTROLS ASSESSED</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">466 / 472 (98.7%)</div>
          <div className="text-[11px] text-gray-400 mt-1">Δ_OSCAL Drift: 0.007 (&lt; 0.020)</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-[11px] text-gray-400">ACTIVE OPA-REGO POLICIES</div>
          <div className="text-2xl font-bold text-indigo-300 mt-1">184 POLICIES</div>
          <div className="text-[11px] text-emerald-400 mt-1">Mean Latency: 0.18 ms</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-[11px] text-gray-400">24H POLICY EVALUATIONS</div>
          <div className="text-2xl font-bold text-gray-100 mt-1">14,820,400</div>
          <div className="text-[11px] text-amber-400 mt-1">23 Legitimate Policy Blocks</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-[11px] text-gray-400">REGULATORY FRAMEWORKS</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">20 / 20 MAPPED</div>
          <div className="text-[11px] text-gray-400 mt-1">15 Statutory + 5 Treaty-Grade</div>
        </div>
      </div>

      {/* SECTION A.5: COMPLIANCE AUDIT HISTORY & TREND REPORT VIEWER */}
      <ComplianceAuditTrendViewer />

      {/* SECTION B: INTERACTIVE CROSS-JURISDICTIONAL COMPLIANCE DATA-GRID */}
      <CrossJurisdictionalComplianceDataGrid />

      {/* SECTION C: EU DORA OPERATIONAL RESILIENCE KPI TRACKER & MILESTONE READINESS */}
      <DoraComplianceDashboard />
      <DORAReadinessTracker />
      <DORARiskMonitor />
      <DORARoadmapTimeline />
      <RegulatoryTimeline />

      {/* SECTION C1.5: CRYPTOGRAPHICALLY SIGNED DORA / EU AI ACT REGULATORY EXPORT ENGINE */}
      <RegulatoryExportEngine />

      {/* SECTION C2: EU AI ACT HIGH-RISK OBLIGATION MAPPING & GAP ANALYZER */}
      <EUAIACTComplianceMapping />
      <ComplianceGapHeatmap />

      {/* SECTION C3: CI TRUST BACKBONE & DEPLOYMENT PIPELINE MONITOR */}
      <CITrustBackbone />
      <DeploymentPipelineMonitor />

      {/* SECTION D: LOCAL AJV OSCAL 1.1.2 SSP VALIDATION TOOL */}
      <OSCALValidationTool />

      {/* SECTION E: TEMPORAL COMPLIANCE BREACH DENSITY HEATMAP */}
      <ComplianceBreachDensityHeatmap />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* OSCAL 1.1.2 SSP Viewer */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between font-mono">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              OSCAL 1.1.2 System Security Plan (SSP) &amp; Assessment-Results
            </span>
            <StatusBadge status="VERIFIED" text="SCHEMA 1.1.2 VALID" size="sm" />
          </div>
          <CodeBlock
            title="gien-ssp-v4.0-oscal-1.1.2.json (Live Extract)"
            language="OSCAL-JSON"
            code={oscalSspJson}
          />
        </div>

        {/* OPA-Rego Policy Engine Viewer */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between font-mono">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
              OPA-Rego Compliance-as-Code Policy Engine (184 Active Rules)
            </span>
            <div className="flex gap-1.5">
              {regoPolicies.map((rp, idx) => (
                <button
                  key={rp.domain}
                  type="button"
                  onClick={() => setSelectedRegoIdx(idx)}
                  className={`px-2 py-1 rounded text-[10px] font-mono border ${
                    selectedRegoIdx === idx
                      ? 'bg-indigo-950 text-indigo-300 border-indigo-500 font-bold'
                      : 'bg-gray-950 text-gray-400 border-gray-800'
                  }`}
                >
                  {rp.domain}
                </button>
              ))}
            </div>
          </div>
          <CodeBlock
            title={`${regoPolicies[selectedRegoIdx].name}.rego`}
            language="OPA-REGO"
            code={regoPolicies[selectedRegoIdx].code}
          />
        </div>
      </div>

      {/* Machine-Readable Artefacts Catalogue */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
            Machine-Readable OSCAL 1.1.2 &amp; OPA-Rego Signed Artefacts Catalogue
          </span>
          <span className="text-xs text-gray-400">
            All artefacts anchored to Post-Quantum WORM Ledger with SHA3-384 + ML-DSA-65
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs text-gray-300">
            <thead className="bg-gray-950 text-[10px] uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Filename</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">SHA3-384 Digest</th>
                <th className="px-4 py-3">PQC Signature</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {SIGNED_OSCAL_ARTEFACTS.map((art) => (
                <tr key={art.id} className="hover:bg-gray-800/40">
                  <td className="px-4 py-2.5 font-bold text-indigo-300">{art.filename}</td>
                  <td className="px-4 py-2.5">{art.format}</td>
                  <td className="px-4 py-2.5">{art.size}</td>
                  <td className="px-4 py-2.5 text-gray-400">{art.sha384Hash}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge status={art.pqcSignatureStatus} size="sm" />
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setSelectedArtefact(art)}
                      className="px-2.5 py-1 rounded bg-gray-950 hover:bg-gray-800 text-indigo-300 border border-gray-700 text-[10px] inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" /> VIEW
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadArtefact(art)}
                      className="px-2.5 py-1 rounded bg-indigo-950/70 hover:bg-indigo-900 text-indigo-200 border border-indigo-700 text-[10px] inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3" /> DOWNLOAD
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Framework Dossier Cards */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-gray-800 pb-4">
          <div>
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-indigo-300">
              Statutory &amp; Treaty-Grade Framework Dossier Cards (20 Frameworks)
            </h2>
            <p className="text-xs font-mono text-gray-400 mt-0.5">
              Click any framework card to inspect its articles and statutory compliance score.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="flex items-center bg-gray-950 border border-gray-800 rounded-lg px-2.5 py-1">
              <Search className="w-3.5 h-3.5 text-gray-400 mr-1.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 20 frameworks..."
                className="bg-transparent text-gray-100 focus:outline-none text-xs w-40"
              />
            </div>
            {(['ALL', 'STATUTORY', 'TREATY'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setSelectedTier(tier)}
                className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
                  selectedTier === tier
                    ? 'bg-indigo-950 text-indigo-300 border-indigo-500 font-bold'
                    : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredFrameworks.map((fw) => (
            <div
              key={fw.id}
              onClick={() => setSelectedFramework(fw)}
              className="bg-gray-950 border border-gray-800 hover:border-indigo-500/70 rounded-xl p-4 cursor-pointer transition-all space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-800">
                    {fw.id} • {fw.isTreatyGrade ? 'Treaty-Grade' : 'Statutory'}
                  </span>
                  <h3 className="text-sm font-bold text-gray-100 mt-1.5 font-mono">
                    {fw.fullName}
                  </h3>
                </div>
                <StatusBadge status={fw.gapCount === 0 ? 'VERIFIED' : 'NOMINAL'} size="sm" />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-gray-400">Compliance Score</span>
                  <span className="text-emerald-400 font-bold">{fw.overallScore}%</span>
                </div>
                <ProgressBar label="Compliance Score" value={fw.overallScore} colorClass="bg-emerald-500" />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-900 text-[11px] font-mono text-indigo-400">
                <span>Articles: {fw.articles}</span>
                <span>Open Gaps: {fw.gapCount}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Framework Detail Drawer */}
      <DetailDrawer
        isOpen={!!selectedFramework}
        onClose={() => setSelectedFramework(null)}
        title={selectedFramework ? selectedFramework.fullName : ''}
        subtitle={
          selectedFramework
            ? `${selectedFramework.id} • Articles: ${selectedFramework.articles} • Score: ${selectedFramework.overallScore}%`
            : ''
        }
      >
        {selectedFramework && (
          <div className="space-y-4 font-mono text-xs">
            <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5">
              <div className="text-indigo-400 font-bold uppercase mb-1">Statutory Scope</div>
              <p className="text-gray-300 leading-relaxed">
                Continuous OSCAL 1.1.2 &amp; OPA-Rego verification across {selectedFramework.articles}. Overall satisfaction score: {selectedFramework.overallScore}% ({selectedFramework.gapCount} open findings).
              </p>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Artefact JSON Viewer Drawer */}
      <DetailDrawer
        isOpen={!!selectedArtefact}
        onClose={() => setSelectedArtefact(null)}
        title={selectedArtefact ? selectedArtefact.filename : ''}
        subtitle={
          selectedArtefact
            ? `${selectedArtefact.format} (${selectedArtefact.schemaVersion}) • SHA3-384: ${selectedArtefact.sha384Hash}`
            : ''
        }
      >
        {selectedArtefact && (
          <div className="space-y-4 font-mono text-xs">
            <CodeBlock
              title={selectedArtefact.filename}
              language={selectedArtefact.format}
              code={selectedArtefact.previewJson}
            />
            <button
              type="button"
              onClick={() => handleDownloadArtefact(selectedArtefact)}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Download Signed Artefact ({selectedArtefact.size})
            </button>
          </div>
        )}
      </DetailDrawer>
    </div>
  );
};
