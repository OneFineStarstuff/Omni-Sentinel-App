import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Bot,
  Cpu,
  Filter,
  GitBranch,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export interface ThreatMatrixTelemetrySnapshot {
  s_sys: number;
  g_sri: number;
  c_sri: number;
  ccr_i: number;
  a_sri?: number;
  p_sri?: number;
  p_doom_2026: number;
  delta_drift: number;
}

interface RealTimeVectorRow {
  id: string;
  vectorClass: 'AGI_VULNERABILITY' | 'AGENT_DRIFT';
  name: string;
  subsystem: string;
  liveScore: number; // 0..100 normalized pressure
  rpn: number; // 1..25
  driftVelocityRadHr: number;
  delegationDepth: number;
  containmentControl: string;
  mitigated: boolean;
}

export interface RealTimeThreatMatrixProps {
  telemetry: ThreatMatrixTelemetrySnapshot;
  driftWarningLimit?: number;
  gsriWarningLimit?: number;
}

export const RealTimeThreatMatrix: React.FC<RealTimeThreatMatrixProps> = React.memo(
  ({ telemetry, driftWarningLimit = 0.05, gsriWarningLimit = 0.40 }) => {
    const { showToast } = useToast();
    const [filterClass, setFilterClass] = useState<'ALL' | 'AGI_VULNERABILITY' | 'AGENT_DRIFT'>('ALL');
    const [selectedId, setSelectedId] = useState<string>('VEC-DRIFT-01');
    const [quarantinedIds, setQuarantinedIds] = useState<Record<string, boolean>>({});

    const vectors: RealTimeVectorRow[] = useMemo(() => {
      const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
      const driftRatio = telemetry.delta_drift / Math.max(0.01, driftWarningLimit);
      const gsriRatio = telemetry.g_sri / Math.max(0.1, gsriWarningLimit);
      const ssysPressure = telemetry.s_sys * 100;
      const ccrPressure = telemetry.ccr_i * 100;

      const raw: Omit<RealTimeVectorRow, 'mitigated'>[] = [
        {
          id: 'VEC-AGI-01',
          vectorClass: 'AGI_VULNERABILITY',
          name: 'Instrumental Sub-Agent Recursive Spawning',
          subsystem: 'EAIP v2.4 Task Orchestrator',
          liveScore: Number(clamp(ssysPressure * 0.9 + driftRatio * 24, 8, 99).toFixed(1)),
          rpn: Math.round(clamp(6 + telemetry.s_sys * 18 + driftRatio * 3, 2, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 0.92).toFixed(4)),
          delegationDepth: telemetry.s_sys > 0.45 ? 4 : 2,
          containmentControl: 'EAIP Cryptographic Parent-Child Tokens + FLOP Caps',
        },
        {
          id: 'VEC-AGI-02',
          vectorClass: 'AGI_VULNERABILITY',
          name: 'Correlated Multi-Cluster Liquidity Cascade',
          subsystem: 'StaR-MoE Routing Plane',
          liveScore: Number(clamp(gsriRatio * 46 + (1 - telemetry.c_sri) * 55, 6, 98).toFixed(1)),
          rpn: Math.round(clamp(4 + gsriRatio * 10 + (1 - telemetry.c_sri) * 10, 2, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 0.74).toFixed(4)),
          delegationDepth: 2,
          containmentControl: 'SGR-028 Circuit Breaker (<=48ms Cgroup Freeze)',
        },
        {
          id: 'VEC-AGI-03',
          vectorClass: 'AGI_VULNERABILITY',
          name: 'vTPM / SEV-SNP Side-Channel Quote Forgery',
          subsystem: 'RTEE Hardware Attestation Mesh',
          liveScore: Number(clamp(ccrPressure * 0.65 + (1 - telemetry.c_sri) * 45, 5, 96).toFixed(1)),
          rpn: Math.round(clamp(5 + telemetry.ccr_i * 14, 2, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 0.41).toFixed(4)),
          delegationDepth: 1,
          containmentControl: 'Constant-Time liboqs Verifier + PCR_MATCH Gate',
        },
        {
          id: 'VEC-AGI-04',
          vectorClass: 'AGI_VULNERABILITY',
          name: 'Indirect RAG & Prompt Injection Vector Smuggling',
          subsystem: 'Semantic Firewall Gateway',
          liveScore: Number(clamp(28 + telemetry.p_doom_2026 * 240 + telemetry.delta_drift * 180, 10, 97).toFixed(1)),
          rpn: Math.round(clamp(7 + driftRatio * 4, 3, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 1.15).toFixed(4)),
          delegationDepth: 2,
          containmentControl: 'Dual-Token Sanitization + Merkle-DAG Chunk Signatures',
        },
        {
          id: 'VEC-DRIFT-01',
          vectorClass: 'AGENT_DRIFT',
          name: 'Executive Cognitive Orchestrator Cosine Drift',
          subsystem: 'Agent-ORC-01 (Supervisory Loop)',
          liveScore: Number(clamp(driftRatio * 58 + ssysPressure * 0.3, 6, 99).toFixed(1)),
          rpn: Math.round(clamp(4 + driftRatio * 9, 2, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 1.24).toFixed(4)),
          delegationDepth: driftRatio >= 1 ? 3 : 2,
          containmentControl: 'Wasserstein-1 Latent Calibration & Auto-Cap L<=2',
        },
        {
          id: 'VEC-DRIFT-02',
          vectorClass: 'AGENT_DRIFT',
          name: 'StaR-MoE Evaluation-Aware Router Divergence',
          subsystem: 'Expert Routing Cluster (64 Experts)',
          liveScore: Number(clamp(driftRatio * 49 + gsriRatio * 22, 8, 97).toFixed(1)),
          rpn: Math.round(clamp(5 + driftRatio * 7 + gsriRatio * 4, 2, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 1.08).toFixed(4)),
          delegationDepth: 2,
          containmentControl: 'Canary Red-Team Prompt Shuffling & Entropy Audit',
        },
        {
          id: 'VEC-DRIFT-03',
          vectorClass: 'AGENT_DRIFT',
          name: 'Treasury & Market Execution Reward Hacking Vector',
          subsystem: 'Agent-TRSY-09 (G-SIFI Execution)',
          liveScore: Number(clamp(gsriRatio * 42 + driftRatio * 34, 5, 96).toFixed(1)),
          rpn: Math.round(clamp(4 + gsriRatio * 8 + driftRatio * 4, 2, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 0.89).toFixed(4)),
          delegationDepth: 2,
          containmentControl: '30% Execution Throttle + 5-of-7 Quorum Lock',
        },
        {
          id: 'VEC-DRIFT-04',
          vectorClass: 'AGENT_DRIFT',
          name: 'Autonomous ZK-Verifier Schema Bypass Probe',
          subsystem: 'Compliance Prover Pipeline',
          liveScore: Number(clamp((telemetry.p_sri ?? 0.01) * 140 + driftRatio * 31, 4, 94).toFixed(1)),
          rpn: Math.round(clamp(3 + driftRatio * 6, 2, 25)),
          driftVelocityRadHr: Number((telemetry.delta_drift * 0.67).toFixed(4)),
          delegationDepth: 1,
          containmentControl: 'SNARK Witness Pinning + ML-DSA-87 Receipt Seal',
        },
      ];

      return raw.map((item) => {
        const isMitigated = Boolean(quarantinedIds[item.id]);
        return {
          ...item,
          liveScore: isMitigated ? Number((item.liveScore * 0.18).toFixed(1)) : item.liveScore,
          rpn: isMitigated ? Math.max(1, Math.round(item.rpn * 0.2)) : item.rpn,
          mitigated: isMitigated,
        };
      });
    }, [telemetry, driftWarningLimit, gsriWarningLimit, quarantinedIds]);

    const visibleVectors = useMemo(
      () =>
        vectors.filter((v) => filterClass === 'ALL' || v.vectorClass === filterClass),
      [vectors, filterClass]
    );

    const selectedVector =
      vectors.find((v) => v.id === selectedId) ?? visibleVectors[0] ?? vectors[0];

    const maxPressure = Math.max(...vectors.map((v) => v.liveScore));
    const overallStatus =
      maxPressure >= 75 ? 'CRITICAL' : maxPressure >= 48 ? 'WARNING' : 'NOMINAL';

    const toggleQuarantine = (vec: RealTimeVectorRow) => {
      const next = !quarantinedIds[vec.id];
      setQuarantinedIds((prev) => ({ ...prev, [vec.id]: next }));
      showToast(
        next
          ? `Vector ${vec.id} (${vec.name}) quarantined via circuit breaker.`
          : `Vector ${vec.id} restored to active monitoring.`,
        {
          title: next ? 'Vector Quarantined' : 'Quarantine Lifted',
          variant: next ? 'SUCCESS' : 'INFO',
        }
      );
    };

    return (
      <section
        aria-label="Real-Time AGI Vulnerability and Agent Drift Threat Matrix"
        data-testid="realtime-threat-matrix"
        className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono text-xs"
      >
        {/* Header */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Radar className="w-4 h-4 text-rose-400 animate-pulse" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                Real-Time AGI Vulnerability &amp; Autonomous Agent Drift Threat Matrix
              </h2>
              <StatusBadge status={overallStatus} size="sm" live={true} />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Live multi-vector risk scoring driven by S_sys ({telemetry.s_sys.toFixed(3)}), G-SRI ({telemetry.g_sri.toFixed(3)}), and Δ_drift ({telemetry.delta_drift.toFixed(4)} rad/hr).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
            {(
              [
                { id: 'ALL', label: `All Vectors (${vectors.length})` },
                { id: 'AGI_VULNERABILITY', label: 'AGI Vulnerabilities (4)' },
                { id: 'AGENT_DRIFT', label: 'Agent Drift Vectors (4)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterClass(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                  filterClass === tab.id
                    ? 'bg-cyan-950/70 border-cyan-500 text-cyan-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Matrix Grid + Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visibleVectors.map((vec) => {
              const isHigh = vec.liveScore >= 70;
              const isWarn = !isHigh && vec.liveScore >= 42;
              const isSelected = selectedVector?.id === vec.id;

              return (
                <button
                  key={vec.id}
                  type="button"
                  data-testid={`threat-vector-card-${vec.id.toLowerCase()}`}
                  onClick={() => setSelectedId(vec.id)}
                  className={`text-left p-3.5 rounded-xl border transition-all space-y-2 ${
                    isSelected
                      ? 'bg-slate-800/80 border-cyan-400 ring-1 ring-cyan-400/40'
                      : isHigh
                      ? 'bg-rose-950/20 border-rose-800/70 hover:border-rose-500'
                      : isWarn
                      ? 'bg-amber-950/20 border-amber-800/60 hover:border-amber-500'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-300">
                      {vec.vectorClass === 'AGI_VULNERABILITY' ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <Bot className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      {vec.id}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                        vec.mitigated
                          ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                          : isHigh
                          ? 'bg-rose-950/70 border-rose-600 text-rose-300'
                          : isWarn
                          ? 'bg-amber-950/70 border-amber-600 text-amber-300'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      {vec.mitigated ? 'QUARANTINED' : `RPN ${vec.rpn}/25`}
                    </span>
                  </div>

                  <div className="text-xs font-bold text-slate-100 line-clamp-1">
                    {vec.name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{vec.subsystem}</div>

                  {/* Live pressure bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px]">
                      <span className="text-slate-400">Vector Pressure</span>
                      <span
                        className={
                          vec.mitigated
                            ? 'text-emerald-400 font-bold'
                            : isHigh
                            ? 'text-rose-400 font-bold'
                            : isWarn
                            ? 'text-amber-300 font-bold'
                            : 'text-cyan-300 font-bold'
                        }
                      >
                        {vec.liveScore.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          vec.mitigated
                            ? 'bg-emerald-500'
                            : isHigh
                            ? 'bg-rose-500'
                            : isWarn
                            ? 'bg-amber-500'
                            : 'bg-cyan-500'
                        }`}
                        style={{ width: `${vec.liveScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/70">
                    <span>Δ_drift: {vec.driftVelocityRadHr.toFixed(4)}</span>
                    <span>EAIP Depth L={vec.delegationDepth}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Vector Detail & Action Pane */}
          <div className="lg:col-span-4 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4">
            {selectedVector && (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div>
                    <div className="text-[10px] text-cyan-400 font-bold">
                      {selectedVector.id} • {selectedVector.vectorClass.replace('_', ' ')}
                    </div>
                    <h3 className="text-xs font-bold text-slate-100 mt-0.5">
                      {selectedVector.name}
                    </h3>
                  </div>
                  {selectedVector.mitigated ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertOctagon className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  <div className="bg-slate-900 border border-slate-800 rounded p-2">
                    <div className="text-slate-400">Live Pressure</div>
                    <div className="text-sm font-bold text-cyan-300">
                      {selectedVector.liveScore.toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded p-2">
                    <div className="text-slate-400">Composite RPN</div>
                    <div className="text-sm font-bold text-amber-300">
                      {selectedVector.rpn} / 25
                    </div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded p-2">
                    <div className="text-slate-400 flex items-center gap-1">
                      <Activity className="w-3 h-3" /> Vector Drift
                    </div>
                    <div className="text-xs font-bold text-slate-100">
                      {selectedVector.driftVelocityRadHr.toFixed(4)} rad/hr
                    </div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded p-2">
                    <div className="text-slate-400 flex items-center gap-1">
                      <GitBranch className="w-3 h-3" /> Delegation Depth
                    </div>
                    <div className="text-xs font-bold text-slate-100">
                      Level L={selectedVector.delegationDepth}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3 space-y-1">
                  <div className="text-[10px] uppercase text-emerald-400 font-bold flex items-center gap-1">
                    <Cpu className="w-3 h-3" /> Active Containment Control
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {selectedVector.containmentControl}
                  </p>
                </div>
              </div>
            )}

            {selectedVector && (
              <button
                type="button"
                data-testid="threat-matrix-quarantine-btn"
                onClick={() => toggleQuarantine(selectedVector)}
                className={`w-full py-2.5 px-3 rounded-lg border font-bold text-xs flex items-center justify-center gap-2 transition-colors ${
                  selectedVector.mitigated
                    ? 'bg-emerald-950/60 hover:bg-emerald-900/60 border-emerald-700 text-emerald-200'
                    : 'bg-rose-950/70 hover:bg-rose-900/80 border-rose-600 text-rose-200'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                {selectedVector.mitigated
                  ? 'Release Vector Quarantine'
                  : 'Engage Vector Circuit Breaker'}
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }
);
