import { useState, useCallback } from 'react';

export type ScenarioType =
  | 'PHASE_TRANSITION'
  | 'OMEGA_DISSOLUTION'
  | 'CODEX_ACTIVATION'
  | 'INVARIANT_STRESS'
  | 'REGULATORY_SHIFT'
  | 'INTERSTELLAR_HANDOFF';

export interface SimulationConfig {
  scenarioType: ScenarioType;
  sourcePhase: string;
  targetPhase: string;
  invariantMode: 'STRICT' | 'ADAPTIVE' | 'EMERGENCY';
  cryptoContinuity: 'FULL' | 'PARTIAL' | 'RESET';
  timelineMonths: number;
  dissolutionTrigger: 'SCHEDULED' | 'EMERGENCY' | 'TREATY-MANDATED';
  dissolutionEpoch: '2081' | '2085' | '2090' | '2095' | '2100+';
  epitaphOmega: boolean;
  invocationOmega: boolean;
  codexSealing: boolean;
  successorSystem: string;
  eternalCorpusMode: 'ACTIVE' | 'STANDBY';
  beaconDesign: 'STANDARD' | 'ENHANCED' | 'INTERSTELLAR';
  activePillars: string[];
}

export interface SimulationStepPoint {
  stepLabel: string;
  s_sys: number;
  g_sri: number;
  c_sri: number;
  p_doom: number;
}

export interface SimulationHistoryRecord {
  id: string;
  scenarioType: ScenarioType;
  summary: string;
  outcomeScore: number;
  timestampUtc: string;
  config: SimulationConfig;
}

export const DEFAULT_SIMULATION_CONFIG: SimulationConfig = {
  scenarioType: 'PHASE_TRANSITION',
  sourcePhase: 'Phase VI-δ',
  targetPhase: 'Phase VII',
  invariantMode: 'STRICT',
  cryptoContinuity: 'FULL',
  timelineMonths: 24,
  dissolutionTrigger: 'TREATY-MANDATED',
  dissolutionEpoch: '2085',
  epitaphOmega: true,
  invocationOmega: true,
  codexSealing: true,
  successorSystem: 'SOLARIS-OMEGA-SYNTHESIS-v1.0',
  eternalCorpusMode: 'ACTIVE',
  beaconDesign: 'INTERSTELLAR',
  activePillars: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
};

export const useSimulation = () => {
  const [config, setConfig] = useState<SimulationConfig>(DEFAULT_SIMULATION_CONFIG);
  const [trajectory, setTrajectory] = useState<SimulationStepPoint[]>([
    { stepLabel: 'T+0m (Init)', s_sys: 0.28, g_sri: 0.31, c_sri: 0.22, p_doom: 0.00042 },
    { stepLabel: 'T+25% (Quorum)', s_sys: 0.31, g_sri: 0.33, c_sri: 0.24, p_doom: 0.00045 },
    { stepLabel: 'T+50% (Cutover)', s_sys: 0.34, g_sri: 0.35, c_sri: 0.25, p_doom: 0.00048 },
    { stepLabel: 'T+75% (Seal)', s_sys: 0.26, g_sri: 0.29, c_sri: 0.19, p_doom: 0.00036 },
    { stepLabel: 'T+100% (Final)', s_sys: 0.22, g_sri: 0.25, c_sri: 0.16, p_doom: 0.00029 },
  ]);
  const [history, setHistory] = useState<SimulationHistoryRecord[]>([
    {
      id: 'SIM-9041',
      scenarioType: 'PHASE_TRANSITION',
      summary: 'Phase VI-δ → Phase VII | STRICT Invariants | FULL PQC Continuity (24m)',
      outcomeScore: 98.4,
      timestampUtc: '2026-10-07T08:30:00Z',
      config: DEFAULT_SIMULATION_CONFIG,
    },
  ]);

  const runSimulation = useCallback(
    (overrideConfig?: SimulationConfig) => {
      const activeCfg = overrideConfig || config;
      const isEmergency =
        activeCfg.invariantMode === 'EMERGENCY' || activeCfg.dissolutionTrigger === 'EMERGENCY';
      const baseS = isEmergency ? 0.42 : 0.28;

      const nextTraj: SimulationStepPoint[] = [
        {
          stepLabel: 'Step 1: Pre-Check',
          s_sys: +baseS.toFixed(3),
          g_sri: +(baseS + 0.03).toFixed(3),
          c_sri: +(baseS - 0.06).toFixed(3),
          p_doom: 0.00042,
        },
        {
          stepLabel: 'Step 2: Treaty Quorum',
          s_sys: +(baseS + 0.05).toFixed(3),
          g_sri: +(baseS + 0.06).toFixed(3),
          c_sri: +(baseS - 0.03).toFixed(3),
          p_doom: 0.00046,
        },
        {
          stepLabel: 'Step 3: State Cutover',
          s_sys: +(baseS + (isEmergency ? 0.14 : 0.06)).toFixed(3),
          g_sri: +(baseS + 0.08).toFixed(3),
          c_sri: +(baseS - 0.01).toFixed(3),
          p_doom: 0.00049,
        },
        {
          stepLabel: 'Step 4: PQC Re-Anchor',
          s_sys: +(baseS - 0.03).toFixed(3),
          g_sri: +(baseS - 0.01).toFixed(3),
          c_sri: +(baseS - 0.08).toFixed(3),
          p_doom: 0.00035,
        },
        {
          stepLabel: 'Step 5: Epoch Converged',
          s_sys: +(baseS - 0.07).toFixed(3),
          g_sri: +(baseS - 0.05).toFixed(3),
          c_sri: +(baseS - 0.11).toFixed(3),
          p_doom: 0.00028,
        },
      ];

      setTrajectory(nextTraj);

      const score =
        activeCfg.invariantMode === 'STRICT' && activeCfg.cryptoContinuity === 'FULL'
          ? 98.7
          : isEmergency
          ? 89.4
          : 94.6;

      const summary =
        activeCfg.scenarioType === 'OMEGA_DISSOLUTION'
          ? `Ω-GAR Dissolution (${activeCfg.dissolutionEpoch}) → ${activeCfg.successorSystem} | Beacon: ${activeCfg.beaconDesign}`
          : `${activeCfg.sourcePhase} → ${activeCfg.targetPhase} | ${activeCfg.invariantMode} | ${activeCfg.timelineMonths}m`;

      const record: SimulationHistoryRecord = {
        id: `SIM-${Math.floor(1000 + Math.random() * 9000)}`,
        scenarioType: activeCfg.scenarioType,
        summary,
        outcomeScore: score,
        timestampUtc: new Date().toISOString(),
        config: activeCfg,
      };

      setHistory((prev) => [record, ...prev]);
      return record;
    },
    [config]
  );

  return {
    config,
    setConfig,
    trajectory,
    history,
    runSimulation,
  };
};
