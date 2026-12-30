import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { GIEN_RISK_INDICES, AUTONOMOUS_SUPERVISORY_AGENTS } from '../data/gienDossierData';
import { telemetry as baselineTelemetry } from '../data/mockData';
import { pollOmniSentinelEndpoints } from '../services/omniSentinelEndpointClient';

export type TelemetrySourceMode = 'MOCK' | 'LIVE';
export type LiveBackendStatus =
  | 'SIMULATED'
  | 'CONNECTING'
  | 'LIVE_API'
  | 'DAEMON_SNAPSHOT'
  | 'FALLBACK_MOCK';

export type StakeholderRole =
  | 'Regulator / Supervisory Authority'
  | 'Institution / Governance Engineer'
  | 'Executive Leadership'
  | 'Educational / Research Stakeholder';

export type GienPhase =
  | 'Phase VI-δ'
  | 'Phase VII'
  | 'Phase VIII'
  | 'Phase IX'
  | 'Phase X'
  | 'Phase XI'
  | 'Phase XII'
  | 'Phase XIII'
  | 'Ω-GAR';

export interface GlobalAlertItem {
  id: string;
  severity: 'CRITICAL' | 'ELEVATED';
  domain: string;
  title: string;
  detail: string;
  timestamp: string;
  acknowledged: boolean;
}

export type UserRole =
  | 'REGULATOR'
  | 'CHIEF_RISK_OFFICER'
  | 'AI_SAFETY_ENGINEER'
  | 'SECOPS'
  | 'AUDITOR';

export interface DossierIndexSnapshot {
  symbol: string;
  name: string;
  value: number;
  threshold: number;
  status: 'NOMINAL' | 'ELEVATED' | 'CRITICAL' | 'SAFEGUARD';
  unit?: string;
}

export interface DossierDriftMetric {
  label: string;
  symbol: string;
  value: number;
  threshold: number;
  unit: string;
  status: 'NOMINAL' | 'ELEVATED' | 'CRITICAL';
}

export interface DailyExecutiveDossierSummary {
  filingRef: string;
  evaluationWindow: string;
  fetchedAtUtc: string;
  overallPosture: 'NOMINAL' | 'ELEVATED' | 'CRITICAL_ESCALATION';
  source: string;
  isSimulated: boolean;
  keyIndices: DossierIndexSnapshot[];
  driftMetrics: DossierDriftMetric[];
  teePcrVerifiedCount: number;
  teePcrTotalNodes: number;
  wormLatestBatch: string;
  wormSlaStatus: 'COMPLIANT' | 'OVERDUE';
  highlights: string[];
}

export interface GovernanceContextValue {
  role: StakeholderRole;
  setRole: (role: StakeholderRole) => void;
  userRole: UserRole;
  setUserRole: (userRole: UserRole) => void;
  currentPhase: GienPhase;
  setCurrentPhase: (phase: GienPhase) => void;
  evaluationWindow: string;
  setEvaluationWindow: (windowStr: string) => void;
  computeMode: 'BASELINE' | 'ELEVATED';
  setComputeMode: (mode: 'BASELINE' | 'ELEVATED') => void;
  globalAlerts: GlobalAlertItem[];
  alerts: GlobalAlertItem[];
  globalStatus: string;
  acknowledgeGlobalAlert: (id: string) => void;
  acknowledgeAlert: (id: string) => void;
  triggerGlobalAlert: (alert: Omit<GlobalAlertItem, 'id' | 'timestamp' | 'acknowledged'>) => void;
  isPrimaryRouteForRole: (path: string) => boolean;
  dailyDossier: DailyExecutiveDossierSummary;
  isFetchingDossier: boolean;
  fetchDailyExecutiveDossier: () => Promise<DailyExecutiveDossierSummary>;
  telemetrySourceMode: TelemetrySourceMode;
  setTelemetrySourceMode: (mode: TelemetrySourceMode) => void;
  liveBackendStatus: LiveBackendStatus;
  telemetryFallbackReason: string | null;
  lastTelemetryCheckUtc: string | null;
  refreshTelemetryHealth: () => Promise<void>;
}

export const STAKEHOLDER_ROLES: StakeholderRole[] = [
  'Regulator / Supervisory Authority',
  'Institution / Governance Engineer',
  'Executive Leadership',
  'Educational / Research Stakeholder',
];

