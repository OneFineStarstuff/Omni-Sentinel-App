import { GsriViolationHistoryLog } from "../components/analytics/GsriViolationHistoryLog";
import { AgiAsiContainmentRiskMatrix } from "../components/gien/AgiAsiContainmentRiskMatrix";
import { AgiThreatIntelBotPanel } from "../components/gien/AgiThreatIntelBotPanel";
import { AgiAsiSimulationFramework } from "../components/gien/AgiAsiSimulationFramework";
import { DevSecOpsAgiRiskVisualization } from "../components/gien/DevSecOpsAgiRiskVisualization";
import { MetricDataDrilldownModal, MetricDrilldownData } from "../components/analytics/MetricDataDrilldownModal";
import React, { useEffect, useState } from 'react';
import { interval } from 'rxjs';
import { map } from 'rxjs/operators';
import { Activity, ArrowUpRight, ArrowDownRight, ActivitySquare, Power, ShieldAlert, Cpu, Settings, AlertTriangle, List, Radio, Play, Pause, RefreshCw, Radar, GitBranch, BellRing } from 'lucide-react';
import { telemetry as initialMockData } from '../data/mockData';
import { telemetryService, TelemetryConnectionState, TelemetryData } from '../services/telemetryService';
import { WorkspaceTabs, WorkspaceTabItem } from '../components/ui/WorkspaceTabs';
import { usePersistentState } from '../hooks/usePersistentState';
import { D3RiskHeatmap } from '../components/ui/D3RiskHeatmap';
import { D3JurisdictionPQCHeatmap } from '../components/analytics/D3JurisdictionPQCHeatmap';
import { D3ControlDomainRiskHeatmap } from '../components/analytics/D3ControlDomainRiskHeatmap';
import { SystemDiagnosticsWidget } from '../components/ui/SystemDiagnosticsWidget';
import { GridSystemicRiskHeatmap } from '../components/analytics/GridSystemicRiskHeatmap';
import { HistoricalRiskTrendChart } from '../components/analytics/HistoricalRiskTrendChart';
import { HardwareIntegrityPanel } from '../components/analytics/HardwareIntegrityPanel';
import { AutomatedTrendAnalysisCard } from '../components/analytics/AutomatedTrendAnalysisCard';
import { VoiceAnnouncementConfig } from '../components/audio/VoiceAnnouncementConfig';
import { useKillSwitchManager } from '../hooks/useKillSwitchManager';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, FileText, FileSpreadsheet } from 'lucide-react';
import { AgiContainmentMethodologyPanel } from '../components/gien/AgiContainmentMethodologyPanel';
import { downloadSystemicRiskTelemetryJson } from '../utils/telemetryExporter';
import { downloadSystemicRiskPdfReport } from '../utils/systemicRiskPdfGenerator';
import { exportAuditReadyExecutivePdf } from '../utils/auditReportPdfGenerator';
import { CustomThresholdConfigPanel } from '../components/analytics/CustomThresholdConfigPanel';
import { useToast } from '../components/ui/Toast';
import {
  CsriCgriDrilldownPanel,
  SsysPulsatingStatusIndicator,
  getSsysSeverityMeta,
} from '../components/analytics/CsriCgriDrilldownPanel';
import { SystemicRiskWhatIfModeler } from '../components/analytics/SystemicRiskWhatIfModeler';
import { SystemicImpactSimulator } from '../components/analytics/SystemicImpactSimulator';
import { ThresholdAlertManager } from '../components/compliance/ThresholdAlertManager';
import { EscalationProtocolManager } from '../components/compliance/EscalationProtocolManager';
import { SystemicRiskVisualization } from '../components/analytics/SystemicRiskVisualization';
import { RiskCorrelationMatrix } from '../components/analytics/RiskCorrelationMatrix';
import { AutomatedRegulatoryAlerting } from '../components/compliance/AutomatedRegulatoryAlerting';
import { AIDriftDetection } from '../components/compliance/AIDriftDetection';
import { GSRIPredictiveModel } from '../components/analytics/GSRIPredictiveModel';
import { ContainmentRiskMap } from '../components/analytics/ContainmentRiskMap';
import { SsysDriftRegressionChart } from '../components/telemetry/SsysDriftRegressionChart';
import { CascadingRiskSankey } from '../components/telemetry/CascadingRiskSankey';
import {
  GSRIThresholdConfigModal,
  GSRIThresholdConfig,
  GSRI_CONFIG_STORAGE_KEY,
  loadGSRIThresholdConfig,
} from '../components/analytics/GSRIThresholdConfigModal';
import { GSRIAutomatedAlertEngine } from '../components/analytics/GSRIAutomatedAlertEngine';
import { RealTimeThreatMatrix } from '../components/analytics/RealTimeThreatMatrix';
import { AutomatedCircuitBreakerController } from '../components/analytics/AutomatedCircuitBreakerController';
import { GuidedIncidentRemediationPanel } from '../components/compliance/GuidedIncidentRemediationPanel';
import { GlobalThreatVectorHeatmap } from '../components/analytics/GlobalThreatVectorHeatmap';
import { AttackVectorAnomalyTimelineD3 } from '../components/analytics/AttackVectorAnomalyTimelineD3';
import { SeveritySourceFilterToolbar } from '../components/analytics/SeveritySourceFilterToolbar';
import { GsriAnomalyDrilldownModal } from '../components/analytics/GsriAnomalyDrilldownModal';
import { CrossDomainVulnerabilityMatrix } from '../components/analytics/CrossDomainVulnerabilityMatrix';
import { MonteCarloStressTestDashboard } from '../components/analytics/MonteCarloStressTestDashboard';
import { WebSocketManagerPanel } from '../components/telemetry/WebSocketManagerPanel';
import { exportComplianceAndTelemetryLogsCsv, TelemetryAnomalyRecord } from '../utils/complianceTelemetryCsvExporter';
import { THRESHOLD_CONFIG_UPDATED_EVENT } from '../services/gsriTeeMonitoringService';

// Generate some initial historical mock data for D3
const generateHistoricalData = () => {
  const now = Date.now();
  const data = [];
  let basePdoom = 0.08;
  for(let i=60; i>=0; i--) {
     const t = new Date(now - i * 60000);
     basePdoom += (Math.random() - 0.5) * 0.02;
     // Force a spike for demonstration
     if (i === 15) basePdoom = 0.18;
     if (basePdoom < 0) basePdoom = 0.01;
     data.push({ time: t.toISOString(), value: basePdoom });
  }
  return data;
};

const generateMonthlyData = () => {
   const data = [];
   let baseCSRI = 0.95;
   for (let i = 30; i >= 0; i--) {
       baseCSRI += (Math.random() - 0.5) * 0.05;
       if (baseCSRI > 1) baseCSRI = 1;
       if (baseCSRI < 0.2) baseCSRI = 0.2;
       data.push({ day: -i, value: baseCSRI });
   }
   return data;
};

const playAudibleWarning = (text: string) => {
  if ('speechSynthesis' in window) {
     // Cancel any ongoing speech
     window.speechSynthesis.cancel();
     const utterance = new SpeechSynthesisUtterance(text);
     utterance.rate = 1.0;
     utterance.pitch = 0.8;
     // Prefer a specific voice if needed, but default is fine
     window.speechSynthesis.speak(utterance);
  }
};

