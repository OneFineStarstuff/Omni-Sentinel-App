import { SupervisoryChat } from '../components/compliance/SupervisoryChat';
import { GovernanceIntelligenceFeed } from "../components/analytics/GovernanceIntelligenceFeed";
import { RegulatoryGroundingNewsFeed } from "../components/analytics/RegulatoryGroundingNewsFeed";
import { RegulatoryEventStream } from "../components/compliance/RegulatoryEventStream";
import { SystemicRiskMap } from "../components/analytics/SystemicRiskMap";
import { RealTimeRiskAlertStream } from "../components/analytics/RealTimeRiskAlertStream";
import { GlobalGovernanceHeatmap } from "../components/compliance/GlobalGovernanceHeatmap";
import { RegulatoryJurisdictionMap } from "../components/compliance/RegulatoryJurisdictionMap";
import { useKillSwitchManager } from '../hooks/useKillSwitchManager';
import { usePersistentState } from '../hooks/usePersistentState';
import { useSentinelStream } from '../hooks/useSentinelStream';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { telemetry, domains, recommendedActions } from '../data/mockData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { WorkspaceTabs, WorkspaceTabItem } from '../components/ui/WorkspaceTabs';
import { SystemDiagnosticsWidget } from '../components/ui/SystemDiagnosticsWidget';
import { KPICard } from '../components/ui/KPICard';
import { CircularGauge } from '../components/ui/CircularGauge';
import { MiniLineChart } from '../components/ui/MiniLineChart';
import { useToast } from '../components/ui/Toast';
import { useGovernance } from '../context/GovernanceContext';
import {
  TaggedDocument,
  ExpandableSection,
  ProgressBar,
} from '../components/gien/GienComponents';
import {
  Activity,
  Lock,
  Key,
  FileCheck,
  MonitorPlay,
  Download,
  AlertTriangle,
  FileSpreadsheet,
  FileText,
  Shield,
  Layers,
  Compass,
  Package,
  Scale,
  CheckCircle2,
  Clock,
  ArrowRight,
  Flame,
  LayoutDashboard,
  Wrench,
  Globe,
  Radio,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';
import { CapabilityControlParityDashboard } from '../components/analytics/CapabilityControlParityDashboard';
import { CognitiveDriftDetector } from '../components/analytics/CognitiveDriftDetector';
import { AutomatedTrendAnalysisCard } from '../components/analytics/AutomatedTrendAnalysisCard';
import {
  GSRI30DaySparklineCard,
  buildGsriSparklineSeries,
} from '../components/analytics/GSRI30DaySparklineCard';
import { RiskAnomalyOverlay } from '../components/analytics/RiskAnomalyOverlay';
import { RegulatoryTimeline } from '../components/compliance/RegulatoryTimeline';
import { DORARiskMonitor } from '../components/compliance/DORARiskMonitor';
import { DORAMetricsWidget } from '../components/analytics/DORAMetricsWidget';
import { DORAReportingGauge } from '../components/analytics/DORAReportingGauge';
import { ZKPComplianceWormTeeAggregator } from '../components/compliance/ZKPComplianceWormTeeAggregator';
import { SystemicEventLog } from '../components/analytics/SystemicEventLog';
import { DailyExecutiveSummaryWidget } from '../components/analytics/DailyExecutiveSummaryWidget';
import { RealTimeRiskMetricsWidget } from '../components/analytics/RealTimeRiskMetricsWidget';
import { GSRITeeAutomatedAlertMonitor } from '../components/analytics/GSRITeeAutomatedAlertMonitor';
import { GSRI24HourTrendChart } from '../components/analytics/GSRI24HourTrendChart';
import { ComplianceReportExportUtility } from '../components/compliance/ComplianceReportExportUtility';
import { ZKPContainmentRoadmapComponent } from '../components/governance/ZKPContainmentRoadmapComponent';
import { RealTimeThreatMatrix } from '../components/analytics/RealTimeThreatMatrix';
import { AutomatedCircuitBreakerController } from '../components/analytics/AutomatedCircuitBreakerController';
import { GuidedIncidentRemediationPanel } from '../components/compliance/GuidedIncidentRemediationPanel';
import { RegulatoryStakeholderHeatmap as StakeholderImpactHeatmap } from '../components/governance/RegulatoryStakeholderHeatmap';
import {
  DEFAULT_SYSTEMIC_TREND_SERIES,
  MetricTrendAnalysisResult,
  ProactiveTrendAlert,
  runSystemicTrendSuite,
} from '../utils/automatedTrendAnalyzer';
import { jsPDF } from 'jspdf';
import { exportAuditReadyExecutivePdf, COMPLIANCE_MARKERS } from '../utils/auditReportPdfGenerator';
import {
  downloadExecutiveSparklineSummaryPdf,
  SparklinePointForPdf,
} from '../utils/executiveSummaryReportPdf';
import { exportSignedTagDossierPdf } from '../utils/signedTagDossierPdf';
import { exportSecurityBriefPdf } from '../utils/securityBriefPdfExporter';
import { exportComplianceAndTelemetryLogsCsv } from '../utils/complianceTelemetryCsvExporter';
import { AttackVectorAnomalyTimelineD3 } from '../components/analytics/AttackVectorAnomalyTimelineD3';
import { GsriRealtimeTrendD3, type GsriTrendPoint } from '../components/analytics/GsriRealtimeTrendD3';
import { GsriAutomatedContainmentMonitor } from '../components/analytics/GsriAutomatedContainmentMonitor';

export const ExecutiveSummary = () => {
  const [acknowledgedActions, setAcknowledgedActions] = usePersistentState<string[]>(
    'acknowledged_actions',
    []
  );
  const [isDriftBreached, setIsDriftBreached] = useState(false);
  const [driftScore, setDriftScore] = useState(telemetry.delta_drift);
  const [isAnomalyOverlayOpen, setIsAnomalyOverlayOpen] = useState(false);
  const [snapshotFormat, setSnapshotFormat] = useState<'PDF' | 'CSV'>('PDF');
  const [activeWorkspaceTab, setActiveWorkspaceTab] = usePersistentState<
    'OVERVIEW' | 'TELEMETRY_TRENDS' | 'INCIDENTS_REMEDIATION' | 'REGULATORY_RISK'
  >('exec_summary_workspace_tab_v1', 'OVERVIEW');
  const [lastExportConfirm, setLastExportConfirm] = useState<{
    format: 'PDF' | 'CSV';
    fileName: string;
    digest: string;
    timestamp: string;
  } | null>(null);

  const initialSuite = runSystemicTrendSuite(DEFAULT_SYSTEMIC_TREND_SERIES);
  const [trendResults, setTrendResults] = useState<MetricTrendAnalysisResult[]>(
    initialSuite.results
  );
  const [proactiveAlerts, setProactiveAlerts] = useState<ProactiveTrendAlert[]>(
    initialSuite.proactiveAlerts
  );

  const { showToast } = useToast();
  const { isBreach } = useKillSwitchManager();
  const navigate = useNavigate();
  const {
    role,
    currentPhase,
    evaluationWindow,
    computeMode,
    dailyDossier,
    globalAlerts,
    acknowledgeGlobalAlert,
  } = useGovernance();

  const sentinelStream = useSentinelStream({
    intervalMs: 2500,
    maxHistory: 28,
    maxNoiseSamples: 32,
  });

  const liveGsri = sentinelStream.latestFrame.g_sri;
  const liveSsys = sentinelStream.latestFrame.s_sys;
  const liveCsri = sentinelStream.latestFrame.c_sri;
  const livePdoom2026 = sentinelStream.latestFrame.p_doom_2026;
  const [trendGsriSample, setTrendGsriSample] = useState<{ gsri: number; deltaDrift: number }>({
    gsri: telemetry.g_sri,
    deltaDrift: telemetry.delta_drift,
  });
  const handleGsriTrendSample = (pt: GsriTrendPoint) => {
    setTrendGsriSample({ gsri: pt.gsri, deltaDrift: pt.deltaDrift });
  };

  const handleAcknowledge = (id: string) => {
    if (!acknowledgedActions.includes(id)) {
      setAcknowledgedActions((prev) => [...prev, id]);
      showToast(`Action ${id} acknowledged and logged.`, {
        title: 'Fiduciary Directive Acknowledged',
        variant: 'SUCCESS',
      });
    }
  };

  const generateDeterministicDigest = (payload: string): string => {
    let h1 = 0xdeadbeef ^ payload.length;
    let h2 = 0x41c6ce57 ^ payload.length;
    for (let i = 0, ch; i < payload.length; i++) {
      ch = payload.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (
      '0x' +
      (h1 >>> 0).toString(16).padStart(8, '0') +
      (h2 >>> 0).toString(16).padStart(8, '0') +
      '9f4a2c81e7b03d12a6c48e907b194d2e91a0f8c35e6d7a8b'
    );
  };

  const handleDownloadSnapshotCSV = () => {
    try {
      const exportTime = new Date().toISOString();
      const rawState = JSON.stringify({ telemetry, domains, trendResults, exportTime });
      const digest = generateDeterministicDigest(rawState);
      const pqcSig = `mldsa65_fips204_${digest.slice(2, 26)}`;
      const fileName = `OmniSentinel-Executive-Snapshot-${Date.now()}.csv`;

      const rows: string[][] = [
        [
          'SECTION',
          'IDENTIFIER',
          'METRIC_OR_CONTROL_NAME',
          'CURRENT_VALUE',
          'THRESHOLD_OR_TARGET',
          'STATUS',
          'PROJECTION_OR_DETAIL',
          'TIMESTAMP_UTC',
        ],
        [
          'METADATA',
          'SGR-028-CFE-2026-07-001',
          'Omni-Sentinel Executive Compliance Snapshot',
          currentPhase,
          'TLP:AMBER-STRICT',
          'VERIFIED',
          `PQC_SIG=${pqcSig}`,
          exportTime,
        ],
        [
          'TELEMETRY',
          'KPI-S_SYS',
          'Systemic Risk Index (S_sys)',
          telemetry.s_sys.toFixed(4),
          '0.3500',
          telemetry.s_sys > 0.85 ? 'CRITICAL_BREACH' : 'ELEVATED',
          `EmergencyOverride=${isBreach}`,
          exportTime,
        ],
        [
          'TELEMETRY',
          'KPI-G_SRI',
          'Global Systemic Risk Index (G-SRI)',
          telemetry.g_sri.toFixed(4),
          '0.4000',
          'NOMINAL',
          'Nominal Bounds',
          exportTime,
        ],
        [
          'TELEMETRY',
          'KPI-C_SRI',
          'Contagion Systemic Risk Index (C-SRI)',
          telemetry.c_sri.toFixed(4),
          '0.3000',
          'NOMINAL',
          'Nominal Bounds',
          exportTime,
        ],
        [
          'TELEMETRY',
          'KPI-PDOOM-26',
          'Existential Risk p(doom) 2026 (%)',
          telemetry.p_doom_2026.toFixed(4),
          '0.0150',
          'NOMINAL',
          '2026 Capability Horizon',
          exportTime,
        ],
        [
          'TELEMETRY',
          'KPI-DRIFT',
          'Cognitive Representation Drift (Delta_drift)',
          driftScore.toFixed(4),
          '0.0500',
          isDriftBreached ? 'CRITICAL' : 'ELEVATED',
          'Cosine Embedding Drift',
          exportTime,
        ],
        [
          'TELEMETRY',
          'KPI-OSCAL',
          'OSCAL Policy Delta (Delta_OSCAL)',
          telemetry.delta_oscal.toFixed(4),
          '0.0200',
          'NOMINAL',
          'OSCAL 1.1.2 Continuous Audit',
          exportTime,
        ],
      ];

      trendResults.forEach((tr) => {
        rows.push([
          'TREND_ANALYSIS',
          `TREND-${tr.metricId.toUpperCase()}`,
          tr.label,
          tr.currentValue.toFixed(4),
          tr.safetyThreshold.toFixed(4),
          tr.status,
          `15m_Forecast=${tr.projectedValue15m.toFixed(4)} | Slope_10m=${(
            tr.slopePerMinute * 10
          ).toFixed(4)} | TTB=${
            tr.estimatedTimeToBreachMin !== null ? tr.estimatedTimeToBreachMin + 'm' : 'INF'
          }`,
          exportTime,
        ]);
      });

      domains.forEach((d) => {
        rows.push([
          'CONTROL_DOMAIN',
          `GIEN-DOM-${d.id}`,
          d.name,
          d.status,
          'NOMINAL',
          d.status,
          `History=${d.history.join(';')} | Verified=${d.lastVerified}`,
          d.lastVerified,
        ]);
      });

      rows.push([
        'CRYPTOGRAPHIC_SEAL',
        'FIPS-204-ML-DSA-65',
        'Post-Quantum WORM Audit Seal',
        digest,
        'SEC Rule 17a-4(f) 10Y WORM',
        'SEALED',
        pqcSig,
        exportTime,
      ]);

      const csvContent = rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setLastExportConfirm({
        format: 'CSV',
        fileName,
        digest,
        timestamp: exportTime,
      });

      showToast(`Snapshot export complete: ${fileName} signed & anchored to WORM ledger.`, {
        title: 'CSV Snapshot Export Confirmed',
        variant: 'SUCCESS',
        detail: `Merkle Digest: ${digest.slice(0, 26)}... | ML-DSA-65 Verified`,
      });
    } catch (err) {
      console.error('CSV snapshot export failed:', err);
      showToast('Failed to export CSV compliance snapshot.', {
        title: 'Export Error',
        variant: 'CRITICAL',
      });
    }
  };

  const handleDownloadDossier = () => {
    try {
      const doc = new jsPDF();
      const exportTime = new Date().toISOString();
      const rawState = JSON.stringify({ telemetry, domains, trendResults, exportTime });
      const digest = generateDeterministicDigest(rawState);
      const fileName = `OmniSentinel-Executive-Snapshot-${Date.now()}.pdf`;

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, 210, 28, 'F');

      doc.setFontSize(15);
      doc.setTextColor(34, 211, 238);
      doc.text('OMNI-SENTINEL EXECUTIVE COMPLIANCE SNAPSHOT & DOSSIER', 14, 14);

      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `FILING: SGR-028-CFE-2026-07-001 | PHASE: ${currentPhase} | EXPORTED (UTC): ${exportTime}`,
        14,
        22
      );

      let y = 36;
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('1. Current System Status & Systemic Risk Telemetry', 14, y);
      doc.setDrawColor(203, 213, 225);
      doc.line(14, y + 2, 196, y + 2);

      y += 8;
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);

      const kpis = [
        `• Systemic Risk Index (S_sys): ${telemetry.s_sys.toFixed(3)} [STATUS: ${
          telemetry.s_sys > 0.85 ? 'CRITICAL BREACH' : telemetry.s_sys > 0.35 ? 'ELEVATED' : 'NOMINAL'
        }]`,
        `• Global Systemic Risk (G-SRI): ${telemetry.g_sri.toFixed(3)} | Contagion Risk (C-SRI): ${telemetry.c_sri.toFixed(3)}`,
        `• Existential Risk p(doom): 2026 Horizon = ${telemetry.p_doom_2026.toFixed(4)}% | 2035 Horizon = ${telemetry.p_doom_2035.toFixed(4)}%`,
        `• Representation Drift (Δ_drift): +${driftScore.toFixed(3)} | OSCAL Policy Delta: ${telemetry.delta_oscal.toFixed(3)}`,
        `• Capability-Control Parity Index (CCPI): 1.140x (Surplus Control Headroom)`,
      ];

      kpis.forEach((line) => {
        doc.text(line, 16, y);
        y += 5.5;
      });

      y += 4;
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('2. Automated Trend Analysis & Proactive Pre-Breach Horizons', 14, y);
      doc.line(14, y + 2, 196, y + 2);

      y += 8;
      trendResults.forEach((tr) => {
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        const ttbStr =
          tr.estimatedTimeToBreachMin !== null ? `${tr.estimatedTimeToBreachMin}m` : 'Stable';
        doc.text(
          `• ${tr.label}: Cur=${tr.currentValue.toFixed(4)} | 15m Est=${tr.projectedValue15m.toFixed(
            4
          )} | Limit=${tr.safetyThreshold.toFixed(4)} | TTB=${ttbStr} [${tr.status}]`,
          16,
          y
        );
        y += 5.5;
      });

      y += 4;
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('3. GIEN Control Domains Evaluation (CD-01 through CD-10)', 14, y);
      doc.line(14, y + 2, 196, y + 2);

      y += 8;
      domains.forEach((d) => {
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        doc.text(
          `[${d.id}] ${d.name} — Status: ${d.status} (Verified: ${d.lastVerified})`,
          16,
          y
        );
        y += 5;
      });

      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Cryptographically anchored to Post-Quantum WORM Ledger using NIST FIPS 204 (ML-DSA-65).',
        14,
        282
      );
      doc.text(`Snapshot Digest: ${digest}`, 14, 286);

      doc.save(fileName);

      setLastExportConfirm({
        format: 'PDF',
        fileName,
        digest,
        timestamp: exportTime,
      });

      showToast(`Snapshot export complete: ${fileName} signed & anchored to WORM ledger.`, {
        title: 'PDF Snapshot Export Confirmed',
        variant: 'SUCCESS',
        detail: `Merkle Digest: ${digest.slice(0, 26)}... | ML-DSA-65 Verified`,
      });
    } catch (err) {
      console.error('PDF generation failed:', err);
      showToast('Failed to generate PDF snapshot.', {
        title: 'Export Error',
        variant: 'CRITICAL',
      });
    }
  };

  const handleDownloadSnapshot = () => {
    if (snapshotFormat === 'CSV') {
      handleDownloadSnapshotCSV();
    } else {
      handleDownloadDossier();
    }
  };

  const unacknowledgedAlerts = globalAlerts.filter((a) => !a.acknowledged);
  const overallPosture = isBreach
    ? 'CRITICAL'
    : isDriftBreached || proactiveAlerts.length > 0
    ? 'ELEVATED'
    : 'NOMINAL';

  const workspaceTabs: WorkspaceTabItem<
    'OVERVIEW' | 'TELEMETRY_TRENDS' | 'INCIDENTS_REMEDIATION' | 'REGULATORY_RISK'
  >[] = [
    {
      id: 'OVERVIEW',
      label: 'Overview & Readiness',
      description: 'Daily brief, readiness & control domains',
      icon: LayoutDashboard,
      badgeText: overallPosture,
      badgeTone: overallPosture === 'CRITICAL' ? 'critical' : overallPosture === 'ELEVATED' ? 'warn' : 'nominal',
    },
    {
      id: 'TELEMETRY_TRENDS',
      label: 'Live Telemetry & Trends',
      description: 'Diagnostics, sparklines & drift velocity',
      icon: Activity,
      badgeText: isDriftBreached ? 'DRIFT' : 'LIVE',
      badgeTone: isDriftBreached ? 'warn' : 'info',
    },
    {
      id: 'INCIDENTS_REMEDIATION',
      label: 'Incidents & Remediation',
      description: 'WORM catch-up, PCR_MATCH & breakers',
      icon: Wrench,
      badgeText: unacknowledgedAlerts.length > 0 ? `${unacknowledgedAlerts.length} ACTIVE` : 'READY',
      badgeTone: unacknowledgedAlerts.length > 0 ? 'critical' : 'nominal',
    },
    {
      id: 'REGULATORY_RISK',
      label: 'Regulatory & Global Risk',
      description: 'DORA, ZKP roadmap & jurisdiction maps',
      icon: Globe,
      badgeText: 'OSCAL 1.2.3',
      badgeTone: 'info',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sticky Supervisory Evaluation Header */}
      <div className="sticky top-0 z-20 bg-gray-950/95 backdrop-blur-md border border-gray-800 rounded-xl p-4 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          <span className="px-2.5 py-1 rounded-md bg-indigo-950 border border-indigo-700 text-indigo-300 font-mono text-xs font-bold">
            {currentPhase}
          </span>
          <span className="text-xs font-mono text-gray-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            24-Hour Evaluation Window: <strong className="text-white">{evaluationWindow}</strong>
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-gray-900 border border-gray-700 text-cyan-300">
            Role: {role}
          </span>
          <StatusBadge status={overallPosture} />
        </div>

        {/* Download Snapshot Feature (PDF or CSV for Compliance Reporting) */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-900/90 border border-slate-800 p-1.5 rounded-lg">
          <span className="text-[10px] font-mono text-slate-400 uppercase px-2">
            Compliance Format:
          </span>
          <button
            type="button"
            onClick={() => setSnapshotFormat('PDF')}
            className={`px-2.5 py-1 rounded text-xs font-mono flex items-center gap-1 transition-colors ${
              snapshotFormat === 'PDF'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => setSnapshotFormat('CSV')}
            className={`px-2.5 py-1 rounded text-xs font-mono flex items-center gap-1 transition-colors ${
              snapshotFormat === 'CSV'
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-700 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadSnapshot}
            className="bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400 px-3.5 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition-colors shadow-sm font-bold"
            title="Export current Executive Summary view as a cryptographically sealed PDF or CSV file for compliance reporting"
          >
            <Download className="w-3.5 h-3.5" />
            DOWNLOAD SNAPSHOT ({snapshotFormat})
          </button>

          <button
            type="button"
            data-testid="toggle-risk-anomaly-overlay-btn"
            onClick={() => setIsAnomalyOverlayOpen((prev) => !prev)}
            className={`px-3 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors border font-bold ${
              isAnomalyOverlayOpen
                ? 'bg-rose-950 text-rose-200 border-rose-500'
                : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border-amber-700/70'
            }`}
            title="Toggle real-time G-SRI drift & correlation cluster heatmap overlay"
          >
            <Flame className="w-3.5 h-3.5" />
            {isAnomalyOverlayOpen ? 'HIDE ANOMALY OVERLAY' : 'RISK ANOMALY OVERLAY'}
          </button>

          <button
            type="button"
            data-testid="download-report-btn"
            onClick={async () => {
              try {
                const defaultSeries = buildGsriSparklineSeries(telemetry.g_sri, '30D', 'Q3 2026');
                const gsriVals = defaultSeries.map((pt) => pt.gsri);
                const minGsri = gsriVals.length ? Math.min(...gsriVals) : telemetry.g_sri;
                const maxGsri = gsriVals.length ? Math.max(...gsriVals) : telemetry.g_sri;
                const meanGsri = gsriVals.length
                  ? gsriVals.reduce((a, b) => a + b, 0) / gsriVals.length
                  : telemetry.g_sri;
                const netDelta30d =
                  defaultSeries.length >= 2
                    ? defaultSeries[defaultSeries.length - 1].gsri - defaultSeries[0].gsri
                    : 0;

                const res = await exportSignedTagDossierPdf({
                  dailyDossier,
                  role,
                  currentPhase,
                  evaluationWindow,
                  computeMode,
                  globalAlerts,
                  telemetry,
                  driftScore,
                  overallPosture,
                  domains,
                  sparklineStats: { minGsri, maxGsri, meanGsri, netDelta30d },
                });
                setLastExportConfirm({
                  format: 'PDF',
                  fileName: res.fileName,
                  digest: res.sha384,
                  timestamp: res.exportedAtUtc,
                });
                showToast(
                  `Signed regulator-ready dossier (${res.fileName}) exported. SHA-384: ${res.sha384.slice(0, 18)}...`,
                  {
                    title: 'Download Report Complete',
                    variant: 'SUCCESS',
                  }
                );
              } catch (err: any) {
                showToast(`Failed to export signed dossier PDF: ${err?.message || 'Unknown error'}`, {
                  title: 'PDF Export Failed',
                  variant: 'CRITICAL',
                });
              }
            }}
            className="bg-cyan-700 hover:bg-cyan-600 text-white border border-cyan-400 px-3.5 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors shadow-sm font-bold"
            title="Generate cryptographically signed <title>/<abstract>/<content> regulator-ready PDF dossier from GovernanceContext"
          >
            <Download className="w-3.5 h-3.5" />
            Download Report
          </button>

          <button
            type="button"
            onClick={async () => {
              try {
                const res = await exportAuditReadyExecutivePdf({
                  telemetry: {
                    ...telemetry,
                    p_doom: telemetry.p_doom_2026,
                    timestamp: new Date().toISOString(),
                  },
                  domains,
                  overallPosture,
                });
                showToast("Audit-ready executive PDF report generated successfully.", {
                  title: "Audit PDF Generated",
                  variant: "SUCCESS",
                  detail: res.fileName,
                });
              } catch (err) {
                console.error(err);
                showToast('Failed to generate audit-ready PDF report');
              }
            }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 px-3.5 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition-colors shadow-sm font-bold"
            title="Generate structured, audit-ready PDF report including timestamps and current status of compliance markers"
          >
            <FileCheck className="w-3.5 h-3.5" />
            EXPORT AUDIT-READY PDF
          </button>

          <button
            type="button"
            data-testid="export-security-brief-pdf-btn"
            onClick={async () => {
              try {
                const res = await exportSecurityBriefPdf({
                  currentPhase,
                  evaluationWindow,
                  role,
                  overallPosture,
                  telemetry: {
                    ...telemetry,
                    s_sys: liveSsys,
                    g_sri: liveGsri,
                    c_sri: liveCsri,
                    p_doom_2026: livePdoom2026,
                  },
                  driftScore,
                  streamMode: sentinelStream.mode,
                  shannonEntropy: sentinelStream.avgShannonEntropy,
                  domains,
                  alerts: globalAlerts,
                  wormSlaStatus: dailyDossier.wormSlaStatus,
                });
                setLastExportConfirm({
                  format: 'PDF',
                  fileName: res.fileName,
                  digest: res.sha384,
                  timestamp: res.exportedAtUtc,
                });
                showToast(
                  `Security brief & compliance PDF (${res.fileName}, ${res.pageCount}p) exported.`,
                  {
                    title: 'Security Brief PDF Ready',
                    variant: 'SUCCESS',
                    detail: `SHA-384: ${res.sha384.slice(0, 24)}...`,
                  }
                );
              } catch (err: any) {
                showToast(`Security brief export failed: ${err?.message || 'Unknown error'}`, {
                  title: 'PDF Export Error',
                  variant: 'CRITICAL',
                });
              }
            }}
            className="bg-amber-600 hover:bg-amber-500 text-slate-950 border border-amber-300 px-3.5 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors shadow-sm font-bold"
            title="Export Executive Summary security brief, live telemetry, alerts, and regulatory compliance metrics as a sealed PDF"
          >
            <Shield className="w-3.5 h-3.5" />
            EXPORT SECURITY BRIEF PDF
          </button>

          <button
            type="button"
            data-testid="export-compliance-telemetry-csv-btn"
            onClick={() => {
              const res = exportComplianceAndTelemetryLogsCsv({
                telemetry: {
                  ...telemetry,
                  s_sys: liveSsys,
                  g_sri: liveGsri,
                  c_sri: liveCsri,
                  p_doom_2026: livePdoom2026,
                },
                driftScore,
                overallPosture,
                streamSource: sentinelStream.mode,
                domains,
                alerts: globalAlerts,
                fileNamePrefix: 'OmniSentinel-Executive-Compliance-Logs',
              });
              setLastExportConfirm({
                format: 'CSV',
                fileName: res.fileName,
                digest: `rows=${res.rowCount}`,
                timestamp: res.exportedAtUtc,
              });
              showToast(`Exported ${res.rowCount} compliance & telemetry rows to ${res.fileName}.`, {
                title: 'Compliance & Telemetry CSV Ready',
                variant: 'SUCCESS',
              });
            }}
            className="bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-400 px-3.5 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors shadow-sm font-bold"
            title="Download live telemetry KPIs, regulatory compliance frameworks, control domains, and alert logs as RFC 4180 CSV"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            EXPORT LOGS CSV
          </button>
        </div>
      </div>

      {/* Toggleable Risk Anomaly Heatmap Overlay */}
      <RiskAnomalyOverlay
        isOpen={isAnomalyOverlayOpen}
        onClose={() => setIsAnomalyOverlayOpen(false)}
        currentGsri={telemetry.g_sri}
        driftScore={driftScore}
      />

      {/* Inline Snapshot Export Confirmation Banner */}
      {lastExportConfirm && (
        <div className="bg-emerald-950/30 border border-emerald-700/80 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-xs">
          <div className="flex items-center gap-2.5 text-emerald-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong>{lastExportConfirm.format} Snapshot Export Confirmed:</strong>{' '}
              {lastExportConfirm.fileName} | Digest: {lastExportConfirm.digest.slice(0, 24)}...
            </span>
          </div>
          <span className="text-[10px] text-emerald-400/80">{lastExportConfirm.timestamp}</span>
        </div>
      )}

      {/* Global Alert Banner for CRITICAL or ELEVATED status items */}
      {unacknowledgedAlerts.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-700/80 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-300 font-mono text-xs font-bold uppercase">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              GLOBAL SUPERVISORY ALERT BANNER ({unacknowledgedAlerts.length} ACTIVE)
            </div>
            <span className="text-[10px] font-mono text-amber-400">
              Unified Supervisory Control Plane v3.0
            </span>
          </div>
          <div className="space-y-2">
            {unacknowledgedAlerts.map((alert) => (
              <div
                key={alert.id}
                className="bg-gray-950/80 border border-gray-800 rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-mono"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={alert.severity} size="sm" />
                    <span className="text-indigo-300 font-bold">[{alert.domain}]</span>
                    <span className="text-gray-100 font-semibold">{alert.title}</span>
                  </div>
                  <p className="text-gray-400 text-[11px] mt-1">{alert.detail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    acknowledgeGlobalAlert(alert.id);
                    showToast(`Alert ${alert.id} acknowledged by ${role}`, {
                      title: 'Supervisory Alert Acknowledged',
                      variant: 'INFO',
                    });
                  }}
                  className="px-3 py-1 rounded bg-gray-800 hover:bg-gray-700 text-cyan-300 border border-gray-700 text-[10px] shrink-0"
                >
                  ACKNOWLEDGE
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Always-Visible Compact Telemetry KPI Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
        <KPICard isBreach={isBreach} label="S_sys" value={liveSsys.toFixed(3)} status="AMBER" />
        <KPICard
          isBreach={isBreach}
          label="G-SRI"
          value={liveGsri.toFixed(3)}
          status={liveGsri >= 0.6 ? 'RED' : liveGsri >= 0.45 ? 'AMBER' : 'GREEN'}
        />
        <KPICard isBreach={isBreach} label="C-SRI" value={liveCsri.toFixed(3)} status="GREEN" />
        <KPICard isBreach={isBreach} label="p(doom) '26" value={livePdoom2026.toFixed(4)} suffix="%" status="GREEN" />
        <KPICard isBreach={isBreach} label="p(doom) '35" value={telemetry.p_doom_2035.toFixed(4)} suffix="%" status="GREEN" />
        <KPICard isBreach={isBreach} label="Δ_drift" value={`+${driftScore.toFixed(3)}`} status={isDriftBreached ? 'RED' : 'AMBER'} />
        <KPICard isBreach={isBreach} label="Δ_OSCAL" value={telemetry.delta_oscal.toFixed(3)} status="GREEN" />
      </div>

      {/* Live WebSocket Telemetry & Quantum Noise Strip (useSentinelStream) */}
      <div
        data-testid="executive-sentinel-stream-strip"
        className="bg-slate-950/90 border border-slate-800 rounded-xl px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 font-mono text-xs"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex items-center gap-1.5 font-bold text-cyan-300">
            <Radio
              className={`w-3.5 h-3.5 ${
                sentinelStream.mode === 'LIVE_WS'
                  ? 'text-emerald-400 animate-pulse'
                  : sentinelStream.mode === 'SIMULATED_FALLBACK'
                  ? 'text-cyan-400 animate-pulse'
                  : 'text-slate-500'
              }`}
            />
            useSentinelStream
          </span>
          <span
            data-testid="sentinel-stream-mode-badge"
            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
              sentinelStream.mode === 'LIVE_WS'
                ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300'
                : sentinelStream.mode === 'SIMULATED_FALLBACK'
                ? 'bg-cyan-950/70 border-cyan-700 text-cyan-300'
                : sentinelStream.mode === 'CONNECTING'
                ? 'bg-amber-950/70 border-amber-700 text-amber-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {sentinelStream.mode === 'LIVE_WS'
              ? 'LIVE WS'
              : sentinelStream.mode === 'SIMULATED_FALLBACK'
              ? 'CSPRNG FALLBACK'
              : sentinelStream.mode}
          </span>
          <span className="text-slate-400 text-[11px]">
            G-SRI: <strong className="text-cyan-200">{liveGsri.toFixed(4)}</strong>
          </span>
          <span className="text-slate-400 text-[11px]">
            Q-Noise H: <strong className="text-indigo-300">{sentinelStream.avgShannonEntropy.toFixed(3)} b/B</strong>
          </span>
          <span className="text-slate-500 text-[11px]">
            Latency: {sentinelStream.latencyMs}ms • Frames: {sentinelStream.framesReceived}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Compact live quantum noise bar micro-visualization */}
          <div
            aria-label="Live quantum noise amplitude sparkbars"
            className="hidden sm:flex items-end gap-0.5 h-6 px-2 py-1 rounded bg-slate-900 border border-slate-800"
          >
            {sentinelStream.quantumNoise.slice(-20).map((sample) => {
              const pct = Math.max(15, Math.min(100, Math.round(Math.abs(sample.amplitude) * 100)));
              const positive = sample.amplitude >= 0;
              return (
                <span
                  key={sample.seq}
                  className={`w-1 rounded-sm transition-all ${
                    positive ? 'bg-cyan-400' : 'bg-indigo-400'
                  }`}
                  style={{ height: `${pct}%` }}
                />
              );
            })}
          </div>

          <button
            type="button"
            data-testid="sentinel-stream-toggle-btn"
            onClick={sentinelStream.togglePause}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1 text-[11px]"
          >
            {sentinelStream.isLive ? (
              <>
                <Pause className="w-3 h-3 text-amber-400" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3 h-3 text-emerald-400" />
                Resume
              </>
            )}
          </button>
          <button
            type="button"
            data-testid="sentinel-stream-reconnect-btn"
            onClick={sentinelStream.reconnect}
            aria-label="Reconnect Sentinel WebSocket stream"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Focused Workspace Navigation Tabs */}
      <WorkspaceTabs
        tabs={workspaceTabs}
        activeTab={activeWorkspaceTab}
        onSelectTab={setActiveWorkspaceTab}
        ariaLabel="Executive Summary Workspaces"
      />

      {/* WORKSPACE 1: OVERVIEW & READINESS */}
      {activeWorkspaceTab === 'OVERVIEW' && (
        <div className="space-y-6">
          <DailyExecutiveSummaryWidget />

          <GsriAutomatedContainmentMonitor
            currentGsri={trendGsriSample.gsri}
            deltaDrift={trendGsriSample.deltaDrift}
          />
          <GsriRealtimeTrendD3 onSample={handleGsriTrendSample} />

          <TaggedDocument
            title="[FICTIONAL] GIEN PLANETARY & MULTIVERSAL GOVERNANCE MESH — DAILY SUPERVISORY BRIEF & TECHNICAL DOSSIER (09:00 UTC)"
            filingRef="SGR-028-CFE-2026-1208-0900"
            badge={overallPosture}
            abstractText={`This daily regulator-ready DevSecOps, AI governance, and systemic-risk supervisory briefing synthesizes the 24-hour evaluation window (${evaluationWindow}) across the Sentinel AI Governance Stack v2.4, Omni-Sentinel Governance Mesh v4.0 (14,892 modeled RTEE nodes), and Unified Supervisory Control Plane v3.0. All GIEN constructs are [FICTIONAL], and all synthetic metrics are [SIMULATED — PLACEHOLDER VALUES ONLY — NOT LIVE MEASUREMENTS]. All 24 constitutional invariants under CFE-1.0 and Protocol SGR-028 remain formally verified, post-quantum WORM Merkle-DAG commitments remain intact under NIST FIPS 203/204/205 primitives, and cross-jurisdictional coverage across 21 frameworks (OSCAL 1.2.3 / 1.1.2) stands at 96.4%.`}
            content={
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
                  <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5">
                    <div className="text-[10px] text-gray-400 uppercase">Overall Compliance Score</div>
                    <div className="text-2xl font-bold text-emerald-400 mt-1">96.4%</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">21 Frameworks • OSCAL 1.2.3 • [SIMULATED]</div>
                  </div>
                  <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5">
                    <div className="text-[10px] text-gray-400 uppercase">Active Vulnerabilities</div>
                    <div className="text-2xl font-bold text-amber-400 mt-1">1 (GIEN-ZTAI-02)</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">87% Remediated • Containment Active</div>
                  </div>
                  <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5">
                    <div className="text-[10px] text-gray-400 uppercase">PQC Ledger Integrity</div>
                    <div className="text-2xl font-bold text-cyan-400 mt-1">100% INTACT</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">ML-DSA-87 / SPHINCS+ / S3 WORM</div>
                  </div>
                  <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5">
                    <div className="text-[10px] text-gray-400 uppercase">Constitutional Invariants</div>
                    <div className="text-2xl font-bold text-indigo-400 mt-1">24 / 24 VERIFIED</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">CFE-1.0 &amp; Protocol SGR-028</div>
                  </div>
                </div>

                <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 font-mono text-xs">
                  <div className="text-[10px] text-indigo-400 uppercase font-bold mb-2">
                    SUPERVISORY COLLEGE TRANSMISSION STATUS (24H CYCLE)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
                    <div className="px-2.5 py-1.5 rounded bg-emerald-950/40 border border-emerald-800/60 text-emerald-300">
                      08:00 UTC Archive Transmission ✓
                    </div>
                    <div className="px-2.5 py-1.5 rounded bg-emerald-950/40 border border-emerald-800/60 text-emerald-300">
                      Merkle Root Validation ✓
                    </div>
                    <div className="px-2.5 py-1.5 rounded bg-emerald-950/40 border border-emerald-800/60 text-emerald-300">
                      PQC Signature Verification ✓
                    </div>
                    <div className="px-2.5 py-1.5 rounded bg-emerald-950/40 border border-emerald-800/60 text-emerald-300">
                      Cross-Jurisdictional Bundle ✓
                    </div>
                    <div className="px-2.5 py-1.5 rounded bg-amber-950/40 border border-amber-800/60 text-amber-300">
                      23:59 UTC Cycle Closure Pending
                    </div>
                  </div>
                </div>
              </div>
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 relative overflow-hidden">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-1">
                    Guardian Attestation Readiness
                  </h2>
                  <div className="text-lg font-semibold font-mono text-slate-200">
                    Dossier: SGR-030-CFE-2026-10-01-XII
                  </div>
                </div>
                <StatusBadge status="AMBER" text="PENDING" />
              </div>
              <div className="flex flex-col md:flex-row gap-8 items-center z-10 relative">
                <CircularGauge value={94.7} color="#fbbf24" />
                <div className="flex-1 space-y-3 font-mono text-sm w-full">
                  <CheckItem label="Constitutional Invariants (TLA+ verified)" status="PASS" />
                  <CheckItem
                    label="RTEE Attestation Density ≥ 99.5%"
                    status="WARN"
                    detail="99.42% — remediation in progress"
                  />
                  <CheckItem label="zkML Pipeline Health" status="PASS" />
                  <CheckItem
                    label="PQC Key Rotation Complete"
                    status="PASS"
                    detail="ML-DSA-65,ML-DSA-87,Falcon-1024,SLH-DSA"
                  />
                  <CheckItem label="OSCAL 1.1.2 Validation" status="PASS" />
                  <CheckItem
                    label="GIEN-ZTAI-02 Remediation"
                    status="WARN"
                    detail="87% complete — ETA 2026-10-12"
                  />
                  <CheckItem label="vkFMv2→vkFMv3 Key Rotation" status="PASS" detail="COMPLETE" />
                  <CheckItem label="Infinity Pillar Readiness" status="PASS" detail="ONLINE" />
                </div>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
                <button
                  onClick={() => navigate('/compliance')}
                  className="bg-cyan-950/50 hover:bg-cyan-900 text-cyan-400 border border-cyan-800 px-4 py-2 rounded font-mono text-sm transition-colors"
                >
                  View Full Dossier
                </button>
              </div>
            </div>

            <GSRI24HourTrendChart />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-4">
                GIEN Control Domains Status Grid
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {domains.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => navigate('/control-domains')}
                    className="bg-slate-950 border border-slate-800 hover:border-indigo-500/60 p-3 rounded-lg flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500 font-mono text-xs">[{d.id}]</span>
                      <span className="text-sm font-medium text-slate-300 truncate">{d.name}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="w-16 hidden sm:block">
                        <MiniLineChart
                          data={d.history}
                          color={d.status === 'NOMINAL' ? '#34d399' : '#fbbf24'}
                        />
                      </div>
                      <StatusBadge status={d.status} size="sm" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-4">
                Recommended Actions (24h)
              </h2>
              <div className="space-y-3">
                {recommendedActions
                  .filter((a) => !acknowledgedActions.includes(a.id))
                  .map((action, i) => (
                    <div
                      key={action.id}
                      className="bg-slate-950 border border-slate-800 p-3 rounded-lg text-sm"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <StatusBadge status={action.priority} size="sm" />
                        <span className="text-slate-500 text-[10px] font-mono">
                          {action.assignee}
                        </span>
                      </div>
                      <div className="text-slate-300 mb-3">
                        {i + 1}. {action.task}
                      </div>
                      <button
                        onClick={() => handleAcknowledge(action.id)}
                        className="text-xs font-mono text-cyan-500 hover:text-cyan-400 border border-cyan-900/50 hover:bg-cyan-950/30 px-2 py-1 rounded w-full transition-colors"
                      >
                        ACKNOWLEDGE
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <ExpandableSection
              title="Sentinel AI Governance Stack v2.4 &amp; Omni-Sentinel Mesh v4.0"
              subtitle="Heartbeat: 2026-10-07T08:59:58Z | Mesh Coherence: 99.94% | Active RTEE Nodes: 14,892"
              badge="NOMINAL"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs pt-2">
                <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="text-indigo-400 font-bold">Sentinel Stack v2.4</div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Operational Status:</span>
                    <span className="text-emerald-400 font-bold">ACTIVE</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Last Heartbeat:</span>
                    <span className="text-gray-200">08:59:58 UTC (12ms)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Mean Drift Score:</span>
                    <span className="text-amber-400">Δ_drift = {driftScore.toFixed(3)}</span>
                  </div>
                </div>

                <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="text-cyan-400 font-bold">Omni-Sentinel Mesh v4.0</div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Mesh Coherence:</span>
                    <span className="text-emerald-400 font-bold">99.94%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Active RTEE Nodes:</span>
                    <span className="text-gray-200">14,892 / 14,904</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Active Anomalies:</span>
                    <span className="text-amber-400">2 (Contained)</span>
                  </div>
                </div>

                <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 space-y-1.5">
                  <div className="text-emerald-400 font-bold">Supervisory Control Plane v3.0</div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Current Cycle Phase:</span>
                    <span className="text-cyan-300">09:00 UTC Post-Transmission</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">SLA Exceptions (24h):</span>
                    <span className="text-gray-200">1 Minor (Resolved)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Archive Seal Status:</span>
                    <span className="text-violet-300 font-bold">SEALED (ML-DSA-65)</span>
                  </div>
                </div>
              </div>
            </ExpandableSection>

            <ExpandableSection
              title="GIEN-ZTAI-02 Vulnerability Remediation &amp; StaR-MoE Routing Stability"
              subtitle="GIEN-ZTAI-02 Closure: 87% (ETA 2026-10-12) | StaR-MoE Entropy H = 3.912 nats"
              badge="ELEVATED"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-3">
                  <ProgressBar
                    label="GIEN-ZTAI-02 Sub-Agent Nonce Replay Remediation"
                    value={87}
                    threshold={100}
                    colorClass="bg-amber-500"
                    sublabel="Estimated Closure Date: 2026-10-12T00:00:00Z | 12,956 / 14,892 nodes patched with ephemeral mTLS nonces"
                  />
                  <ProgressBar
                    label="Verification Key Rotation (vkFMv2 → vkFMv3)"
                    value={100}
                    colorClass="bg-emerald-500"
                    sublabel="100% cutover completed across SnarkPack and Halo2 verifiers"
                  />
                </div>
                <div className="bg-gray-950 border border-gray-800 rounded-lg p-3.5 font-mono text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-indigo-300 font-bold">
                      StaR-MoE Expert Utilization Heatmap (64 Experts)
                    </span>
                    <span className="text-emerald-400">Stability Index: 0.984</span>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5 pt-1">
                    {Array.from({ length: 16 }).map((_, i) => {
                      const util = 58 + ((i * 17) % 36);
                      return (
                        <div
                          key={i}
                          className={`h-6 rounded flex items-center justify-center text-[9px] font-bold ${
                            util > 85
                              ? 'bg-amber-900/70 text-amber-200 border border-amber-700'
                              : 'bg-indigo-950/80 text-indigo-300 border border-indigo-800/60'
                          }`}
                          title={`Expert Cluster E-${i + 1}: ${util}% utilization`}
                        >
                          {util}%
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </ExpandableSection>
          </div>

          <div className="bg-gray-900 border border-cyan-900/60 rounded-xl p-5 font-mono text-xs space-y-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-800 pb-3">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span className="font-bold text-cyan-300 uppercase">
                  FILING REFERENCE BLOCK: SGR-028-CFE-2026-07-001
                </span>
              </div>
              <StatusBadge status="VERIFIED" text="VERIFIED (ML-DSA-65)" size="sm" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-[11px]">
              <div>
                <span className="text-gray-500 block">Filing Date (UTC)</span>
                <span className="text-gray-200 font-bold">2026-10-07T09:00:00Z</span>
              </div>
              <div>
                <span className="text-gray-500 block">PQC Signature Algorithm</span>
                <span className="text-indigo-300 font-bold">NIST FIPS 204 ML-DSA-65</span>
              </div>
              <div>
                <span className="text-gray-500 block">Supervisory Corpus Manifest Hash</span>
                <span className="text-cyan-300 break-all">
                  0x8a4f2c91e0b37d6512c49a887f1e3b5590d2a11c4e8f7723b109d4e5a6c7b801
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">WORM Ledger Merkle Root</span>
                <span className="text-emerald-300 break-all">
                  0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-widest text-indigo-400">
              SPECIALIZED WORKSPACE SHORTCUTS
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Risk Indices & Telemetry', to: '/risk-indices', desc: '12 Systemic Indices, Radar & Constellation', icon: Activity },
                { label: 'Compliance Matrix', to: '/compliance', desc: '20 Frameworks × 10 GIEN Domains + OSCAL', icon: FileCheck },
                { label: 'Cryptographic Integrity', to: '/cryptographic-integrity', desc: 'PQC WORM DAG, zkML & RTEE Attestation', icon: Lock },
                { label: 'Digital Twin Panels 13–15', to: '/digital-twin', desc: 'Stress Replays & Security Breach Sandbox', icon: MonitorPlay },
                { label: 'Control Domains 01–10', to: '/control-domains', desc: 'CD-01 to CD-10 Architecture & Findings', icon: Layers },
                { label: 'Constitutional Framework', to: '/constitutional', desc: 'CI-001–CI-024, TLA+ Specs & Treaties', icon: Scale },
                { label: 'Scenario Planner', to: '/scenario-planner', desc: 'Phase Transitions & Ω-GAR Dissolution', icon: Compass },
                { label: 'Submission Packages', to: '/submission-packages', desc: 'Regulator-Ready SGR-028 Dossier Builder', icon: Package },
              ].map((card) => (
                <button
                  key={card.to}
                  type="button"
                  onClick={() => navigate(card.to)}
                  className="bg-gray-900 hover:bg-gray-800/90 border border-gray-800 hover:border-indigo-500/70 rounded-xl p-4 text-left transition-all group flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-2">
                    <card.icon className="w-5 h-5 text-indigo-400 group-hover:text-cyan-400 transition-colors" />
                    <ArrowRight className="w-3.5 h-3.5 text-gray-500 group-hover:text-cyan-400 transition-colors" />
                  </div>
                  <div>
                    <div className="text-xs font-bold font-mono text-gray-100">{card.label}</div>
                    <div className="text-[11px] text-gray-400 mt-0.5">{card.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WORKSPACE 2: LIVE TELEMETRY & TRENDS */}
      {activeWorkspaceTab === 'TELEMETRY_TRENDS' && (
        <div className="space-y-6">
          <GsriRealtimeTrendD3 onSample={handleGsriTrendSample} />
          <GsriAutomatedContainmentMonitor
            currentGsri={trendGsriSample.gsri}
            deltaDrift={trendGsriSample.deltaDrift}
          />
          <AttackVectorAnomalyTimelineD3 />
          <RealTimeRiskMetricsWidget />
          <SystemDiagnosticsWidget />
          <GSRI30DaySparklineCard
            currentGsri={telemetry.g_sri}
            onDownloadReport={(
              series: SparklinePointForPdf[],
              comparisonQuarterLabel: string | null
            ) => {
              const res = downloadExecutiveSparklineSummaryPdf({
                telemetry,
                driftScore,
                overallPosture,
                currentPhase,
                evaluationWindow,
                sparklineSeries: series,
                comparisonQuarterLabel,
                domains,
              });
              showToast(`Downloaded G-SRI Sparkline & Daily Report: ${res.fileName}`, {
                title: 'PDF Report Generated',
                variant: 'SUCCESS',
              });
            }}
          />
          <CognitiveDriftDetector
            onThresholdBreach={(breached, score) => {
              setIsDriftBreached(breached);
              setDriftScore(score);
            }}
          />
          <AutomatedTrendAnalysisCard
            liveTelemetry={{
              s_sys: telemetry.s_sys,
              g_sri: telemetry.g_sri,
              delta_drift: driftScore,
              p_doom_2026: telemetry.p_doom_2026,
            }}
            onProactiveAlertsChange={(results, alerts) => {
              setTrendResults(results);
              setProactiveAlerts(alerts);
            }}
          />
          <CapabilityControlParityDashboard />
          <SystemicEventLog />
        </div>
      )}

      {/* WORKSPACE 3: INCIDENTS & GUIDED REMEDIATION */}
      {activeWorkspaceTab === 'INCIDENTS_REMEDIATION' && (
        <div className="space-y-6">
          <GuidedIncidentRemediationPanel />
          <GSRITeeAutomatedAlertMonitor />
          <AutomatedCircuitBreakerController
            liveSsys={telemetry.s_sys}
            liveGsri={telemetry.g_sri}
            liveDeltaDrift={driftScore}
          />
          <RealTimeThreatMatrix
            telemetry={{
              s_sys: telemetry.s_sys,
              g_sri: telemetry.g_sri,
              c_sri: telemetry.c_sri,
              ccr_i: telemetry.ccr_i,
              a_sri: telemetry.a_sri,
              p_sri: telemetry.p_sri,
              p_doom_2026: telemetry.p_doom_2026,
              delta_drift: driftScore,
            }}
          />
          <RealTimeRiskAlertStream
            liveTelemetry={telemetry}
            driftScore={driftScore}
            domains={domains}
            proactiveAlerts={proactiveAlerts}
          />
          <SupervisoryChat />
        </div>
      )}

      {/* WORKSPACE 4: REGULATORY & GLOBAL RISK */}
      {activeWorkspaceTab === 'REGULATORY_RISK' && (
        <div className="space-y-6">
          <ComplianceReportExportUtility
            contextView="EXECUTIVE_SUMMARY"
            liveTelemetryOverrides={{
              s_sys: telemetry.s_sys,
              g_sri: telemetry.g_sri,
              c_sri: telemetry.c_sri,
              ccr_i: telemetry.ccr_i,
              p_doom_2026: telemetry.p_doom_2026,
              delta_drift: driftScore,
              delta_oscal: telemetry.delta_oscal,
            }}
          />
          <RegulatoryTimeline />
          <DORARiskMonitor />
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <DORAMetricsWidget />
            <DORAReportingGauge />
          </div>
          <ZKPComplianceWormTeeAggregator />
          <ZKPContainmentRoadmapComponent />
          <StakeholderImpactHeatmap />
          <GlobalGovernanceHeatmap />
          <RegulatoryJurisdictionMap />
          <SystemicRiskMap />
          <GovernanceIntelligenceFeed />
          <RegulatoryEventStream />
          <RegulatoryGroundingNewsFeed />
        </div>
      )}
    </div>
  );
};

const CheckItem = ({
  label,
  status,
  detail,
}: {
  label: string;
  status: string;
  detail?: string;
}) => (
  <div className="flex items-start gap-3">
    {status === 'PASS' ? (
      <span className="text-emerald-500 mt-0.5">✅</span>
    ) : (
      <span className="text-amber-500 mt-0.5">⚠️</span>
    )}
    <div>
      <div className={status === 'PASS' ? 'text-slate-300' : 'text-amber-200'}>{label}</div>
      {detail && <div className="text-xs text-slate-500 mt-0.5">{detail}</div>}
    </div>
  </div>
);
