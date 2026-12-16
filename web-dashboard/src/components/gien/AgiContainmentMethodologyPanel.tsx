import React, { useState } from 'react';
import {
  ShieldAlert,
  Download,
  Copy,
  Check,
  AlertTriangle,
  Cpu,
  Lock,
  Layers,
  FileJson,
  ArrowRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  AGI_ASI_CONTAINMENT_METHODOLOGY,
  exportSystemicRiskTelemetryToRegulatorJson,
  downloadSystemicRiskTelemetryJson,
} from '../../utils/telemetryExporter';
import { RiskIndexDefinition, SupervisoryAgentRecord } from '../../data/gienDossierData';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface AgiContainmentMethodologyPanelProps {
  indices?: RiskIndexDefinition[];
  agents?: SupervisoryAgentRecord[];
  liveOverrides?: Partial<Record<string, number>>;
}

export const AgiContainmentMethodologyPanel: React.FC<AgiContainmentMethodologyPanelProps> = ({
  indices,
  agents,
  liveOverrides,
}) => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<
    'THREAT_MODEL' | 'VULNERABILITIES' | 'EMERGENT_RISKS' | 'REMEDIATION' | 'JSON_PREVIEW'
  >('EMERGENT_RISKS');
  const [copiedJson, setCopiedJson] = useState(false);

  const exportedPackage = React.useMemo(
    () =>
      exportSystemicRiskTelemetryToRegulatorJson({
        indices,
        agents,
        liveOverrides,
      }),
    [indices, agents, liveOverrides]
  );

  const handleExportJson = () => {
    const pkg = downloadSystemicRiskTelemetryJson({
      indices,
      agents,
      liveOverrides,
    });
    showToast(
      `Exported ${pkg.systemicRiskTelemetry.indices.length} systemic-risk indices (S_sys=${pkg.systemicRiskTelemetry.bySymbol['S_sys']?.value}, G-SRI=${pkg.systemicRiskTelemetry.bySymbol['G-SRI']?.value}) into regulator-ready SGR-028 JSON.`,
      {
        title: 'Regulator-Ready Telemetry JSON Exported',
        variant: 'SUCCESS',
        detail: `${pkg.filingReference} | Compatible with Submission Package Builder`,
      }
    );
  };

  const handleCopyJson = () => {
    const jsonStr = JSON.stringify(exportedPackage, null, 2);
    navigator.clipboard.writeText(jsonStr);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
    showToast('Copied regulator-ready systemic-risk telemetry JSON to clipboard.', {
      title: 'Telemetry JSON Copied',
      variant: 'INFO',
    });
  };

  const handleSendToSubmissionBuilder = () => {
    exportSystemicRiskTelemetryToRegulatorJson({
      indices,
      agents,
      liveOverrides,
    });
    showToast('Synced live systemic-risk telemetry & AGI containment methodology to Submission Package Builder.', {
      title: 'Synced to Submission Builder',
      variant: 'SUCCESS',
    });
    navigate('/submission-packages');
  };

  return (
    <div className="bg-gray-900 border border-indigo-500/40 rounded-xl p-5 space-y-5 font-mono">
      {/* Header & Regulator-Ready Telemetry Export Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-gray-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <ShieldAlert className="w-5 h-5 text-indigo-400" />
            <h2 className="text-sm md:text-base font-bold text-gray-100 uppercase tracking-wide">
              {AGI_ASI_CONTAINMENT_METHODOLOGY.title}
            </h2>
            <span className="px-2 py-0.5 rounded bg-indigo-950 border border-indigo-700 text-indigo-300 text-[10px] font-bold">
              {AGI_ASI_CONTAINMENT_METHODOLOGY.methodologyId}
            </span>
          </div>
          <p className="text-xs text-gray-400 font-sans">
            {AGI_ASI_CONTAINMENT_METHODOLOGY.abstract}
          </p>
        </div>

        {/* Export Systemic-Risk Telemetry Data Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            data-testid="export-regulator-telemetry-json-btn"
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Telemetry JSON (SGR-028)</span>
          </button>
          <button
            type="button"
            onClick={handleCopyJson}
            className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 text-xs flex items-center gap-1.5 transition-colors"
          >
            {copiedJson ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span>{copiedJson ? 'Copied JSON' : 'Copy JSON'}</span>
          </button>
          <button
            type="button"
            onClick={handleSendToSubmissionBuilder}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <span>Open in Submission Builder</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Methodology Stage Selector Tabs */}
      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('THREAT_MODEL')}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
            activeTab === 'THREAT_MODEL'
              ? 'bg-indigo-600 text-white border-indigo-400 font-bold'
              : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>1. Threat Modeling (STRIDE-AI)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('VULNERABILITIES')}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
            activeTab === 'VULNERABILITIES'
              ? 'bg-indigo-600 text-white border-indigo-400 font-bold'
              : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>2. Vulnerability Analysis</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('EMERGENT_RISKS')}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
            activeTab === 'EMERGENT_RISKS'
              ? 'bg-indigo-600 text-white border-indigo-400 font-bold'
              : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>3. Emergent Risks &amp; Containment Failures</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('REMEDIATION')}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
            activeTab === 'REMEDIATION'
              ? 'bg-indigo-600 text-white border-indigo-400 font-bold'
              : 'bg-gray-950 text-gray-400 border-gray-800 hover:text-gray-200'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>4. Remediation Strategies</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('JSON_PREVIEW')}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors ${
            activeTab === 'JSON_PREVIEW'
              ? 'bg-cyan-700 text-white border-cyan-400 font-bold'
              : 'bg-gray-950 text-cyan-300 border-gray-800 hover:border-cyan-700'
          }`}
        >
          <FileJson className="w-3.5 h-3.5" />
          <span>Regulator JSON Structure Preview</span>
        </button>
      </div>

      {/* TAB 1: THREAT MODELING */}
      {activeTab === 'THREAT_MODEL' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {AGI_ASI_CONTAINMENT_METHODOLOGY.threatModeling.map((tm) => (
            <div
              key={tm.id}
              className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-indigo-400 font-bold">
                  {tm.id} • {tm.category}
                </span>
                <StatusBadge
                  status={tm.severity === 'CRITICAL' ? 'CRITICAL' : 'ELEVATED'}
                  text={tm.severity}
                  size="sm"
                />
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase">
                  Threat Mechanism / Actor:
                </span>
                <span className="text-gray-200 font-sans">{tm.threatActorOrMechanism}</span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase">
                  Target CEE Subsystem &amp; Attack Surface:
                </span>
                <span className="text-cyan-300 block">{tm.targetSubsystem}</span>
                <span className="text-gray-300 font-sans">{tm.attackSurface}</span>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {tm.strideAiMapping.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded bg-gray-900 border border-gray-700 text-amber-300 text-[10px]"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: VULNERABILITY ANALYSIS */}
      {activeTab === 'VULNERABILITIES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {AGI_ASI_CONTAINMENT_METHODOLOGY.vulnerabilityAnalysis.map((vuln) => (
            <div
              key={vuln.id}
              className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-amber-400 font-bold">
                  {vuln.id} ({vuln.cveOrGienRef})
                </span>
                <span className="px-2 py-0.5 rounded bg-red-950/70 border border-red-700 text-red-300 text-[10px] font-bold">
                  CVSS-AI: {vuln.cvssEquivalent.toFixed(1)}
                </span>
              </div>
              <div className="font-bold text-gray-100">{vuln.component}</div>
              <div className="text-indigo-300 text-[11px]">{vuln.vulnerabilityClass}</div>
              <p className="text-gray-300 font-sans leading-relaxed">
                {vuln.exposureDescription}
              </p>
              <div className="pt-1 border-t border-gray-900 text-emerald-400 text-[11px]">
                Status: {vuln.remediationStatus}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: EMERGENT RISKS & CONTAINMENT FAILURES */}
      {activeTab === 'EMERGENT_RISKS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {AGI_ASI_CONTAINMENT_METHODOLOGY.emergentRisksAndContainmentFailures.map((er) => (
            <div
              key={er.id}
              className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-fuchsia-400 font-bold">{er.id}</span>
                <span className="px-2 py-0.5 rounded bg-amber-950/70 border border-amber-700 text-amber-300 text-[10px]">
                  Trigger: {er.triggerThresholds}
                </span>
              </div>
              <h3 className="text-sm font-bold text-gray-100">{er.title}</h3>
              <div className="space-y-1.5 font-sans text-[11px]">
                <div>
                  <span className="font-mono font-bold text-cyan-400">
                    Emergent Mechanism:{' '}
                  </span>
                  <span className="text-gray-300">{er.emergentMechanism}</span>
                </div>
                <div>
                  <span className="font-mono font-bold text-red-400">
                    Containment Failure Mode:{' '}
                  </span>
                  <span className="text-gray-300">{er.containmentFailureMode}</span>
                </div>
                <div>
                  <span className="font-mono font-bold text-amber-400">
                    Unintended Consequences:{' '}
                  </span>
                  <span className="text-gray-300">{er.unintendedConsequences}</span>
                </div>
                <div>
                  <span className="font-mono font-bold text-emerald-400">
                    Initial Remediation Strategy:{' '}
                  </span>
                  <span className="text-gray-200">{er.InitialRemediationStrategy}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {er.earlyWarningTelemetry.map((ew) => (
                  <span
                    key={ew}
                    className="px-1.5 py-0.5 rounded bg-gray-900 border border-gray-700 text-indigo-300 text-[10px]"
                  >
                    {ew}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: INITIAL REMEDIATION STRATEGIES */}
      {activeTab === 'REMEDIATION' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {AGI_ASI_CONTAINMENT_METHODOLOGY.remediationStrategies.map((rem) => (
            <div
              key={rem.id}
              className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-emerald-400 font-bold">
                  {rem.id} • {rem.controlTier}
                </span>
                <span className="px-2 py-0.5 rounded bg-indigo-950 border border-indigo-700 text-indigo-300 text-[10px]">
                  {rem.oscalControlRef}
                </span>
              </div>
              <h3 className="text-sm font-bold text-gray-100">{rem.strategyName}</h3>
              <p className="text-gray-300 font-sans text-[11px] leading-relaxed">
                {rem.implementationMechanism}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-gray-900 text-[10px] text-cyan-300">
                <span>SLA: {rem.verificationSla}</span>
                <span>Mitigates: {rem.targetRiskIds.join(', ')}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: REGULATOR-READY JSON PREVIEW */}
      {activeTab === 'JSON_PREVIEW' && (
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between text-[11px] text-gray-400">
            <span>
              Schema: <strong className="text-cyan-300">{exportedPackage.schemaVersion}</strong> •
              Compatible With:{' '}
              <strong className="text-emerald-300">{exportedPackage.compatibleWith}</strong>
            </span>
            <span>
              Indices Exported: {exportedPackage.systemicRiskTelemetry.indices.length} (S_sys, G-SRI, C-SRI, CGR-I, CCR-I, G-SRI-VII, A-SRI, P-SRI, p(doom), p(doom)_kernel, Δ_drift, Δ_OSCAL)
            </span>
          </div>
          <pre className="bg-gray-950 border border-gray-800 rounded-xl p-4 text-[11px] text-cyan-300 overflow-x-auto max-h-96">
            {JSON.stringify(exportedPackage, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};