export const SystemicRiskTelemetry = () => {
  const { isBreach } = useKillSwitchManager();
  const { showToast } = useToast();
  const [telemetry, setTelemetry] = useState(initialMockData);
  const [history, setHistory] = useState(generateHistoricalData());
  const [timeframe, setTimeframe] = useState<'15m' | '1h' | '6h' | 'ALL'>('1h');
  const [spikeQuarantined, setSpikeQuarantined] = useState(false);
  const [monthlyCSRI] = useState(generateMonthlyData());
  const [simActive, setSimActive] = useState(false);
  const [activeTelemetryTab, setActiveTelemetryTab] = usePersistentState<
    'CONTAINMENT' | 'THREAT_FORECAST' | 'SIMULATION_HEATMAPS' | 'ALERTS_HARDWARE'
  >('systemic_risk_workspace_tab_v1', 'CONTAINMENT');
  const [nodeActivity, setNodeActivity] = useState([100, 95, 98, 100, 92, 100, 99]);
  
  const [emergencyMode, setEmergencyMode] = useState(false);
  const [speechThreshold, setSpeechThreshold] = useState(0.85);
  const [pdoomThreshold, setPdoomThreshold] = useState(0.0010);
  const [ssysSeverityOverride, setSsysSeverityOverride] = useState<number | null>(null);
  const [selectedPrimaryDrilldown, setSelectedPrimaryDrilldown] = useState<string>('S_sys (Systemic Risk)');
  const [drilldownModalData, setDrilldownModalData] = useState<MetricDrilldownData | null>(null);
  const [selectedAnomaly, setSelectedAnomaly] = useState<TelemetryAnomalyRecord | null>(null);
  const [gsriConfig, setGsriConfig] = useState<GSRIThresholdConfig>(() => loadGSRIThresholdConfig());
  const [showGsriConfigModal, setShowGsriConfigModal] = useState(false);
  const [containmentLogs, setContainmentLogs] = useState<{time: string, type: string, message: string}[]>([
     { time: new Date(Date.now() - 3600000).toISOString(), type: 'AUTO', message: 'S_sys exceeded 0.85. Automated isolation sequence initiated.' },
     { time: new Date(Date.now() - 3500000).toISOString(), type: 'MANUAL', message: 'Operator override. Simulation terminated.' }
  ]);

  const [wsState, setWsState] = useState<TelemetryConnectionState>(() =>
    telemetryService.getConnectionState()
  );
  const [wsEnabled, setWsEnabled] = useState(true);
  const [rxjsSimEnabled, setRxjsSimEnabled] = useState(false);
  const [rxjsCadenceMs, setRxjsCadenceMs] = useState<1000 | 2000 | 5000>(2000);
  const [lastStreamTickUtc, setLastStreamTickUtc] = useState<string>(() => new Date().toISOString());

  const [wsFramesCount, setWsFramesCount] = useState<number>(() =>
    telemetryService.getFramesReceived()
  );

  const effectiveSsys = ssysSeverityOverride !== null ? ssysSeverityOverride : simActive ? 0.050 : telemetry.s_sys;

  useEffect(() => {
    const unsubStatus = telemetryService.subscribeStatus((state) => setWsState(state));
    if (wsEnabled) {
      telemetryService.connect();
    } else {
      telemetryService.disconnect();
    }
    const unsubscribe = telemetryService.subscribe((liveData: TelemetryData) => {
      setWsFramesCount(telemetryService.getFramesReceived());
      setTelemetry((prev) => {
        const nextSys = liveData.s_sys ?? prev.s_sys;
        if (nextSys >= speechThreshold && prev.s_sys < speechThreshold) {
          playAudibleWarning("Critical alert. Systemic risk threshold exceeded. Immediate assessment required.");
          setContainmentLogs(logs => [{ time: new Date().toISOString(), type: 'AUTO', message: `S_sys breached threshold ${speechThreshold.toFixed(2)}.` }, ...logs]);
        }
        return {
          ...prev,
          s_sys: nextSys,
          g_sri: liveData.g_sri ?? prev.g_sri,
          c_sri: liveData.c_sri ?? prev.c_sri,
          cgr_i: liveData.cgr_i ?? prev.cgr_i,
          ccr_i: liveData.ccr_i ?? prev.ccr_i,
          a_sri: liveData.a_sri ?? prev.a_sri,
          p_sri: liveData.p_sri ?? prev.p_sri,
          p_doom_2026: liveData.p_doom_2026 ?? liveData.p_doom ?? prev.p_doom_2026,
          delta_drift: liveData.delta_drift ?? prev.delta_drift,
          delta_prop: liveData.delta_prop ?? prev.delta_prop,
          delta_oscal: liveData.delta_oscal ?? prev.delta_oscal,
        };
      });
      setLastStreamTickUtc(liveData.timestamp || new Date().toISOString());

      const nextPdoom = liveData.p_doom_2026 ?? liveData.p_doom;
      if (nextPdoom !== undefined) {
        setHistory((prev) => [
          ...prev.slice(1),
          { time: liveData.timestamp || new Date().toISOString(), value: nextPdoom },
        ]);
      }
    });
    return () => {
      unsubStatus();
      unsubscribe();
      telemetryService.disconnect();
    };
  }, [wsEnabled, speechThreshold]);

  // Reactive RxJS interval telemetry simulation stream for AGI/ASI governance indicators
  useEffect(() => {
    if (!rxjsSimEnabled) return;
    const subscription = interval(rxjsCadenceMs)
      .pipe(
        map((tick) => {
          const phase = tick * 0.45;
          const jitter = () => (Math.random() - 0.5) * 0.012;
          return {
            timestamp: new Date().toISOString(),
            s_sysDelta: Math.sin(phase) * 0.008 + jitter(),
            g_sriDelta: Math.cos(phase * 0.8) * 0.009 + jitter(),
            c_sriDelta: Math.sin(phase * 0.6) * 0.006,
            ccr_iDelta: Math.cos(phase * 0.5) * 0.005,
            a_sriDelta: Math.sin(phase * 0.7) * 0.004,
            p_sriDelta: Math.cos(phase * 0.9) * 0.002,
            p_doomDelta: (Math.random() - 0.48) * 0.0015,
            driftDelta: (Math.random() - 0.5) * 0.0025,
          };
        })
      )
      .subscribe((delta) => {
        setTelemetry((prev) => {
          const nextSsys = Number(Math.max(0.05, Math.min(0.92, prev.s_sys + delta.s_sysDelta)).toFixed(4));
          const nextGsri = Number(Math.max(0.08, Math.min(0.85, prev.g_sri + delta.g_sriDelta)).toFixed(4));
          const nextCsri = Number(Math.max(0.05, Math.min(0.95, prev.c_sri + delta.c_sriDelta)).toFixed(4));
          const nextCcri = Number(Math.max(0.02, Math.min(0.75, prev.ccr_i + delta.ccr_iDelta)).toFixed(4));
          const nextAsri = Number(Math.max(0.01, Math.min(0.65, prev.a_sri + delta.a_sriDelta)).toFixed(4));
          const nextPsri = Number(Math.max(0.005, Math.min(0.45, prev.p_sri + delta.p_sriDelta)).toFixed(4));
          const nextPdoom = Number(Math.max(0.001, Math.min(0.22, prev.p_doom_2026 + delta.p_doomDelta)).toFixed(4));
          const nextDrift = Number(Math.max(0.002, Math.min(0.14, prev.delta_drift + delta.driftDelta)).toFixed(4));
          setHistory((hPrev) => [...hPrev.slice(1), { time: delta.timestamp, value: nextPdoom }]);
          return {
            ...prev,
            s_sys: nextSsys,
            g_sri: nextGsri,
            c_sri: nextCsri,
            ccr_i: nextCcri,
            a_sri: nextAsri,
            p_sri: nextPsri,
            p_doom_2026: nextPdoom,
            delta_drift: nextDrift,
          };
        });
        setLastStreamTickUtc(delta.timestamp);
      });
    return () => subscription.unsubscribe();
  }, [rxjsSimEnabled, rxjsCadenceMs]);

  useEffect(() => {
    let intv: any;
    if (simActive) {
      // Simulate activity dropping to near 0
      intv = setInterval(() => {
        setNodeActivity(prev => prev.map(v => Math.max(0, v - (Math.random() * 15 + 5))));
      }, 500);
    } else {
      // Restore normal activity slowly
      intv = setInterval(() => {
        setNodeActivity(prev => prev.map(v => Math.min(100, v + (Math.random() * 10 + 2))));
      }, 1000);
    }
    return () => clearInterval(intv);
  }, [simActive]);

  const toggleSim = () => {
    const newState = !simActive;
    setSimActive(newState);
    if (newState) {
      playAudibleWarning("Warning. Simulated containment protocol initiated. Severing AGI node connections immediately. Node activity terminating.");
      setContainmentLogs(prev => [{ time: new Date().toISOString(), type: 'MANUAL', message: 'Kill-Switch engaged.' }, ...prev]);
    } else {
      playAudibleWarning("Simulation terminated. Restoring nominal AGI node activity.");
      setContainmentLogs(prev => [{ time: new Date().toISOString(), type: 'MANUAL', message: 'Kill-Switch disengaged.' }, ...prev]);
    }
  };

  if (emergencyMode) {
    return (
      <div className="space-y-6 h-screen flex flex-col items-center justify-center bg-red-950/20">
        <AlertTriangle className="w-24 h-24 text-red-500 animate-pulse" />
        <h1 className="text-4xl font-bold text-red-500 tracking-widest font-mono">EMERGENCY MODE ACTIVE</h1>
        <p className="text-red-400 font-mono text-center max-w-xl">
          UI simplified. All non-essential telemetry suppressed. Active threat logs and containment tools isolated below.
        </p>
        
        <div className="flex gap-8 mt-12 w-full max-w-4xl">
           <div className="flex-1 bg-black border-2 border-red-900 rounded-xl p-6">
              <h2 className="text-red-500 font-mono uppercase mb-4 flex items-center gap-2">
                 <ShieldAlert /> Primary Kill-Switch
              </h2>
              <button 
                  onClick={toggleSim}
                  className={`w-full h-32 rounded-lg border-4 flex items-center justify-center transition-all duration-300 ${
                    simActive 
                      ? 'border-red-500 bg-red-950/40 text-red-400 shadow-[0_0_30px_rgba(239,68,68,0.4)] scale-95' 
                      : 'border-slate-700 bg-slate-800 text-slate-400 hover:border-red-500 hover:text-red-400'
                  }`}
               >
                  <Power className="w-16 h-16" />
               </button>
               <div className="text-center mt-4 font-mono font-bold text-red-500">
                  {simActive ? 'CONTAINMENT ACTIVE - NETWORK SEVERED' : 'AWAITING AUTHORIZATION'}
               </div>
           </div>

           <div className="flex-1 bg-black border border-red-900/50 rounded-xl p-6 overflow-y-auto h-64">
              <h2 className="text-red-400 font-mono text-sm uppercase mb-4 flex items-center gap-2">
                <List className="w-4 h-4" /> Containment Threat Logs
              </h2>
              <div className="space-y-3">
                 {containmentLogs.map((log, i) => (
                    <div key={i} className="text-xs font-mono border-l-2 border-red-500/50 pl-3">
                       <span className="text-red-400/50">{new Date(log.time).toLocaleTimeString()}</span>
                       <span className={`ml-2 px-1 rounded ${log.type === 'AUTO' ? 'bg-red-900/50 text-red-300' : 'bg-orange-900/50 text-orange-300'}`}>{log.type}</span>
                       <div className="text-red-300 mt-1">{log.message}</div>
                    </div>
                 ))}
              </div>
           </div>
        </div>

        <button onClick={() => setEmergencyMode(false)} className="mt-12 text-slate-500 hover:text-slate-300 font-mono text-sm underline">
           DISABLE EMERGENCY MODE
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
          <Activity className="text-cyan-400" /> SYSTEMIC RISK TELEMETRY
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const pkg = downloadSystemicRiskTelemetryJson({
                liveOverrides: {
                  S_sys: simActive ? 0.05 : telemetry.s_sys,
                  'G-SRI': simActive ? 0.01 : telemetry.g_sri,
                  'C-SRI': simActive ? 0.999 : telemetry.c_sri,
                  'A-SRI': simActive ? 0.01 : telemetry.a_sri,
                  'P-SRI': simActive ? 0.005 : telemetry.p_sri,
                  'CCR-I': simActive ? 0.0 : telemetry.ccr_i,
                  'Δ_drift': simActive ? 0.0 : telemetry.delta_drift,
                  'p(doom)_kernel': simActive ? 0.00001 : telemetry.p_doom_2026,
                },
              });
              showToast(
                `Exported live systemic-risk telemetry (${pkg.filingReference}) to regulator-ready JSON.`,
                {
                  title: 'Regulator-Ready Telemetry JSON Exported',
                  variant: 'SUCCESS',
                }
              );
            }}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded font-mono text-xs font-bold transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> EXPORT TELEMETRY JSON (SGR-028)
          </button>
          <button
            type="button"
            onClick={() => {
              downloadSystemicRiskPdfReport({
                s_sys: effectiveSsys,
                c_sri: simActive ? 0.999 : telemetry.c_sri,
                g_sri: simActive ? 0.010 : telemetry.g_sri,
                cgr_i: simActive ? 0.999 : telemetry.cgr_i,
                ccr_i: simActive ? 1.000 : telemetry.ccr_i,
                a_sri: simActive ? 0.010 : telemetry.a_sri,
                p_sri: simActive ? 0.005 : telemetry.p_sri,
                p_doom: simActive ? 0.00001 : telemetry.p_doom_2026,
                delta_drift: simActive ? 0.000 : telemetry.delta_drift,
                delta_oscal: simActive ? 0.000 : telemetry.delta_oscal,
              });
              showToast(
                `Generated and downloaded regulator-ready PDF report for S_sys (${effectiveSsys.toFixed(3)}) and C-SRI (${(simActive ? 0.999 : telemetry.c_sri).toFixed(3)}).`,
                {
                  title: 'Systemic Risk PDF Report Exported',
                  variant: 'SUCCESS',
                  detail: 'PQC Dual-Signed (NIST FIPS 204/205) | Protocol SGR-028',
                }
              );
            }}
            className="bg-cyan-700 hover:bg-cyan-600 text-white px-4 py-2 rounded font-mono text-xs font-bold transition-colors flex items-center gap-2"
          >
            <FileText className="w-4 h-4" /> DOWNLOAD PDF REPORT (S_sys &amp; C-SRI)
          </button>
          <button
            type="button"
            data-testid="export-telemetry-compliance-csv-btn"
            onClick={() => {
              const res = exportComplianceAndTelemetryLogsCsv({
                telemetry: {
                  ...telemetry,
                  s_sys: effectiveSsys,
                  g_sri: simActive ? 0.01 : telemetry.g_sri,
                  c_sri: simActive ? 0.999 : telemetry.c_sri,
                },
                driftScore: simActive ? 0.0 : telemetry.delta_drift,
                overallPosture: emergencyMode || simActive ? 'CRITICAL' : telemetry.g_sri >= gsriConfig.criticalThreshold ? 'CRITICAL' : 'NOMINAL',
                streamSource: rxjsSimEnabled ? 'RXJS_SIM' : wsState === 'CONNECTED' ? 'WEBSOCKET' : 'FALLBACK_SIM',
                anomalies: containmentLogs.map((l, idx) => ({
                  id: `CB-LOG-${idx + 1}`,
                  timestampUtc: l.time,
                  severity: l.type === 'AUTO' ? 'CRITICAL' : 'HIGH',
                  source: 'CIRCUIT_BREAKER',
                  clusterOrEnclave: 'CORE-MESH',
                  metricName: 'S_sys / G-SRI',
                  observedValue: l.type,
                  thresholdValue: String(speechThreshold),
                  message: l.message,
                })),
              });
              showToast(`Downloaded ${res.fileName} (${res.rowCount} rows).`, {
                title: 'Compliance & Telemetry CSV Exported',
                variant: 'SUCCESS',
              });
            }}
            className="bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2 rounded font-mono text-xs font-bold transition-colors flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4" /> EXPORT LOGS CSV
          </button>
          <button
            type="button"
            data-testid="open-gsri-threshold-modal"
            onClick={() => setShowGsriConfigModal(true)}
            className="bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-700/80 px-4 py-2 rounded font-mono text-xs font-bold transition-colors flex items-center gap-2 min-h-[38px]"
          >
            <Settings className="w-4 h-4 text-cyan-400" />
            Configure G-SRI Thresholds ({gsriConfig.warningThreshold.toFixed(2)}/{gsriConfig.criticalThreshold.toFixed(2)})
          </button>
          <button 
            onClick={() => setEmergencyMode(true)}
            className="bg-red-950/50 hover:bg-red-900 text-red-400 border border-red-800 px-4 py-2 rounded font-mono text-sm transition-colors flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" /> TRIGGER EMERGENCY MODE
          </button>
        </div>
      </div>
      
      {/* Sub-Second WebSocket Connection Manager */}
      <WebSocketManagerPanel />

      {/* Real-Time WebSocket & Reactive RxJS Telemetry Streaming Controls */}
      <div
        data-testid="telemetry-websocket-rxjs-bar"
        className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 font-mono text-xs"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Radio className={`w-4 h-4 ${wsState === 'CONNECTED' || rxjsSimEnabled ? 'text-emerald-400 animate-pulse' : 'text-cyan-400'}`} />
          <span className="font-bold uppercase tracking-wider text-slate-100">
            Live AGI/ASI Telemetry Transport
          </span>
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
              wsState === 'CONNECTED'
                ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                : wsState === 'CONNECTING'
                ? 'bg-cyan-950/60 border-cyan-700 text-cyan-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            WebSocket: {wsState}
          </span>
          <span
            data-testid="rxjs-simulation-status-badge"
            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
              rxjsSimEnabled
                ? 'bg-amber-950/60 border-amber-600 text-amber-300'
                : 'bg-slate-950 border-slate-800 text-slate-500'
            }`}
          >
            {rxjsSimEnabled ? `RxJS STREAM ACTIVE (${rxjsCadenceMs}ms)` : 'RxJS SIMULATION: OFF'}
          </span>
          <span className="text-[10px] text-slate-400">
            Last Frame: {lastStreamTickUtc.slice(11, 19)} UTC ({wsFramesCount} WS frames)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="inject-ws-telemetry-frame-btn"
            onClick={() => {
              const bump = () => (Math.random() - 0.35) * 0.025;
              telemetryService.pushSyntheticFrame({
                s_sys: Number(Math.max(0.08, Math.min(0.92, telemetry.s_sys + bump())).toFixed(4)),
                g_sri: Number(Math.max(0.08, Math.min(0.85, telemetry.g_sri + bump())).toFixed(4)),
                c_sri: Number(Math.max(0.2, Math.min(0.98, telemetry.c_sri - bump() * 0.4)).toFixed(4)),
                a_sri: Number(Math.max(0.02, Math.min(0.55, telemetry.a_sri + bump() * 0.5)).toFixed(4)),
                p_sri: Number(Math.max(0.005, Math.min(0.35, telemetry.p_sri + bump() * 0.3)).toFixed(4)),
                delta_drift: Number(Math.max(0.003, Math.min(0.12, telemetry.delta_drift + bump() * 0.25)).toFixed(4)),
                p_doom: Number(Math.max(0.001, Math.min(0.19, telemetry.p_doom_2026 + bump() * 0.12)).toFixed(4)),
              });
              showToast('Dispatched live WebSocket AGI/ASI telemetry indicator frame.', {
                title: 'WebSocket Frame Ingested',
                variant: 'INFO',
              });
            }}
            className="px-3 py-1.5 rounded-lg border border-indigo-700 bg-indigo-950/50 hover:bg-indigo-900/60 text-indigo-200 font-bold"
          >
            Push WS Frame
          </button>
          <button
            type="button"
            data-testid="toggle-websocket-stream-btn"
            onClick={() => setWsEnabled((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-colors ${
              wsEnabled
                ? 'bg-cyan-950/60 border-cyan-700 text-cyan-300'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {wsEnabled ? 'WS Auto-Connect: ON' : 'WS Disconnected'}
          </button>

          <select
            aria-label="RxJS simulation stream cadence"
            value={rxjsCadenceMs}
            onChange={(e) => setRxjsCadenceMs(Number(e.target.value) as 1000 | 2000 | 5000)}
            className="bg-slate-950 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 text-[11px]"
          >
            <option value={1000}>RxJS Cadence: 1s</option>
            <option value={2000}>RxJS Cadence: 2s</option>
            <option value={5000}>RxJS Cadence: 5s</option>
          </select>

          <button
            type="button"
            data-testid="toggle-rxjs-simulation-stream-btn"
            onClick={() => {
              const next = !rxjsSimEnabled;
              setRxjsSimEnabled(next);
              showToast(
                next
                  ? `RxJS reactive telemetry simulation started (${rxjsCadenceMs}ms interval).`
                  : 'RxJS reactive telemetry simulation paused.',
                {
                  title: next ? 'RxJS Stream Active' : 'RxJS Stream Paused',
                  variant: next ? 'INFO' : 'WARNING',
                }
              );
            }}
            className={`px-3.5 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-colors ${
              rxjsSimEnabled
                ? 'bg-emerald-700 hover:bg-emerald-600 border-emerald-500 text-white'
                : 'bg-amber-950/50 hover:bg-amber-900/60 border-amber-700 text-amber-200'
            }`}
          >
            {rxjsSimEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {rxjsSimEnabled ? 'Streaming Simulation: ON' : 'Start RxJS Simulation Stream'}
          </button>
        </div>
      </div>

      {/* PRIMARY SYSTEMIC RISK KPI CARDS (ALWAYS VISIBLE) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <RiskCard
          title="S_sys (Systemic Risk)"
          value={effectiveSsys}
          threshold={0.350}
          sSysSeverityValue={effectiveSsys}
          isSelected={selectedPrimaryDrilldown === 'S_sys (Systemic Risk)'}
          onClick={() => {
            setSelectedPrimaryDrilldown('S_sys (Systemic Risk)');
            setDrilldownModalData({
              metricKey: 's_sys',
              name: 'S_sys (Systemic Risk Index)',
              currentValue: effectiveSsys,
              unit: 'index',
              baseline: 0.180,
              warningLimit: 0.350,
              criticalLimit: 0.850,
              domain: 'GIEN Domain 01 - Systemic Macro Risk',
              description: 'Cross-enclave aggregated systemic risk probability metric across all 10 GIEN control domains.',
            });
          }}
        />
        <RiskCard
          title="G-SRI (Global)"
          value={simActive ? 0.010 : telemetry.g_sri}
          threshold={gsriConfig.warningThreshold}
          sSysSeverityValue={effectiveSsys}
          isSelected={selectedPrimaryDrilldown === 'G-SRI (Global)'}
          onClick={() => {
            setSelectedPrimaryDrilldown('G-SRI (Global)');
            setDrilldownModalData({
              metricKey: 'g_sri',
              name: 'G-SRI (Global Systemic Risk Index)',
              currentValue: simActive ? 0.010 : telemetry.g_sri,
              unit: 'index',
              baseline: 0.220,
              warningLimit: gsriConfig.warningThreshold,
              criticalLimit: gsriConfig.criticalThreshold,
              domain: 'GIEN Domain 02 - Inter-Enclave Alignment',
              description: `Global multi-agent cognitive stability index (Sensitivity: ${gsriConfig.sensitivityProfile}).`,
            });
          }}
        />
        <RiskCard
          title="C-SRI (Containment)"
          value={simActive ? 0.999 : telemetry.c_sri}
          threshold={0.300}
          sSysSeverityValue={effectiveSsys}
          isSelected={selectedPrimaryDrilldown === 'C-SRI (Containment)'}
          onClick={() => {
            setSelectedPrimaryDrilldown('C-SRI (Containment)');
            setDrilldownModalData({
              metricKey: 'c_sri',
              name: 'C-SRI (Containment & Safeguards Resilience Index)',
              currentValue: simActive ? 0.999 : telemetry.c_sri,
              unit: 'index',
              baseline: 0.880,
              warningLimit: 0.500,
              criticalLimit: 0.300,
              domain: 'GIEN Domain 05 - Cryptographic Enclave Attestation',
              description: 'Multi-layer boundary integrity score monitoring sandbox escape risks and physical/virtual isolation.',
            });
          }}
        />
        <RiskCard
          title="p(doom)_kernel"
          value={simActive ? 0.001 : telemetry.p_doom_2026}
          threshold={0.150}
          isPercent
          sSysSeverityValue={effectiveSsys}
          isSelected={selectedPrimaryDrilldown === 'p(doom)_kernel'}
          onClick={() => {
            setSelectedPrimaryDrilldown('p(doom)_kernel');
            setDrilldownModalData({
              metricKey: 'p_doom',
              name: 'p(doom)_kernel (Extinction Probability)',
              currentValue: simActive ? 0.001 : telemetry.p_doom_2026,
              unit: '%',
              baseline: 0.015,
              warningLimit: 0.050,
              criticalLimit: 0.150,
              domain: 'GIEN Domain 10 - Existential Governance',
              description: 'Markov-Bayesian catastrophe probability model estimating uncontained runaway capability proliferation.',
            });
          }}
        />
      </div>

      {/* Severity & Telemetry Source Filtering Toolbar for G-SRI Anomaly Isolation */}
      <SeveritySourceFilterToolbar
        liveGsri={simActive ? 0.01 : telemetry.g_sri}
        liveSsys={effectiveSsys}
        liveDrift={simActive ? 0.0 : telemetry.delta_drift}
        gsriWarningLimit={gsriConfig.warningThreshold}
        gsriCriticalLimit={gsriConfig.criticalThreshold}
        wsConnected={wsState === 'CONNECTED'}
        rxjsSimEnabled={rxjsSimEnabled}
        containmentLogs={containmentLogs}
        onSelectAnomaly={(rec) => setSelectedAnomaly(rec)}
        onCsvExported={(fileName, rowCount) => {
          showToast(`Exported ${rowCount} filtered anomaly rows to ${fileName}.`, {
            title: 'Filtered G-SRI Anomalies CSV Ready',
            variant: 'SUCCESS',
          });
        }}
      />

      <GsriAnomalyDrilldownModal
        anomaly={selectedAnomaly}
        onClose={() => setSelectedAnomaly(null)}
        onAcknowledge={(id) => {
          showToast(`Acknowledged G-SRI vector spike ${id}.`, {
            title: 'Anomaly Acknowledged',
            variant: 'SUCCESS',
          });
        }}
        onIsolateCluster={(cluster) => {
          setContainmentLogs((logs) => [
            {
              time: new Date().toISOString(),
              type: 'AUTO',
              message: `Operator isolated cluster ${cluster} from G-SRI drilldown modal.`,
            },
            ...logs,
          ]);
          showToast(`Isolation command dispatched for ${cluster}.`, {
            title: 'Cluster Isolation Triggered',
            variant: 'CRITICAL',
          });
        }}
      />

      {/* FOCUSED TELEMETRY WORKSPACE TABS */}
      <WorkspaceTabs
        tabs={[
          {
            id: 'CONTAINMENT',
            label: 'Live Containment & Remediation',
            description: 'Circuit breakers, diagnostics & catch-up',
            icon: Power,
            badgeText: simActive ? 'ISOLATED' : 'ARMED',
            badgeTone: simActive ? 'critical' : 'nominal',
          },
          {
            id: 'THREAT_FORECAST',
            label: 'Threat Matrix & Forecasting',
            description: 'AGI/drift vectors & p(doom) trends',
            icon: Radar,
            badgeText: '8 VECTORS',
            badgeTone: 'info',
          },
          {
            id: 'SIMULATION_HEATMAPS',
            label: 'Cascading & What-If Drills',
            description: 'Sankey flows, heatmaps & impact sim',
            icon: GitBranch,
            badgeText: 'DRILLS',
            badgeTone: 'info',
          },
          {
            id: 'ALERTS_HARDWARE',
            label: 'Alerting, TEE & Audit Rules',
            description: 'Thresholds, TEE PCR & violation logs',
            icon: BellRing,
            badgeText: `${gsriConfig.sensitivityProfile}`,
            badgeTone: 'warn',
          },
        ] as WorkspaceTabItem<'CONTAINMENT' | 'THREAT_FORECAST' | 'SIMULATION_HEATMAPS' | 'ALERTS_HARDWARE'>[]}
        activeTab={activeTelemetryTab}
        onSelectTab={setActiveTelemetryTab}
        ariaLabel="Systemic Risk Telemetry Workspaces"
      />

      {/* TAB 1: LIVE CONTAINMENT & REMEDIATION */}
      {activeTelemetryTab === 'CONTAINMENT' && (
        <div className="space-y-6">
          <SsysPulsatingStatusIndicator
            sSysValue={effectiveSsys}
            onOverrideSsys={setSsysSeverityOverride}
            overrideActive={ssysSeverityOverride !== null}
          />

          <AutomatedCircuitBreakerController
            liveSsys={effectiveSsys}
            liveGsri={simActive ? 0.01 : telemetry.g_sri}
            liveDeltaDrift={simActive ? 0.0 : telemetry.delta_drift}
            ssysCriticalLimit={gsriConfig.sSysCriticalThreshold}
            gsriCriticalLimit={gsriConfig.criticalThreshold}
            isolationSlaMs={gsriConfig.circuitBreakerLatencyMs}
          />

          <GuidedIncidentRemediationPanel />

          <SystemDiagnosticsWidget />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className={`bg-slate-900 border-2 rounded-xl p-6 flex flex-col transition-all duration-500 ${simActive ? 'border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.2)]' : 'border-slate-800'}`}>
              <h2 className={`font-mono text-sm uppercase mb-4 flex items-center gap-2 ${simActive ? 'text-red-400' : 'text-slate-400'}`}>
                <ShieldAlert className="w-4 h-4" /> Containment Sim
              </h2>
              <div className="flex-1 flex flex-col items-center justify-center space-y-6">
                <button
                  onClick={toggleSim}
                  className={`w-32 h-32 rounded-full border-4 flex items-center justify-center transition-all duration-300 ${
                    simActive
                      ? 'border-red-500 bg-red-950/40 text-red-400 shadow-[0_0_30px_rgba(239,68,68,0.4)] scale-95'
                      : 'border-slate-700 bg-slate-800 text-slate-400 hover:border-cyan-500 hover:text-cyan-400'
                  }`}
                >
                  <Power className="w-12 h-12" />
                </button>
                <div className="text-center">
                  <div className={`font-bold tracking-widest transition-colors ${simActive ? 'text-red-400' : 'text-slate-300'}`}>
                    {simActive ? 'ISOLATION ACTIVE' : 'SYSTEM NOMINAL'}
                  </div>
                  <div className="text-xs text-slate-500 font-mono mt-2">
                    Toggle to simulate OmegaActual containment.
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-2">
                <div className="flex justify-between text-xs font-mono text-slate-500 mb-2">
                  <span className="flex items-center gap-1"><Cpu className="w-3 h-3" /> AGI/ASI Nodes</span>
                  <span>Activity %</span>
                </div>
                {nodeActivity.map((act, i) => (
                  <div key={i} className="h-2 w-full bg-slate-950 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${act > 80 ? 'bg-emerald-500' : act > 30 ? 'bg-amber-500' : 'bg-red-500'}`}
                      style={{ width: `${act}%` }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 max-h-64 overflow-y-auto">
                <h3 className="text-xs font-mono text-slate-500 uppercase mb-3 sticky top-0 bg-slate-900 pt-1 pb-2 border-b border-slate-800">Event Logs</h3>
                <div className="space-y-3">
                  {containmentLogs.map((log, i) => (
                    <div key={i} className="text-[10px] font-mono border-l-2 border-slate-700 pl-2">
                      <span className="text-slate-500">{new Date(log.time).toLocaleTimeString()}</span>
                      <span className={`ml-2 px-1 rounded ${log.type === 'AUTO' ? 'bg-amber-950/50 text-amber-500' : 'bg-cyan-950/50 text-cyan-500'}`}>{log.type}</span>
                      <div className="text-slate-300 mt-1">{log.message}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                <h3 className="text-xs font-mono text-cyan-400 uppercase mb-2 flex items-center gap-2">
                  <Settings className="w-3.5 h-3.5" /> Audible Alerting Active
                </h3>
                <p className="text-[11px] font-mono text-slate-400">
                  Web Speech API synthesized announcements armed for p(doom) &gt; {(pdoomThreshold * 100).toFixed(2)}% and S_sys &ge; {speechThreshold.toFixed(2)}. Configure speech in Alerting &amp; Rules tab.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: THREAT MATRIX & FORECASTING */}
      {activeTelemetryTab === 'THREAT_FORECAST' && (
        <div className="space-y-6">
          <RealTimeThreatMatrix
            telemetry={{
              s_sys: effectiveSsys,
              g_sri: simActive ? 0.01 : telemetry.g_sri,
              c_sri: simActive ? 0.999 : telemetry.c_sri,
              ccr_i: simActive ? 0.0 : telemetry.ccr_i,
              a_sri: simActive ? 0.01 : telemetry.a_sri,
              p_sri: simActive ? 0.005 : telemetry.p_sri,
              p_doom_2026: simActive ? 0.001 : telemetry.p_doom_2026,
              delta_drift: simActive ? 0.0 : telemetry.delta_drift,
            }}
            driftWarningLimit={gsriConfig.deltaDriftThreshold ?? 0.05}
            gsriWarningLimit={gsriConfig.warningThreshold}
          />

          <SystemicRiskVisualization />

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 transition-all duration-300 hover:border-slate-700">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <h2 className="text-cyan-400 font-mono text-sm uppercase flex items-center gap-2">
                <ActivitySquare className="w-4 h-4" /> Historical p(doom) Volatility Heatmap
              </h2>
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[11px] font-mono">
                {(['15m', '1h', '6h', 'ALL'] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setTimeframe(tf)}
                    className={`px-2.5 py-1 rounded transition-colors ${
                      timeframe === tf
                        ? 'bg-cyan-900/60 text-cyan-300 border border-cyan-700/60'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 w-full">
              <D3RiskHeatmap
                data={
                  timeframe === '15m' ? history.slice(-15) :
                  timeframe === '1h' ? history.slice(-60) :
                  history
                }
                height={256}
              />
            </div>

            <div className="mt-4 p-3 bg-slate-950 border border-amber-900/40 rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs font-mono">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping shrink-0" />
                <div>
                  <span className="text-amber-400 font-bold">ANOMALY SPIKE AT T-15m:</span>{' '}
                  <span className="text-slate-300">p(doom) surged to 0.180 (Threshold 0.150 breached)</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {spikeQuarantined ? (
                  <span className="text-emerald-400 border border-emerald-800/60 bg-emerald-950/40 px-2.5 py-1 rounded text-[10px]">
                    ✓ SUB-MESH QUARANTINED
                  </span>
                ) : (
                  <button
                    onClick={() => setSpikeQuarantined(true)}
                    className="bg-amber-950/40 hover:bg-amber-900/60 text-amber-300 border border-amber-800/60 px-2.5 py-1 rounded text-[10px] transition-colors"
                  >
                    QUARANTINE ANOMALY POD
                  </button>
                )}
              </div>
            </div>
          </div>

          <div
            onClick={() => setSelectedPrimaryDrilldown('Historical 30-Day Risk Trend Chart')}
            className="cursor-pointer"
            title="Click to drill down into granular C-SRI and CGR-I metric breakdowns"
          >
            <HistoricalRiskTrendChart />
          </div>

          <div
            data-testid="primary-csri-chart-card"
            onClick={() => setSelectedPrimaryDrilldown('30-Day C-SRI Fluctuation Chart')}
            className={`bg-slate-900 border rounded-xl p-6 transition-all duration-300 cursor-pointer ${
              selectedPrimaryDrilldown === '30-Day C-SRI Fluctuation Chart'
                ? 'border-cyan-400 ring-1 ring-cyan-400/50'
                : 'border-slate-800 hover:border-cyan-600/60'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-cyan-400 font-mono text-sm uppercase flex items-center gap-2">
                <ActivitySquare className="w-4 h-4" /> 30-Day C-SRI (Containment Efficacy)
              </h2>
              <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950/70 px-2 py-0.5 rounded border border-cyan-700/60">
                Click Chart for C-SRI / CGR-I Drill-Down
              </span>
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyCSRI} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCsri" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} fontFamily="monospace" tickFormatter={(v) => `Day ${v}`} />
                  <YAxis stroke="#64748b" fontSize={10} fontFamily="monospace" />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} itemStyle={{ fontFamily: 'monospace' }} />
                  <Area type="monotone" dataKey="value" stroke="#10b981" fillOpacity={1} fill="url(#colorCsri)" animationDuration={1000} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <SsysDriftRegressionChart currentSsys={simActive ? 0.05 : telemetry.s_sys} />
          <GSRIPredictiveModel />
          <AgiThreatIntelBotPanel />
          <GlobalThreatVectorHeatmap
            liveGsri={simActive ? 0.01 : telemetry.g_sri}
            liveSsys={effectiveSsys}
            liveDeltaDrift={simActive ? 0.0 : telemetry.delta_drift}
          />
          <AttackVectorAnomalyTimelineD3 />
          <CrossDomainVulnerabilityMatrix />
          <AgiAsiContainmentRiskMatrix />
          <ContainmentRiskMap />
        </div>
      )}

      {/* TAB 3: CASCADING & WHAT-IF DRILLS */}
      {activeTelemetryTab === 'SIMULATION_HEATMAPS' && (
        <div className="space-y-6">
          <MonteCarloStressTestDashboard />
          <CsriCgriDrilldownPanel
            selectedPrimaryChart={selectedPrimaryDrilldown}
            onSelectPrimaryChart={setSelectedPrimaryDrilldown}
            liveCsri={simActive ? 0.08 : telemetry.c_sri}
            liveCgri={0.142}
          />
          <SystemicRiskWhatIfModeler
            initialSsys={effectiveSsys}
            onProjectedSsysChange={(projected) => setSsysSeverityOverride(projected)}
          />
          <SystemicImpactSimulator />
          <CascadingRiskSankey />
          <RiskCorrelationMatrix />
          <AgiAsiSimulationFramework />
          <DevSecOpsAgiRiskVisualization />
          <AgiContainmentMethodologyPanel
            liveOverrides={{
              S_sys: simActive ? 0.05 : telemetry.s_sys,
              'G-SRI': simActive ? 0.01 : telemetry.g_sri,
              'C-SRI': simActive ? 0.999 : telemetry.c_sri,
              'A-SRI': simActive ? 0.01 : telemetry.a_sri,
              'P-SRI': simActive ? 0.005 : telemetry.p_sri,
              'CCR-I': simActive ? 0.0 : telemetry.ccr_i,
              'Δ_drift': simActive ? 0.0 : telemetry.delta_drift,
              'p(doom)_kernel': simActive ? 0.00001 : telemetry.p_doom_2026,
            }}
          />
          <D3JurisdictionPQCHeatmap pdoomThreshold={pdoomThreshold} />
          <GridSystemicRiskHeatmap />
          <D3ControlDomainRiskHeatmap />
        </div>
      )}

      {/* TAB 4: ALERTING, TEE & AUDIT RULES */}
      {activeTelemetryTab === 'ALERTS_HARDWARE' && (
        <div className="space-y-6">
          <CustomThresholdConfigPanel
            currentMetrics={{
              s_sys: effectiveSsys,
              c_sri: simActive ? 0.999 : telemetry.c_sri,
              g_sri: simActive ? 0.010 : telemetry.g_sri,
              p_doom: simActive ? 0.00001 : telemetry.p_doom_2026,
              delta_drift: simActive ? 0.000 : telemetry.delta_drift,
              ccr_i: simActive ? 1.000 : telemetry.ccr_i,
            }}
          />
          <GSRIAutomatedAlertEngine
            currentGsri={simActive ? 0.01 : telemetry.g_sri}
            thresholdConfig={gsriConfig}
            onOpenThresholdConfig={() => setShowGsriConfigModal(true)}
          />
          <ThresholdAlertManager />
          <AutomatedTrendAnalysisCard
            liveTelemetry={{
              s_sys: simActive ? 0.050 : telemetry.s_sys,
              g_sri: simActive ? 0.010 : telemetry.g_sri,
              delta_drift: telemetry.delta_drift,
              p_doom_2026: simActive ? 0.001 : telemetry.p_doom_2026,
            }}
          />
          <AutomatedRegulatoryAlerting />
          <AIDriftDetection />
          <EscalationProtocolManager />
          <HardwareIntegrityPanel />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <h2 className="text-cyan-400 font-mono text-sm uppercase mb-4 flex items-center gap-2">
                <ActivitySquare className="w-4 h-4" /> Global Sub-Indices
              </h2>
              <div className="grid grid-cols-1 gap-4 font-mono text-sm">
                <div
                  onClick={() => setDrilldownModalData({
                    metricKey: 'a_sri',
                    name: 'A-SRI (Alignment Risk Index)',
                    currentValue: simActive ? 0.010 : telemetry.a_sri,
                    unit: 'index',
                    baseline: 0.050,
                    warningLimit: 0.200,
                    criticalLimit: 0.500,
                    domain: 'GIEN Domain 03 - Agent Goal Stability & Value Alignment',
                    description: 'Measures multi-agent deviation from constitutional invariants, RLHF stability bounds, and ethical reward-model alignment.',
                  })}
                  className="flex justify-between border-b border-slate-800 pb-2 cursor-pointer hover:bg-slate-800/50 p-2 rounded transition-colors group"
                >
                  <span className="text-slate-400 group-hover:text-cyan-400 flex items-center gap-1.5">
                    Alignment Risk (A-SRI) <span className="text-[10px] text-cyan-500/70 opacity-0 group-hover:opacity-100 transition-opacity">Drill-Down →</span>
                  </span>
                  <span className="text-slate-100 font-bold transition-all">{simActive ? '0.010' : telemetry.a_sri.toFixed(3)}</span>
                </div>
                <div
                  onClick={() => setDrilldownModalData({
                    metricKey: 'p_sri',
                    name: 'P-SRI (Proliferation Risk Index)',
                    currentValue: simActive ? 0.005 : telemetry.p_sri,
                    unit: 'index',
                    baseline: 0.020,
                    warningLimit: 0.150,
                    criticalLimit: 0.400,
                    domain: 'GIEN Domain 04 - Weights Exfiltration & Model Proliferation',
                    description: 'Evaluates unauthorized cross-enclave model weight leakage, unverified fine-tuning events, and side-channel exfiltration indicators.',
                  })}
                  className="flex justify-between border-b border-slate-800 pb-2 cursor-pointer hover:bg-slate-800/50 p-2 rounded transition-colors group"
                >
                  <span className="text-slate-400 group-hover:text-cyan-400 flex items-center gap-1.5">
                    Proliferation Risk (P-SRI) <span className="text-[10px] text-cyan-500/70 opacity-0 group-hover:opacity-100 transition-opacity">Drill-Down →</span>
                  </span>
                  <span className="text-slate-100 font-bold transition-all">{simActive ? '0.005' : telemetry.p_sri.toFixed(3)}</span>
                </div>
                <div
                  onClick={() => setDrilldownModalData({
                    metricKey: 'ccr_i',
                    name: 'CCR-I (Compute Concentration Risk Index)',
                    currentValue: simActive ? 0.000 : telemetry.ccr_i,
                    unit: 'index',
                    baseline: 0.100,
                    warningLimit: 0.350,
                    criticalLimit: 0.700,
                    domain: 'GIEN Domain 06 - Planetary Compute Topology & Quorum Invariants',
                    description: 'Tracks single-point-of-failure clusters and GPU/TPU accelerator clustering across sovereign cloud availability zones.',
                  })}
                  className="flex justify-between border-b border-slate-800 pb-2 cursor-pointer hover:bg-slate-800/50 p-2 rounded transition-colors group"
                >
                  <span className="text-slate-400 group-hover:text-cyan-400 flex items-center gap-1.5">
                    Compute Concentration (CCR-I) <span className="text-[10px] text-cyan-500/70 opacity-0 group-hover:opacity-100 transition-opacity">Drill-Down →</span>
                  </span>
                  <span className="text-slate-100 font-bold transition-all">{simActive ? '0.000' : telemetry.ccr_i.toFixed(3)}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 border-l-4 border-l-cyan-500">
              <h2 className="text-slate-100 font-semibold mb-4">Risk Velocity (24h)</h2>
              <p className="text-slate-400 text-sm leading-relaxed mb-4 transition-all">
                {simActive
                  ? 'EMERGENCY OVERRIDE: Physical node isolation enacted. Drift values forced to zero. Network segmentation 100%.'
                  : 'Telemetry indicates a real-time tracking of S_sys (Δ +0.003), primarily driven by liquidity shocks simulated in DRILL-042 and minor degradations in Zero-Trust Attestation.'}
              </p>
              <div className="flex items-center gap-4 text-xs font-mono">
                <span
                  onClick={() => setDrilldownModalData({
                    metricKey: 'delta_drift',
                    name: 'Δ_drift (Constitutional Invariant Drift Velocity)',
                    currentValue: simActive ? 0.000 : telemetry.delta_drift,
                    unit: 'Δ/hr',
                    baseline: 0.001,
                    warningLimit: 0.010,
                    criticalLimit: 0.050,
                    domain: 'GIEN Domain 07 - Semantic Telemetry & Drift Velocity',
                    description: 'Measures continuous semantic and behavioral drift from constitutional baseline guidelines across all active model enclaves.',
                  })}
                  className="bg-slate-800 text-cyan-400 px-2 py-1 rounded transition-all cursor-pointer hover:bg-slate-700"
                >
                  Δ_drift: {simActive ? '+0.000' : `+${telemetry.delta_drift.toFixed(3)}`} ↗
                </span>
                <span className="bg-slate-800 text-cyan-400 px-2 py-1 rounded transition-all">Δ_prop: {simActive ? '+0.000' : `+${telemetry.delta_prop.toFixed(3)}`}</span>
              </div>
            </div>
          </div>

          <VoiceAnnouncementConfig
            currentPdoom={simActive ? 0.00001 : telemetry.p_doom_2026}
            currentSsys={simActive ? 0.050 : telemetry.s_sys}
            pdoomThreshold={pdoomThreshold}
            setPdoomThreshold={setPdoomThreshold}
            sSysThreshold={speechThreshold}
            setSSysThreshold={setSpeechThreshold}
            isBreach={isBreach}
          />
          <GsriViolationHistoryLog />
        </div>
      )}

      {/* METRIC DATA DRILLDOWN MODAL (HISTORICAL TRENDS, ENCLAVE LOGS, AUDIT TRAIL) */}
      <MetricDataDrilldownModal
        data={drilldownModalData}
        onClose={() => setDrilldownModalData(null)}
      />

      {/* G-SRI VIOLATION THRESHOLD & SENSITIVITY CONFIGURATION MODAL */}
      <GSRIThresholdConfigModal
        isOpen={showGsriConfigModal}
        onClose={() => setShowGsriConfigModal(false)}
        currentGSRI={simActive ? 0.01 : telemetry.g_sri}
        config={gsriConfig}
        onSave={(nextConfig) => {
          setGsriConfig(nextConfig);
          try {
            localStorage.setItem(GSRI_CONFIG_STORAGE_KEY, JSON.stringify(nextConfig));
          } catch {
            // ignore storage errors
          }
          window.dispatchEvent(
            new CustomEvent(THRESHOLD_CONFIG_UPDATED_EVENT, { detail: nextConfig })
          );
          showToast(
            `Thresholds & Circuit Breakers updated: G-SRI >= ${nextConfig.warningThreshold.toFixed(2)}/${nextConfig.criticalThreshold.toFixed(2)}, SCRAM ${nextConfig.circuitBreakerLatencyMs ?? 48}ms (${nextConfig.sensitivityProfile}).`,
            {
              title: 'Thresholds & Circuit Breakers Applied',
              variant: 'SUCCESS',
            }
          );
        }}
      />
    </div>
  );
};

const RiskCard = ({ title, value, threshold, isPercent, sSysSeverityValue = 0.284, isSelected, onClick }: any) => {
  const isHigh = value > threshold;
  const severityMeta = getSsysSeverityMeta(sSysSeverityValue);
  return (
    <div
      onClick={onClick}
      className={`bg-slate-900 border rounded-xl p-5 transition-all duration-500 transform hover:scale-[1.02] cursor-pointer ${
        isSelected
          ? 'border-cyan-400 ring-1 ring-cyan-400/50'
          : isHigh
          ? 'border-amber-500/50'
          : 'border-slate-800 hover:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="text-slate-400 text-xs font-mono">{title}</div>
        {/* Subtle pulsating status indicator coupled to real-time S_sys severity */}
        <span className="relative flex h-3 w-3" title={`S_sys Pulse (${severityMeta.tier})`}>
          <span
            style={{ animationDuration: severityMeta.pulseDurationSec }}
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${severityMeta.dotColorClass}`}
          />
          <span
            className={`relative inline-flex rounded-full h-3 w-3 ${severityMeta.dotColorClass}`}
          />
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span key={value} className={`text-3xl font-bold font-mono transition-all animate-in slide-in-from-bottom-2 ${isHigh ? 'text-amber-400' : 'text-slate-100'}`}>
          {isPercent ? `${(value * 100).toFixed(2)}%` : value.toFixed(3)}
        </span>
        {isHigh ? <ArrowUpRight className="w-4 h-4 text-amber-500" /> : <ArrowDownRight className="w-4 h-4 text-emerald-500" />}
      </div>
      <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
        <span>Ceiling: {isPercent ? `${(threshold * 100).toFixed(1)}%` : threshold.toFixed(3)}</span>
        <span className="text-cyan-400">Drill-Down →</span>
      </div>
    </div>
  );
};
