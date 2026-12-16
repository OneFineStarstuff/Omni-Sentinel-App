import React, { useState, useEffect } from 'react';
import { Activity, ChevronDown, ChevronRight, ShieldAlert, Cpu, Download } from 'lucide-react';
import {
  GIEN_RISK_INDICES,
  AUTONOMOUS_SUPERVISORY_AGENTS,
  RiskIndexDefinition,
} from '../data/gienDossierData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useToast } from '../components/ui/Toast';
import {
  SparklineChart,
  RadarChart,
  NodeGraph,
} from '../components/gien/GienComponents';
import { AgiContainmentMethodologyPanel } from '../components/gien/AgiContainmentMethodologyPanel';
import { downloadSystemicRiskTelemetryJson } from '../utils/telemetryExporter';
import {
  CsriCgriDrilldownPanel,
  SsysPulsatingStatusIndicator,
  getSsysSeverityMeta,
} from '../components/analytics/CsriCgriDrilldownPanel';
import { SystemicRiskWhatIfModeler } from '../components/analytics/SystemicRiskWhatIfModeler';
import { RegulatoryStakeholderHeatmap as StakeholderImpactHeatmap } from '../components/governance/RegulatoryStakeholderHeatmap';
import { GridSystemicRiskHeatmap } from '../components/analytics/GridSystemicRiskHeatmap';
import { MitigationActionPlanner } from '../components/analytics/MitigationActionPlanner';
import { SsysDriftRegressionChart } from '../components/telemetry/SsysDriftRegressionChart';