const ROLE_PRIMARY_ROUTES: Record<StakeholderRole, string[]> = {
  'Regulator / Supervisory Authority': ['/', '/oscal-compliance', '/constitutional', '/submission-packages'],
  'Institution / Governance Engineer': ['/risk-indices', '/control-domains', '/crypto-infrastructure', '/digital-twin'],
  'Executive Leadership': ['/', '/risk-indices', '/submission-packages', '/long-horizon'],
  'Educational / Research Stakeholder': ['/constitutional', '/long-horizon', '/digital-twin'],
};

export const GIEN_PHASES: GienPhase[] = [
  'Phase VI-δ',
  'Phase VII',
  'Phase VIII',
  'Phase IX',
  'Phase X',
  'Phase XI',
  'Phase XII',
  'Phase XIII',
  'Ω-GAR',
];

const INITIAL_ALERTS: GlobalAlertItem[] = [
  {
    id: 'ALT-ZTAI-02',
    severity: 'ELEVATED',
    domain: 'CD-02 / CD-09',
    title: 'GIEN-ZTAI-02 Sub-Agent Nonce Replay Remediation at 87% [FICTIONAL]',
    detail: 'Constant-time liboqs-gien rollout active across 14,892 modeled RTEE nodes [SIMULATED].',
    timestamp: '2026-12-06T08:42:00Z',
    acknowledged: false,
  },
  {
    id: 'ALT-RTEE-DENSITY',
    severity: 'ELEVATED',
    domain: 'CD-04',
    title: 'Region-4 RTEE Hardware Attestation Density at 98.71% (Target ≥ 99.50%) [SIMULATED]',
    detail: 'Local 7/7 hardware enclaves PCR_MATCH=TRUE; edge vTPM PCR0 firmware measurement active.',
    timestamp: '2026-12-06T08:55:19Z',
    acknowledged: false,
  },
];

function buildDefaultDailyDossier(windowLabel: string): DailyExecutiveDossierSummary {
  const sSys = baselineTelemetry.s_sys;
  const gSri = baselineTelemetry.g_sri;
  const cSri = baselineTelemetry.c_sri;
  const deltaDrift = baselineTelemetry.delta_drift;
  const deltaOscal = baselineTelemetry.delta_oscal;
  const maxAgentDrift = Math.max(...AUTONOMOUS_SUPERVISORY_AGENTS.map((a) => a.driftScore));

  const keySymbols = ['S_sys', 'G-SRI', 'C-SRI', 'CGR-I', 'A-SRI', 'p(doom)_kernel'];
  const keyIndices: DossierIndexSnapshot[] = keySymbols.map((sym) => {
    const def = GIEN_RISK_INDICES.find((r) => r.symbol === sym);
    const val =
      sym === 'S_sys'
        ? sSys
        : sym === 'G-SRI'
        ? gSri
        : sym === 'C-SRI'
        ? cSri
        : def?.value ?? 0;
    const thresh = def?.threshold ?? 0.5;
    const status: DossierIndexSnapshot['status'] =
      val >= thresh * 1.2
        ? 'CRITICAL'
        : val >= thresh
        ? 'ELEVATED'
        : def?.status ?? 'NOMINAL';
    return {
      symbol: sym,
      name: def?.name ?? sym,
      value: val,
      threshold: thresh,
      status,
      unit: def?.unit,
    };
  });

  const driftMetrics: DossierDriftMetric[] = [
    {
      label: 'Embedding Drift Velocity',
      symbol: 'Δ_drift',
      value: deltaDrift,
      threshold: 0.05,
      unit: 'rad/hr',
      status: deltaDrift >= 0.05 ? 'ELEVATED' : 'NOMINAL',
    },
    {
      label: 'OSCAL / OPA-Rego Delta',
      symbol: 'Δ_OSCAL',
      value: deltaOscal,
      threshold: 0.025,
      unit: 'Δ',
      status: Math.abs(deltaOscal) >= 0.025 ? 'ELEVATED' : 'NOMINAL',
    },
    {
      label: 'Peak Supervisory Agent Drift',
      symbol: 'ASA-MAX',
      value: maxAgentDrift,
      threshold: 0.05,
      unit: 'KL',
      status: maxAgentDrift >= 0.045 ? 'ELEVATED' : 'NOMINAL',
    },
    {
      label: 'StaR-MoE Routing Entropy',
      symbol: 'H(R)',
      value: 6.91,
      threshold: 5.8,
      unit: 'bits',
      status: 'NOMINAL',
    },
  ];

  const overallPosture: DailyExecutiveDossierSummary['overallPosture'] =
    sSys >= 0.85 || gSri >= 0.65 ? 'CRITICAL_ESCALATION' : deltaDrift >= 0.05 ? 'ELEVATED' : 'NOMINAL';

  return {
    filingRef: 'SGR-028-CFE-2026-1208-0900',
    evaluationWindow: windowLabel,
    fetchedAtUtc: '2026-12-08T09:00:00Z',
    overallPosture,
    source: 'GovernanceContext + GIEN Dossier Baseline',
    isSimulated: true,
    keyIndices,
    driftMetrics,
    teePcrVerifiedCount: 7,
    teePcrTotalNodes: 7,
    wormLatestBatch: 'BATCH-PQC-20261202115520-0012',
    wormSlaStatus: 'OVERDUE',
    highlights: [
      'CD-02 [FICTIONAL]: GIEN-ZTAI-02 remediation at 87% across 14,892 modeled RTEE nodes [SIMULATED].',
      'Hardware Coherence: 7/7 local TEE/TPM/vTPM modules verified PCR_MATCH=TRUE.',
      'WORM Audit Ledger: AWS S3 Object Lock COMPLIANCE 10Y active; DEV-WORM-06 cadence SLA overdue watch.',
    ],
  };
}

