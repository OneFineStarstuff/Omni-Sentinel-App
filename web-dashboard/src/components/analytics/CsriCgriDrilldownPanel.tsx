import React, { useState, useMemo } from 'react';
import {
  Layers,
  Activity,
  ShieldCheck,
  AlertTriangle,
  ChevronRight,
  Cpu,
  Lock,
  Sparkles,
  BarChart3,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';
import { StatusBadge } from '../ui/StatusBadge';

export type SsysSeverityTier = 'NOMINAL' | 'ELEVATED' | 'CRITICAL';

export function getSsysSeverityMeta(sSys: number): {
  tier: SsysSeverityTier;
  label: string;
  pulseDurationSec: string;
  dotColorClass: string;
  ringColorClass: string;
  badgeBgClass: string;
  badgeBorderClass: string;
  badgeTextClass: string;
  glowStyle: React.CSSProperties;
} {
  if (sSys >= 0.65) {
    return {
      tier: 'CRITICAL',
      label: 'CRITICAL SEVERITY • QUORUM SAFEGUARD ARMED',
      pulseDurationSec: '0.8s',
      dotColorClass: 'bg-red-500',
      ringColorClass: 'border-red-400',
      badgeBgClass: 'bg-red-950/75',
      badgeBorderClass: 'border-red-500/80',
      badgeTextClass: 'text-red-300',
      glowStyle: {
        boxShadow: '0 0 22px rgba(239, 68, 68, 0.45)',
      },
    };
  }
  if (sSys >= 0.35) {
    return {
      tier: 'ELEVATED',
      label: 'ELEVATED SEVERITY • COMPUTE GOVERNANCE THROTTLE',
      pulseDurationSec: '1.65s',
      dotColorClass: 'bg-amber-400',
      ringColorClass: 'border-amber-400',
      badgeBgClass: 'bg-amber-950/70',
      badgeBorderClass: 'border-amber-500/70',
      badgeTextClass: 'text-amber-300',
      glowStyle: {
        boxShadow: '0 0 16px rgba(245, 158, 11, 0.30)',
      },
    };
  }
  return {
    tier: 'NOMINAL',
    label: 'NOMINAL SEVERITY • CONSTITUTIONAL ENVELOPE STABLE',
    pulseDurationSec: '3.1s',
    dotColorClass: 'bg-emerald-400',
    ringColorClass: 'border-emerald-400',
    badgeBgClass: 'bg-emerald-950/60',
    badgeBorderClass: 'border-emerald-600/60',
    badgeTextClass: 'text-emerald-300',
    glowStyle: {
      boxShadow: '0 0 12px rgba(16, 185, 129, 0.22)',
    },
  };
}

interface SsysPulsatingStatusIndicatorProps {
  sSysValue: number;
  onOverrideSsys?: (val: number | null) => void;
  overrideActive?: boolean;
}

export const SsysPulsatingStatusIndicator: React.FC<SsysPulsatingStatusIndicatorProps> = ({
  sSysValue,
  onOverrideSsys,
  overrideActive = false,
}) => {
  const meta = getSsysSeverityMeta(sSysValue);

  return (
    <div
      data-testid="ssys-pulsating-status-banner"
      style={meta.glowStyle}
      className={`rounded-xl border p-4 transition-all duration-500 ${meta.badgeBgClass} ${meta.badgeBorderClass}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 font-mono">
        <div className="flex items-center gap-3.5">
          {/* Multi-Ring Subtle Pulsating Status Indicator */}
          <div
            data-testid="ssys-pulsating-orb"
            className="relative flex items-center justify-center w-9 h-9 shrink-0"
          >
            <span
              style={{ animationDuration: meta.pulseDurationSec }}
              className={`absolute inline-flex h-full w-full rounded-full opacity-55 animate-ping ${meta.dotColorClass}`}
            />
            <span
              style={{ animationDuration: meta.pulseDurationSec }}
              className={`absolute inline-flex h-6 w-6 rounded-full border-2 opacity-75 animate-pulse ${meta.ringColorClass}`}
            />
            <span
              className={`relative inline-flex rounded-full h-3.5 w-3.5 ${meta.dotColorClass}`}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs font-bold tracking-wider uppercase ${meta.badgeTextClass}`}>
                {meta.label}
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-950/90 border border-slate-800 text-slate-100 font-bold">
                Live S_sys = {sSysValue.toFixed(3)}
              </span>
              <span className="text-[10px] text-slate-400">
                Pulse Cadence: {meta.pulseDurationSec}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Real-time pulsating telemetry indicator dynamically modulates pulse frequency and chromatic aura based on S_sys threshold proximity (0.35 Elevated / 0.65 Critical).
            </p>
          </div>
        </div>

        {/* Quick Real-Time Severity Pulse Preview Controls */}
        {onOverrideSsys && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] shrink-0">
            <span className="text-slate-400 mr-1">Simulate S_sys Severity:</span>
            <button
              type="button"
              data-testid="pulse-sim-nominal"
              onClick={() => onOverrideSsys(0.242)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                sSysValue < 0.35
                  ? 'bg-emerald-900/70 text-emerald-200 border-emerald-500 font-bold'
                  : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              Nominal (0.242)
            </button>
            <button
              type="button"
              data-testid="pulse-sim-elevated"
              onClick={() => onOverrideSsys(0.485)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                sSysValue >= 0.35 && sSysValue < 0.65
                  ? 'bg-amber-900/70 text-amber-200 border-amber-500 font-bold'
                  : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              Elevated (0.485)
            </button>
            <button
              type="button"
              data-testid="pulse-sim-critical"
              onClick={() => onOverrideSsys(0.812)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                sSysValue >= 0.65
                  ? 'bg-red-900/70 text-red-200 border-red-500 font-bold'
                  : 'bg-slate-950/80 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              Critical (0.812)
            </button>
            {overrideActive && (
              <button
                type="button"
                onClick={() => onOverrideSsys(null)}
                className="px-2 py-1 rounded bg-slate-900 text-cyan-300 border border-cyan-700/60"
              >
                Live Stream
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export interface GranularSubMetric {
  id: string;
  parentIndex: 'C-SRI' | 'CGR-I';
  code: string;
  name: string;
  value: number;
  threshold: number;
  weightPct: number;
  status: 'NOMINAL' | 'ELEVATED' | 'VERIFIED';
  formula: string;
  remediationTrigger: string;
  controlDomain: string;
}

interface CsriCgriDrilldownPanelProps {
  selectedPrimaryChart: string;
  onSelectPrimaryChart?: (chartName: string) => void;
  liveCsri?: number;
  liveCgri?: number;
}

export const CsriCgriDrilldownPanel: React.FC<CsriCgriDrilldownPanelProps> = ({
  selectedPrimaryChart,
  onSelectPrimaryChart,
  liveCsri = 0.218,
  liveCgri = 0.142,
}) => {
  const [activeTab, setActiveTab] = useState<'BOTH' | 'C-SRI' | 'CGR-I'>('BOTH');
  const [selectedSubMetricId, setSelectedSubMetricId] = useState<string>('C-SRI.1');

  const scaleCsri = liveCsri / 0.218;
  const scaleCgri = liveCgri / 0.142;

  const subMetrics: GranularSubMetric[] = useMemo(
    () => [
      {
        id: 'C-SRI.1',
        parentIndex: 'C-SRI',
        code: 'C-SRI.1',
        name: 'G-SIFI Inter-Bank Liquidity & Settlement Percolation',
        value: +Math.min(0.95, 0.214 * scaleCsri).toFixed(3),
        threshold: 0.30,
        weightPct: 28,
        status: 0.214 * scaleCsri >= 0.26 ? 'ELEVATED' : 'NOMINAL',
        formula: 'λ_max(A_settlement ⊙ Σ_liquidity)',
        remediationTrigger: 'Isolate cross-border RTGS liquidity bridge if C-SRI.1 ≥ 0.30',
        controlDomain: 'CD-05 / CD-08',
      },
      {
        id: 'C-SRI.2',
        parentIndex: 'C-SRI',
        code: 'C-SRI.2',
        name: 'Shared Foundation Model Weight & API Concentration',
        value: +Math.min(0.95, 0.242 * scaleCsri).toFixed(3),
        threshold: 0.30,
        weightPct: 24,
        status: 'ELEVATED',
        formula: 'HHI_weights × (1 - H_routing / H_max)',
        remediationTrigger: 'Diversify StaR-MoE expert routing across heterogeneous enclaves',
        controlDomain: 'CD-02 / CD-06',
      },
      {
        id: 'C-SRI.3',
        parentIndex: 'C-SRI',
        code: 'C-SRI.3',
        name: 'HNSW Vector Shard Partition & RPC Contagion Coupling',
        value: +Math.min(0.95, 0.189 * scaleCsri).toFixed(3),
        threshold: 0.30,
        weightPct: 18,
        status: 'NOMINAL',
        formula: 'P_percolation(G_RAG, τ_latency > 45ms)',
        remediationTrigger: 'Failover to air-gapped sovereign vector replica shard',
        controlDomain: 'CD-04 / CD-05',
      },
      {
        id: 'C-SRI.4',
        parentIndex: 'C-SRI',
        code: 'C-SRI.4',
        name: 'RTEE Hardware Enclave Microsegmentation Boundary',
        value: +Math.min(0.95, 0.165 * scaleCsri).toFixed(3),
        threshold: 0.30,
        weightPct: 16,
        status: 'VERIFIED',
        formula: '1 - (Quotes_PCR_Verified / Total_Active_Enclaves)',
        remediationTrigger: 'Revoke SEV-SNP / TDX attestation lease on PCR mismatch',
        controlDomain: 'CD-04',
      },
      {
        id: 'C-SRI.5',
        parentIndex: 'C-SRI',
        code: 'C-SRI.5',
        name: 'Sub-Agent Recursive Cascade Propagation Velocity',
        value: +Math.min(0.95, 0.231 * scaleCsri).toFixed(3),
        threshold: 0.30,
        weightPct: 14,
        status: 'NOMINAL',
        formula: 'd(SpawnRate_EAIP)/dt × Depth_L',
        remediationTrigger: 'Clamp EAIP v2.4 delegation depth to L=2 within 15ms',
        controlDomain: 'CD-07 / CD-09',
      },
      {
        id: 'CGR-I.1',
        parentIndex: 'CGR-I',
        code: 'CGR-I.1',
        name: 'TLA+ Constitutional Invariant Temporal Slack (CI-001–CI-024)',
        value: +Math.min(0.95, 0.118 * scaleCgri).toFixed(3),
        threshold: 0.25,
        weightPct: 30,
        status: 'VERIFIED',
        formula: '1 - min_i(Margin(CI_i, Apalache_State))',
        remediationTrigger: 'Halt state transition & trigger formal TLC counterexample trace',
        controlDomain: 'CD-01',
      },
      {
        id: 'CGR-I.2',
        parentIndex: 'CGR-I',
        code: 'CGR-I.2',
        name: 'Multi-Sovereign Supervisory Quorum Signing Latency',
        value: +Math.min(0.95, 0.168 * scaleCgri).toFixed(3),
        threshold: 0.25,
        weightPct: 22,
        status: 'NOMINAL',
        formula: 'Latency_p99(Geneva, Tokyo, NYC, Frankfurt) / SLA_Quorum',
        remediationTrigger: 'Engage standby PQC threshold signature relay nodes',
        controlDomain: 'CD-01 / CD-03',
      },
      {
        id: 'CGR-I.3',
        parentIndex: 'CGR-I',
        code: 'CGR-I.3',
        name: 'Human-in-the-Loop Authority Gate & Quorum Compliance',
        value: +Math.min(0.95, 0.134 * scaleCgri).toFixed(3),
        threshold: 0.25,
        weightPct: 20,
        status: 'VERIFIED',
        formula: 'Unapproved_L3_Actions / Total_High_Impact_Decisions',
        remediationTrigger: 'Enforce hardware YubiHSM / FIDO2 dual-custody sign-off',
        controlDomain: 'CD-07',
      },
      {
        id: 'CGR-I.4',
        parentIndex: 'CGR-I',
        code: 'CGR-I.4',
        name: 'OPA-Rego & OSCAL 1.1.2 Policy Drift Index (Δ_OSCAL)',
        value: +Math.min(0.95, 0.112 * scaleCgri).toFixed(3),
        threshold: 0.25,
        weightPct: 15,
        status: 'NOMINAL',
        formula: 'Drifted_OPA_Rules / 184_Active_Rego_Policies',
        remediationTrigger: 'Auto-reconcile GitOps policy bundle from WORM ledger',
        controlDomain: 'CD-06',
      },
      {
        id: 'CGR-I.5',
        parentIndex: 'CGR-I',
        code: 'CGR-I.5',
        name: 'Capability-Control Parity Deficit Risk (1 / CCPI)',
        value: +Math.min(0.95, 0.156 * scaleCgri).toFixed(3),
        threshold: 0.25,
        weightPct: 13,
        status: 'NOMINAL',
        formula: 'max(0, 1.25 - CCPI_live)',
        remediationTrigger: 'Freeze frontier weight updates until CCPI ≥ 1.14x',
        controlDomain: 'CD-02 / CD-10',
      },
    ],
    [scaleCsri, scaleCgri]
  );

  const visibleSubMetrics = useMemo(() => {
    if (activeTab === 'BOTH') return subMetrics;
    return subMetrics.filter((m) => m.parentIndex === activeTab);
  }, [subMetrics, activeTab]);

  const selectedSubMetric =
    subMetrics.find((m) => m.id === selectedSubMetricId) || subMetrics[0];

  const historicalCouplingSeries = useMemo(() => {
    return Array.from({ length: 14 }).map((_, idx) => {
      const day = `D-${13 - idx}`;
      const wave = Math.sin(idx * 0.6) * 0.015;
      return {
        day,
        cSriComposite: +(liveCsri + wave).toFixed(3),
        cSriPercolation: +(0.214 * scaleCsri + wave * 1.2).toFixed(3),
        cgrIComposite: +(liveCgri - wave * 0.7).toFixed(3),
        cgrIQuorum: +(0.168 * scaleCgri + Math.cos(idx * 0.5) * 0.012).toFixed(3),
      };
    });
  }, [liveCsri, liveCgri, scaleCsri, scaleCgri]);

  return (
    <div
      data-testid="csri-cgri-drilldown-panel"
      className="bg-slate-900 border-2 border-cyan-500/40 rounded-xl p-6 space-y-5 shadow-[0_0_25px_rgba(6,182,212,0.08)]"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold font-mono uppercase tracking-wider text-slate-100">
              Granular C-SRI &amp; CGR-I Metric Breakdown Drill-Down Inspector
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-700 text-[11px] font-mono font-bold">
              Active Focus: {selectedPrimaryChart}
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Click any primary risk index card or chart above to drill down into the 10 constituent sub-indices of C-SRI (Contagion/Containment Risk) and CGR-I (Constitutional Governance Risk).
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800 font-mono text-xs shrink-0">
          {(['BOTH', 'C-SRI', 'CGR-I'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              data-testid={`drilldown-tab-${tab.toLowerCase()}`}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded transition-colors ${
                activeTab === tab
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-600 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'BOTH'
                ? 'All Sub-Metrics (10)'
                : tab === 'C-SRI'
                ? `C-SRI Breakdown (${liveCsri.toFixed(3)})`
                : `CGR-I Breakdown (${liveCgri.toFixed(3)})`}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Chart Source Selector Pills */}
      {onSelectPrimaryChart && (
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="text-slate-400 text-[11px]">Primary Chart Drill-Down Source:</span>
          {[
            'S_sys (Systemic Risk)',
            'G-SRI (Global)',
            'C-SRI (Containment)',
            'CGR-I (Constitutional Governance)',
            '30-Day C-SRI Fluctuation Chart',
            'Historical p(doom) Volatility Heatmap',
          ].map((source) => (
            <button
              key={source}
              type="button"
              onClick={() => onSelectPrimaryChart(source)}
              className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
                selectedPrimaryChart === source
                  ? 'bg-indigo-950 text-indigo-300 border-indigo-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {source}
            </button>
          ))}
        </div>
      )}

      {/* Charts Row: Recharts Sub-Metric Bar Comparison + 14-Day Sub-Index Coupling Area Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3 font-mono">
            <span className="text-xs font-bold uppercase text-cyan-400">
              Granular C-SRI &amp; CGR-I Sub-Indices vs. Statutory Thresholds
            </span>
            <span className="text-[10px] text-slate-400">Click bar to inspect formula</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={visibleSubMetrics}
                margin={{ top: 10, right: 15, left: -15, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="code" stroke="#64748b" fontSize={10} fontFamily="monospace" />
                <YAxis stroke="#64748b" fontSize={10} fontFamily="monospace" domain={[0, 0.4]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    borderColor: '#334155',
                    fontFamily: 'monospace',
                    fontSize: '11px',
                  }}
                />
                <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: '11px' }} />
                <Bar
                  dataKey="value"
                  name="Live Sub-Index Value"
                  radius={[4, 4, 0, 0]}
                  onClick={(entry: any) => {
                    if (entry?.id) setSelectedSubMetricId(entry.id);
                  }}
                  className="cursor-pointer"
                >
                  {visibleSubMetrics.map((m) => (
                    <Cell
                      key={m.id}
                      fill={m.parentIndex === 'C-SRI' ? '#38bdf8' : '#10b981'}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="threshold"
                  name="Safety Threshold"
                  fill="#475569"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3 font-mono">
            <span className="text-xs font-bold uppercase text-emerald-400">
              14-Day C-SRI &amp; CGR-I Granular Telemetry Coupling
            </span>
            <span className="text-[10px] text-slate-400">Contagion vs. Constitutional Slack</span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={historicalCouplingSeries}
                margin={{ top: 10, right: 15, left: -15, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="csriDrillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="cgriDrillGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" stroke="#64748b" fontSize={10} fontFamily="monospace" />
                <YAxis stroke="#64748b" fontSize={10} fontFamily="monospace" domain={[0, 0.45]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    borderColor: '#334155',
                    fontFamily: 'monospace',
                    fontSize: '11px',
                  }}
                />
                <Legend wrapperStyle={{ fontFamily: 'monospace', fontSize: '11px' }} />
                <Area
                  type="monotone"
                  dataKey="cSriComposite"
                  name="C-SRI Composite"
                  stroke="#38bdf8"
                  fill="url(#csriDrillGrad)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="cgrIComposite"
                  name="CGR-I Composite"
                  stroke="#10b981"
                  fill="url(#cgriDrillGrad)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Granular Sub-Metrics Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 font-mono">
        {visibleSubMetrics.map((m) => {
          const isSelected = m.id === selectedSubMetric.id;
          const pctOfCeiling = Math.round((m.value / m.threshold) * 100);
          return (
            <button
              key={m.id}
              type="button"
              data-testid={`drilldown-submetric-${m.id}`}
              onClick={() => setSelectedSubMetricId(m.id)}
              className={`text-left p-3.5 rounded-xl border transition-all ${
                isSelected
                  ? 'bg-cyan-950/40 border-cyan-400 ring-1 ring-cyan-400'
                  : 'bg-slate-950 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span
                  className={`text-xs font-bold ${
                    m.parentIndex === 'C-SRI' ? 'text-cyan-400' : 'text-emerald-400'
                  }`}
                >
                  {m.code}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800">
                  Wt: {m.weightPct}%
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-200 line-clamp-2 min-h-[2rem] font-sans">
                {m.name}
              </div>
              <div className="flex items-baseline justify-between mt-2 pt-2 border-t border-slate-900">
                <span className="text-lg font-bold text-slate-100">{m.value.toFixed(3)}</span>
                <span className="text-[10px] text-slate-400">
                  {pctOfCeiling}% of {m.threshold.toFixed(2)}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Sub-Metric Formula & Remediation Detail Bar */}
      <div
        data-testid="selected-submetric-detail"
        className="bg-slate-950 border border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs"
      >
        <div>
          <span className="text-[10px] text-slate-500 uppercase block">Selected Sub-Index</span>
          <span className="text-cyan-300 font-bold">
            {selectedSubMetric.code}: {selectedSubMetric.name}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 uppercase block">Formal Specification</span>
          <code className="text-indigo-300 font-bold">{selectedSubMetric.formula}</code>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 uppercase block">Automated Remediation Trigger</span>
          <span className="text-emerald-300">{selectedSubMetric.remediationTrigger}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 uppercase block">GIEN Control Domain</span>
          <span className="text-slate-200 font-bold">
            {selectedSubMetric.controlDomain} •Weight {selectedSubMetric.weightPct}%
          </span>
        </div>
      </div>
    </div>
  );
};