export const RiskIndicesPage: React.FC = () => {
  const { showToast } = useToast();
  const [indices, setIndices] = useState<RiskIndexDefinition[]>(GIEN_RISK_INDICES);
  const [expandedId, setExpandedId] = useState<string | null>('S_sys');
  const [selectedPrimaryChart, setSelectedPrimaryChart] = useState<string>('S_sys (Systemic Risk Score)');
  const [ssysOverride, setSsysOverride] = useState<number | null>(null);

  // Subtle live telemetry animation
  useEffect(() => {
    const timer = setInterval(() => {
      setIndices((prev) =>
        prev.map((idx) => {
          const delta = (Math.random() - 0.5) * (idx.threshold * 0.015);
          const nextVal = Math.max(0.00001, +(idx.value + delta).toFixed(idx.value < 0.01 ? 6 : 3));
          return {
            ...idx,
            value: nextVal,
            sparkline: [...idx.sparkline.slice(1), nextVal],
          };
        })
      );
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  const radarItems = indices.map((i) => ({
    label: i.symbol,
    normalizedValue: Math.min(1, i.value / i.threshold),
  }));

  const constellationNodes = indices.slice(0, 8).map((idx, i) => {
    const angle = (i / 8) * Math.PI * 2;
    return {
      id: idx.id,
      label: `${idx.symbol} (${idx.value})`,
      x: 340 + Math.cos(angle) * 210,
      y: 120 + Math.sin(angle) * 85,
      size: 12 + Math.min(14, (idx.value / idx.threshold) * 14),
      status: idx.status === 'ELEVATED' ? ('ELEVATED' as const) : ('NOMINAL' as const),
    };
  });

  const constellationEdges = [
    { from: 'S_sys', to: 'G-SRI' },
    { from: 'S_sys', to: 'C-SRI' },
    { from: 'S_sys', to: 'A-SRI' },
    { from: 'G-SRI', to: 'CGR-I' },
    { from: 'C-SRI', to: 'CCR-I' },
    { from: 'G-SRI-VII', to: 'P-SRI' },
    { from: 'A-SRI', to: 'CGR-I' },
  ];

  const handleExportTelemetry = () => {
    const pkg = downloadSystemicRiskTelemetryJson({ indices });
    showToast(
      `Exported all 12 systemic-risk indices (S_sys=${pkg.systemicRiskTelemetry.bySymbol['S_sys']?.value}, G-SRI=${pkg.systemicRiskTelemetry.bySymbol['G-SRI']?.value}) into regulator-ready JSON.`,
      {
        title: 'Systemic-Risk Telemetry JSON Exported',
        variant: 'SUCCESS',
        detail: `${pkg.filingReference} | Submission Builder Compatible`,
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-100 flex items-center gap-3 font-mono">
            <Activity className="text-indigo-400" />
            SYSTEMIC RISK TELEMETRY &amp; INDICES (12-INDEX SUPERVISORY SUITE)
          </h1>
          <p className="text-xs font-mono text-gray-400 mt-1">
            Real-time animated telemetry, 24-hour SVG trend sparklines, normalized radar synthesis, Risk Constellation correlation graph, and Autonomous Supervisory Agent drift containment.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportTelemetry}
          className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-xs font-bold flex items-center gap-2 shrink-0 transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Export Regulator-Ready JSON (SGR-028)</span>
        </button>
      </div>

      {/* Subtle Pulsating Status Indicator Animating Based on Real-Time S_sys Severity */}
      <SsysPulsatingStatusIndicator
        sSysValue={ssysOverride ?? (indices.find((i) => i.id === 'S_sys')?.value || 0.284)}
        onOverrideSsys={setSsysOverride}
        overrideActive={ssysOverride !== null}
      />

      {/* Real-time G-SRI Drift Metrics & Cognitive Stability Dashboard */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl font-mono">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <Activity className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
                REAL-TIME G-SRI DRIFT METRICS &amp; COGNITIVE STABILITY
              </h2>
              <p className="text-xs text-slate-400">
                Cognitive Execution Environment (CEE) Latent Drift Tracking (Wasserstein-1 Distance)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Cognitive Stability: 96.4% (Nominal)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4 text-xs">
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-400">G-SRI Contagion Metric:</span>
            <div className="text-xl font-bold text-cyan-300 mt-1">
              {indices.find((i) => i.id === "G-SRI")?.value.toFixed(3) || "0.650"} index
            </div>
            <span className="text-[10px] text-slate-500">Threshold: &lt; 0.650 (SLA Floor)</span>
          </div>
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-400">Representation Drift (Δ_drift):</span>
            <div className="text-xl font-bold text-purple-400 mt-1">
              +{indices.find((i) => i.id === "delta_drift")?.value.toFixed(3) || "0.078"} Δ
            </div>
            <span className="text-[10px] text-slate-500">Wasserstein Metric (Target: &lt; 0.050 Δ)</span>
          </div>
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-400">Cognitive Velocity (1h):</span>
            <div className="text-xl font-bold text-emerald-400 mt-1">+0.012 Δ/hr</div>
            <span className="text-[10px] text-slate-500">Drift Acceleration: Nominal Bounded</span>
          </div>
        </div>
      </div>

      {/* 12 Systemic Risk Indices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {indices.map((idx) => {
          const isExpanded = expandedId === idx.id;
          const effectiveVal = idx.id === 'S_sys' && ssysOverride !== null ? ssysOverride : idx.value;
          const ratio = effectiveVal / idx.threshold;
          const valueColor =
            ratio >= 1.0
              ? 'text-red-400'
              : ratio >= 0.8
              ? 'text-amber-400'
              : 'text-emerald-400';
          const pulseMeta = getSsysSeverityMeta(
            ssysOverride ?? (indices.find((i) => i.id === 'S_sys')?.value || 0.284)
          );

          return (
            <div
              key={idx.id}
              onClick={() => setSelectedPrimaryChart(`${idx.symbol} (${idx.name})`)}
              className={`bg-gray-900 border rounded-xl p-4 flex flex-col justify-between space-y-3 cursor-pointer transition-all ${
                selectedPrimaryChart.startsWith(idx.symbol)
                  ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                  : 'border-gray-800 hover:border-gray-700'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-indigo-400">
                        {idx.symbol}
                      </span>
                      <span className="relative flex h-2.5 w-2.5">
                        <span
                          style={{ animationDuration: pulseMeta.pulseDurationSec }}
                          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${pulseMeta.dotColorClass}`}
                        />
                        <span
                          className={`relative inline-flex rounded-full h-2.5 w-2.5 ${pulseMeta.dotColorClass}`}
                        />
                      </span>
                    </div>
                    <h2 className="text-sm font-semibold text-gray-100">{idx.name}</h2>
                  </div>
                  <StatusBadge status={idx.status} size="sm" />
                </div>

                <div className="flex items-end justify-between gap-4 my-3">
                  <div>
                    <div className={`text-2xl font-bold font-mono ${valueColor}`}>
                      {idx.value < 0.001 ? idx.value.toFixed(6) : idx.value.toFixed(3)}
                    </div>
                    <div className="text-[11px] font-mono text-gray-400 mt-0.5">
                      Threshold: &lt; {idx.threshold} ({Math.round(ratio * 100)}% of ceiling)
                    </div>
                  </div>
                  <div className="w-28 h-10">
                    <SparklineChart
                      data={idx.sparkline}
                      color={ratio >= 0.8 ? '#f59e0b' : '#10b981'}
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-800 pt-2">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : idx.id)}
                  className="w-full flex items-center justify-between text-xs font-mono text-indigo-300 hover:text-indigo-200"
                >
                  <span>Methodology, Triggers &amp; Frameworks</span>
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>

                {isExpanded && (
                  <div className="mt-3 space-y-2 text-[11px] font-mono text-gray-300 bg-gray-950 p-3 rounded-lg border border-gray-800">
                    <div>
                      <span className="text-indigo-400 font-bold block">Calculation Methodology:</span>
                      <span className="font-sans text-gray-300">{idx.methodology}</span>
                    </div>
                    <div>
                      <span className="text-amber-400 font-bold block">Contributing Factors:</span>
                      <ul className="list-disc list-inside text-gray-400">
                        {idx.contributingFactors.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="text-emerald-400 font-bold block">Remediation Triggers:</span>
                      <ul className="list-disc list-inside text-gray-400">
                        {idx.remediationTriggers.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {idx.regulatoryMappings.map((fw) => (
                        <span
                          key={fw}
                          className="px-1.5 py-0.5 rounded bg-gray-900 border border-gray-700 text-cyan-300 text-[10px]"
                        >
                          {fw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Aggregate Risk Dashboard: SVG Radar Chart & SVG Risk Constellation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-bold font-mono text-indigo-400 uppercase">
              NORMALIZED SYSTEMIC RISK RADAR (0–1 THRESHOLD RATIO)
            </h2>
            <p className="text-xs text-gray-400 font-mono">
              All 12 indices normalized against their respective supervisory safety thresholds.
            </p>
          </div>
          <RadarChart items={radarItems} />
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-bold font-mono text-cyan-400 uppercase">
              RISK CONSTELLATION CORRELATION TOPOLOGY (SVG NODE GRAPH)
            </h2>
            <p className="text-xs text-gray-400 font-mono">
              Node size reflects current normalized risk magnitude; edges map cross-index contagion coupling.
            </p>
          </div>
          <NodeGraph nodes={constellationNodes} edges={constellationEdges} height={240} />
        </div>
      </div>

      {/* Autonomous Supervisory Agent Drift Panel */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-bold font-mono text-gray-100 uppercase">
              AUTONOMOUS SUPERVISORY AGENT DRIFT &amp; CONTAINMENT PANEL
            </h2>
          </div>
          <span className="text-xs font-mono text-emerald-400">
            CI-003 Authority Bounds Enforced
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left text-gray-300 font-mono">
            <thead className="text-[10px] uppercase bg-gray-950 text-gray-400 border-b border-gray-800">
              <tr>
                <th className="px-4 py-3">Agent ID</th>
                <th className="px-4 py-3">Supervisory Role</th>
                <th className="px-4 py-3">Drift Score (Δ_drift)</th>
                <th className="px-4 py-3">Containment Status</th>
                <th className="px-4 py-3">Last Attestation (UTC)</th>
                <th className="px-4 py-3">Interventions (24h)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {AUTONOMOUS_SUPERVISORY_AGENTS.map((agt) => (
                <tr key={agt.agentId} className="hover:bg-gray-800/40">
                  <td className="px-4 py-3 font-bold text-indigo-300">{agt.agentId}</td>
                  <td className="px-4 py-3 font-sans text-gray-200">{agt.role}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-bold ${
                        agt.driftScore >= 0.04 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {agt.driftScore.toFixed(3)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={agt.containmentStatus} size="sm" />
                  </td>
                  <td className="px-4 py-3 text-gray-400">{agt.lastAttestationUtc}</td>
                  <td className="px-4 py-3 font-bold text-cyan-300">{agt.interventions24h}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Granular C-SRI & CGR-I Metric Breakdown Drill-Down Panel */}
      <CsriCgriDrilldownPanel
        selectedPrimaryChart={selectedPrimaryChart}
        onSelectPrimaryChart={setSelectedPrimaryChart}
        liveCsri={indices.find((i) => i.id === 'C-SRI')?.value || 0.218}
        liveCgri={indices.find((i) => i.id === 'CGR-I')?.value || 0.142}
      />

      {/* Interactive Recharts What-If Scenario Modeler */}
      {/* Stakeholder Impact Heatmap (D3.js) */}
      <GridSystemicRiskHeatmap />

      {/* Mitigation Action Planner Linked to G-SRI Metrics */}
      <MitigationActionPlanner />

      <StakeholderImpactHeatmap />

      <SystemicRiskWhatIfModeler
        initialSsys={indices.find((i) => i.id === 'S_sys')?.value || 0.284}
        onProjectedSsysChange={(projected) => setSsysOverride(projected)}
      />

      {/* 30-Day Historical S_sys Drift & OLS Predictive Instability Regression (D3.js) */}
      <SsysDriftRegressionChart
        currentSsys={ssysOverride ?? (indices.find((i) => i.id === 'S_sys')?.value || 0.284)}
      />

      {/* Proactive Risk Assessment Methodology for AGI/ASI Containment & Regulator JSON Exporter */}
      <AgiContainmentMethodologyPanel
        indices={indices}
        agents={AUTONOMOUS_SUPERVISORY_AGENTS}
      />
    </div>
  );
};