const GovernanceContext = createContext<GovernanceContextValue | null>(null);

export const GovernanceProvider = ({ children }: { children: ReactNode }) => {
  const [role, setRole] = useState<StakeholderRole>('Regulator / Supervisory Authority');
  const [userRole, setUserRole] = useState<UserRole>('REGULATOR');
  const [currentPhase, setCurrentPhase] = useState<GienPhase>('Phase VI-δ');
  const [evaluationWindow, setEvaluationWindow] = useState<string>(
    '2026-12-07 09:00 UTC → 2026-12-08 09:00 UTC'
  );
  const [computeMode, setComputeMode] = useState<'BASELINE' | 'ELEVATED'>('BASELINE');
  const [globalAlerts, setGlobalAlerts] = useState<GlobalAlertItem[]>(INITIAL_ALERTS);
  const [dailyDossier, setDailyDossier] = useState<DailyExecutiveDossierSummary>(() =>
    buildDefaultDailyDossier('2026-12-07 09:00 UTC → 2026-12-08 09:00 UTC')
  );
  const [isFetchingDossier, setIsFetchingDossier] = useState(false);
  const [telemetrySourceMode, setTelemetrySourceModeState] = useState<TelemetrySourceMode>(() => {
    if (typeof localStorage === 'undefined') return 'MOCK';
    return localStorage.getItem('omni_sentinel_telemetry_mode') === 'LIVE' ? 'LIVE' : 'MOCK';
  });
  const [liveBackendStatus, setLiveBackendStatus] = useState<LiveBackendStatus>('SIMULATED');
  const [telemetryFallbackReason, setTelemetryFallbackReason] = useState<string | null>(null);
  const [lastTelemetryCheckUtc, setLastTelemetryCheckUtc] = useState<string | null>(null);

  const setTelemetrySourceMode = useCallback((mode: TelemetrySourceMode) => {
    setTelemetrySourceModeState(mode);
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('omni_sentinel_telemetry_mode', mode);
      } catch {
        // Ignore storage errors
      }
    }
    if (mode === 'MOCK') {
      setLiveBackendStatus('SIMULATED');
      setTelemetryFallbackReason(null);
    }
  }, []);

  const refreshTelemetryHealth = useCallback(async () => {
    if (telemetrySourceMode === 'MOCK') {
      setLiveBackendStatus('SIMULATED');
      setTelemetryFallbackReason(null);
      setLastTelemetryCheckUtc(new Date().toISOString());
      return;
    }
    setLiveBackendStatus('CONNECTING');
    try {
      const res = await pollOmniSentinelEndpoints();
      setLastTelemetryCheckUtc(res.fetchedAtUtc);
      if (res.mode === 'LIVE_API') {
        setLiveBackendStatus('LIVE_API');
        setTelemetryFallbackReason(null);
      } else if (res.mode === 'DAEMON_SNAPSHOT') {
        setLiveBackendStatus('DAEMON_SNAPSHOT');
        setTelemetryFallbackReason('Live API unreachable — reading local vardata snapshot.');
      } else {
        setLiveBackendStatus('FALLBACK_MOCK');
        setTelemetryFallbackReason(
          `Backend offline (${res.endpointsHealth.telemetryStatus}) — auto-fallback to mock baseline.`
        );
      }
    } catch {
      setLastTelemetryCheckUtc(new Date().toISOString());
      setLiveBackendStatus('FALLBACK_MOCK');
      setTelemetryFallbackReason('Endpoint check failed — auto-fallback to mock baseline.');
    }
  }, [telemetrySourceMode]);

  useEffect(() => {
    void refreshTelemetryHealth();
    if (telemetrySourceMode !== 'LIVE') return;
    const id = window.setInterval(() => {
      void refreshTelemetryHealth();
    }, 20000);
    return () => window.clearInterval(id);
  }, [telemetrySourceMode, refreshTelemetryHealth]);

  const fetchDailyExecutiveDossier = useCallback(async () => {
    setIsFetchingDossier(true);
    const base = buildDefaultDailyDossier(evaluationWindow);
    try {
      const [snapRes, teeRes, wormRes] = await Promise.allSettled([
        fetch('/vardata/telemetry_snapshot.json', { cache: 'no-store' }),
        fetch('/vardata/tee_tpm_attestation_status.json', { cache: 'no-store' }),
        fetch('/vardata/pqc_worm_logger_status.json', { cache: 'no-store' }),
      ]);

      let nextIndices = [...base.keyIndices];
      let nextDrift = [...base.driftMetrics];
      let sourceParts = ['GovernanceContext'];
      let teeVerified = base.teePcrVerifiedCount;
      let teeTotal = base.teePcrTotalNodes;
      let wormBatch = base.wormLatestBatch;
      let wormSla: 'COMPLIANT' | 'OVERDUE' = base.wormSlaStatus;

      if (snapRes.status === 'fulfilled' && snapRes.value.ok) {
        const snap = await snapRes.value.json();
        sourceParts.push('vardata/telemetry_snapshot.json');
        nextIndices = nextIndices.map((idx) => {
          if (idx.symbol === 'S_sys' && typeof snap.s_sys === 'number') {
            return { ...idx, value: snap.s_sys, status: snap.s_sys >= 0.85 ? 'CRITICAL' : 'NOMINAL' };
          }
          if (idx.symbol === 'G-SRI' && typeof snap.g_sri === 'number') {
            return {
              ...idx,
              value: snap.g_sri,
              status: snap.g_sri >= 0.65 ? 'CRITICAL' : snap.g_sri >= 0.4 ? 'ELEVATED' : 'NOMINAL',
            };
          }
          if (idx.symbol === 'C-SRI' && typeof snap.c_sri === 'number') {
            return { ...idx, value: snap.c_sri, status: snap.c_sri >= 0.8 ? 'CRITICAL' : 'NOMINAL' };
          }
          if (idx.symbol === 'p(doom)_kernel' && typeof snap.p_doom_kernel === 'number') {
            return {
              ...idx,
              value: snap.p_doom_kernel,
              status: snap.p_doom_kernel >= idx.threshold ? 'CRITICAL' : 'NOMINAL',
            };
          }
          return idx;
        });

        nextDrift = nextDrift.map((dm) => {
          if (dm.symbol === 'Δ_drift' && typeof snap.delta_drift === 'number') {
            return {
              ...dm,
              value: snap.delta_drift,
              status: snap.delta_drift >= dm.threshold ? 'ELEVATED' : 'NOMINAL',
            };
          }
          if (dm.symbol === 'Δ_OSCAL' && typeof snap.delta_oscal === 'number') {
            return {
              ...dm,
              value: snap.delta_oscal,
              status: Math.abs(snap.delta_oscal) >= dm.threshold ? 'ELEVATED' : 'NOMINAL',
            };
          }
          return dm;
        });
      }

      if (teeRes.status === 'fulfilled' && teeRes.value.ok) {
        const nodes = await teeRes.value.json();
        if (Array.isArray(nodes) && nodes.length > 0) {
          teeTotal = nodes.length;
          teeVerified = nodes.filter((n: any) => String(n.pcr_match).toUpperCase() === 'TRUE').length;
          sourceParts.push('tee_tpm_attestation_status.json');
        }
      }

      if (wormRes.status === 'fulfilled' && wormRes.value.ok) {
        const worm = await wormRes.value.json();
        if (worm?.last_batch_id) {
          wormBatch = String(worm.last_batch_id);
          if (worm.last_execution) {
            const ageMin = (Date.now() - Date.parse(String(worm.last_execution))) / 60000;
            wormSla = ageMin > 30 ? 'OVERDUE' : 'COMPLIANT';
          }
          sourceParts.push('pqc_worm_logger_status.json');
        }
      }

      const sSysVal = nextIndices.find((i) => i.symbol === 'S_sys')?.value ?? 0;
      const gSriVal = nextIndices.find((i) => i.symbol === 'G-SRI')?.value ?? 0;
      const dDriftVal = nextDrift.find((d) => d.symbol === 'Δ_drift')?.value ?? 0;

      const updated: DailyExecutiveDossierSummary = {
        ...base,
        fetchedAtUtc: new Date().toISOString(),
        source: sourceParts.join(' + '),
        overallPosture:
          sSysVal >= 0.85 || gSriVal >= 0.65
            ? 'CRITICAL_ESCALATION'
            : dDriftVal >= 0.05
            ? 'ELEVATED'
            : 'NOMINAL',
        keyIndices: nextIndices,
        driftMetrics: nextDrift,
        teePcrVerifiedCount: teeVerified,
        teePcrTotalNodes: teeTotal,
        wormLatestBatch: wormBatch,
        wormSlaStatus: wormSla,
      };
      setDailyDossier(updated);
      return updated;
    } catch {
      const fallback = { ...base, fetchedAtUtc: new Date().toISOString() };
      setDailyDossier(fallback);
      return fallback;
    } finally {
      setIsFetchingDossier(false);
    }
  }, [evaluationWindow]);

  useEffect(() => {
    fetchDailyExecutiveDossier();
  }, [fetchDailyExecutiveDossier]);

  const acknowledgeGlobalAlert = (id: string) => {
    setGlobalAlerts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a))
    );
  };

  const triggerGlobalAlert = (
    alert: Omit<GlobalAlertItem, 'id' | 'timestamp' | 'acknowledged'>
  ) => {
    const created: GlobalAlertItem = {
      ...alert,
      id: `ALT-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      acknowledged: false,
    };
    setGlobalAlerts((prev) => [created, ...prev]);
  };

  const globalStatus = globalAlerts.some((a) => !a.acknowledged && a.severity === 'CRITICAL')
    ? 'SAFEGUARD ACTIVE'
    : '24/24 INVARIANTS VERIFIED';

  const isPrimaryRouteForRole = (path: string) =>
    (ROLE_PRIMARY_ROUTES[role] || []).includes(path);

  return (
    <GovernanceContext.Provider
      value={{
        role,
        setRole,
        userRole,
        setUserRole,
        currentPhase,
        setCurrentPhase,
        evaluationWindow,
        setEvaluationWindow,
        computeMode,
        setComputeMode,
        globalAlerts,
        alerts: globalAlerts,
        globalStatus,
        acknowledgeGlobalAlert,
        acknowledgeAlert: acknowledgeGlobalAlert,
        triggerGlobalAlert,
        isPrimaryRouteForRole,
        dailyDossier,
        isFetchingDossier,
        fetchDailyExecutiveDossier,
        telemetrySourceMode,
        setTelemetrySourceMode,
        liveBackendStatus,
        telemetryFallbackReason,
        lastTelemetryCheckUtc,
        refreshTelemetryHealth,
      }}
    >
      {children}
    </GovernanceContext.Provider>
  );
};

export const useGovernance = (): GovernanceContextValue => {
  const ctx = useContext(GovernanceContext);
  if (!ctx) {
    throw new Error('useGovernance must be used within a GovernanceProvider');
  }
  return ctx;
};
