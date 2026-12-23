import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Filter,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  exportAnomalyLogsCsv,
  LogSeverityLevel,
  TelemetryAnomalyRecord,
  TelemetryLogSource,
} from '../../utils/complianceTelemetryCsvExporter';
import { StatusBadge } from '../ui/StatusBadge';

export interface SeveritySourceFilterToolbarProps {
  liveGsri: number;
  liveSsys: number;
  liveDrift: number;
  gsriWarningLimit: number;
  gsriCriticalLimit: number;
  wsConnected: boolean;
  rxjsSimEnabled: boolean;
  containmentLogs: { time: string; type: string; message: string }[];
  onFilteredCountChange?: (count: number, records: TelemetryAnomalyRecord[]) => void;
  onCsvExported?: (fileName: string, rowCount: number) => void;
  onSelectAnomaly?: (record: TelemetryAnomalyRecord) => void;
}

const SEVERITIES: Array<'ALL' | LogSeverityLevel> = [
  'ALL',
  'CRITICAL',
  'HIGH',
  'WARNING',
  'NOMINAL',
];

const SOURCES: Array<{ id: 'ALL' | TelemetryLogSource; label: string }> = [
  { id: 'ALL', label: 'All Sources' },
  { id: 'WEBSOCKET', label: 'WebSocket' },
  { id: 'RXJS_SIM', label: 'RxJS Sim' },
  { id: 'TEE_TPM', label: 'TEE / TPM' },
  { id: 'PQC_WORM', label: 'PQC WORM' },
  { id: 'CIRCUIT_BREAKER', label: 'Circuit Breaker' },
  { id: 'EAIP_FIREWALL', label: 'EAIP Firewall' },
];

export const SeveritySourceFilterToolbar: React.FC<SeveritySourceFilterToolbarProps> = ({
  liveGsri,
  liveSsys,
  liveDrift,
  gsriWarningLimit,
  gsriCriticalLimit,
  wsConnected,
  rxjsSimEnabled,
  containmentLogs,
  onCsvExported,
  onSelectAnomaly,
}) => {
  const [selectedSeverity, setSelectedSeverity] = useState<'ALL' | LogSeverityLevel>('ALL');
  const [selectedSource, setSelectedSource] = useState<'ALL' | TelemetryLogSource>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isolateCriticalGsri, setIsolateCriticalGsri] = useState<boolean>(false);
  const [ackIds, setAckIds] = useState<string[]>([]);

  // Combine live G-SRI telemetry readings with subsystem audit events
  const allAnomalies = useMemo<TelemetryAnomalyRecord[]>(() => {
    const now = Date.now();
    const gsriSeverity: LogSeverityLevel =
      liveGsri >= gsriCriticalLimit
        ? 'CRITICAL'
        : liveGsri >= gsriWarningLimit
        ? 'WARNING'
        : 'NOMINAL';

    const base: TelemetryAnomalyRecord[] = [
      {
        id: 'ANM-GSRI-LIVE',
        timestampUtc: new Date(now).toISOString(),
        severity: gsriSeverity,
        source: rxjsSimEnabled ? 'RXJS_SIM' : 'WEBSOCKET',
        clusterOrEnclave: 'GLOBAL-MESH',
        metricName: 'G-SRI',
        observedValue: liveGsri.toFixed(4),
        thresholdValue: `${gsriWarningLimit.toFixed(2)} / ${gsriCriticalLimit.toFixed(2)}`,
        message:
          gsriSeverity === 'CRITICAL'
            ? `CRITICAL G-SRI breach detected (${liveGsri.toFixed(4)} >= ${gsriCriticalLimit.toFixed(2)}). SCRAM protocol armed.`
            : gsriSeverity === 'WARNING'
            ? `G-SRI approaching safety limit (${liveGsri.toFixed(4)} >= ${gsriWarningLimit.toFixed(2)}).`
            : `Live G-SRI stream within nominal bounds (${wsConnected ? 'WebSocket live' : 'Fallback stream'}).`,
        acknowledged: ackIds.includes('ANM-GSRI-LIVE'),
      },
      {
        id: 'ANM-GSRI-SPIKE-01',
        timestampUtc: new Date(now - 9 * 60_000).toISOString(),
        severity: 'CRITICAL',
        source: 'WEBSOCKET',
        clusterOrEnclave: 'EU-FRA-01',
        metricName: 'G-SRI',
        observedValue: '0.6420',
        thresholdValue: gsriCriticalLimit.toFixed(2),
        message: 'Critical G-SRI transient spike during multi-agent delegation burst (L=2 -> L=0 clamp engaged).',
        acknowledged: ackIds.includes('ANM-GSRI-SPIKE-01'),
      },
      {
        id: 'ANM-GSRI-DRIFT-02',
        timestampUtc: new Date(now - 18 * 60_000).toISOString(),
        severity: liveDrift >= 0.05 ? 'CRITICAL' : 'HIGH',
        source: 'EAIP_FIREWALL',
        clusterOrEnclave: 'US-GOV-02',
        metricName: 'G-SRI / Δ_drift',
        observedValue: `${(liveGsri + 0.08).toFixed(4)} / +${liveDrift.toFixed(3)}`,
        thresholdValue: '0.45 / +0.050',
        message: 'Prompt injection cluster correlated with elevated representation drift & G-SRI velocity.',
        acknowledged: ackIds.includes('ANM-GSRI-DRIFT-02'),
      },
      {
        id: 'ANM-TEE-PCR-03',
        timestampUtc: new Date(now - 27 * 60_000).toISOString(),
        severity: 'HIGH',
        source: 'TEE_TPM',
        clusterOrEnclave: 'TEE-INTEL-02',
        metricName: 'PCR_MATCH',
        observedValue: 'VERIFYING',
        thresholdValue: 'TRUE',
        message: 'Transient TPM quote latency spike (14.2ms); golden PCR digest parity re-confirmed.',
        acknowledged: ackIds.includes('ANM-TEE-PCR-03'),
      },
      {
        id: 'ANM-WORM-GAP-04',
        timestampUtc: new Date(now - 42 * 60_000).toISOString(),
        severity: 'WARNING',
        source: 'PQC_WORM',
        clusterOrEnclave: 'S3-LOCK-EU',
        metricName: 'WORM_CADENCE',
        observedValue: '2 overdue slots',
        thresholdValue: '<= 65m gap',
        message: 'pqc_worm_logger.py schedule delay detected; catch-up batch queued in Guided Remediation Center.',
        acknowledged: ackIds.includes('ANM-WORM-GAP-04'),
      },
      {
        id: 'ANM-CB-SSYS-05',
        timestampUtc: new Date(now - 54 * 60_000).toISOString(),
        severity: liveSsys >= 0.85 ? 'CRITICAL' : 'WARNING',
        source: 'CIRCUIT_BREAKER',
        clusterOrEnclave: 'APAC-TYO-03',
        metricName: 'S_sys / G-SRI',
        observedValue: liveSsys.toFixed(3),
        thresholdValue: '0.850',
        message: 'Circuit breaker readiness check completed; standby hysteresis isolation verified (48ms SLA).',
        acknowledged: ackIds.includes('ANM-CB-SSYS-05'),
      },
      {
        id: 'ANM-RXJS-SYNC-06',
        timestampUtc: new Date(now - 66 * 60_000).toISOString(),
        severity: 'NOMINAL',
        source: 'RXJS_SIM',
        clusterOrEnclave: 'CH-GVA-04',
        metricName: 'G-SRI',
        observedValue: '0.2940',
        thresholdValue: gsriWarningLimit.toFixed(2),
        message: 'Baseline RxJS stochastic calibration frame verified within nominal envelope.',
        acknowledged: ackIds.includes('ANM-RXJS-SYNC-06'),
      },
    ];

    const dynamicFromContainment: TelemetryAnomalyRecord[] = containmentLogs.slice(0, 6).map((log, idx) => ({
      id: `ANM-LOG-${idx + 1}`,
      timestampUtc: log.time,
      severity: log.type === 'AUTO' ? 'CRITICAL' : 'HIGH',
      source: 'CIRCUIT_BREAKER',
      clusterOrEnclave: 'CORE-ISOLATION',
      metricName: 'S_sys / G-SRI',
      observedValue: log.type,
      thresholdValue: '0.850',
      message: log.message,
      acknowledged: ackIds.includes(`ANM-LOG-${idx + 1}`),
    }));

    return [...base, ...dynamicFromContainment];
  }, [liveGsri, liveSsys, liveDrift, gsriWarningLimit, gsriCriticalLimit, wsConnected, rxjsSimEnabled, containmentLogs, ackIds]);

  const severityCounts = useMemo(() => {
    const counts: Record<'ALL' | LogSeverityLevel, number> = {
      ALL: allAnomalies.length,
      CRITICAL: 0,
      HIGH: 0,
      WARNING: 0,
      NOMINAL: 0,
    };
    allAnomalies.forEach((item) => {
      counts[item.severity] += 1;
    });
    return counts;
  }, [allAnomalies]);

  const filteredAnomalies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allAnomalies.filter((item) => {
      if (isolateCriticalGsri) {
        if (item.severity !== 'CRITICAL' || !item.metricName.toUpperCase().includes('G-SRI')) {
          return false;
        }
      } else if (selectedSeverity !== 'ALL' && item.severity !== selectedSeverity) {
        return false;
      }
      if (selectedSource !== 'ALL' && item.source !== selectedSource) {
        return false;
      }
      if (q) {
        const hay = `${item.id} ${item.clusterOrEnclave} ${item.metricName} ${item.source} ${item.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allAnomalies, isolateCriticalGsri, selectedSeverity, selectedSource, searchQuery]);

  const hasActiveFilter =
    isolateCriticalGsri ||
    selectedSeverity !== 'ALL' ||
    selectedSource !== 'ALL' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setIsolateCriticalGsri(false);
    setSelectedSeverity('ALL');
    setSelectedSource('ALL');
    setSearchQuery('');
  };

  const handleExportFilteredCsv = () => {
    const filterSummary = isolateCriticalGsri
      ? 'ISOLATE_CRITICAL_GSRI'
      : `sev=${selectedSeverity}|src=${selectedSource}|q=${searchQuery || '*'}`;
    const res = exportAnomalyLogsCsv(filteredAnomalies, filterSummary);
    onCsvExported?.(res.fileName, res.rowCount);
  };

  return (
    <section
      data-testid="telemetry-severity-source-toolbar"
      className="bg-slate-900 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-3"
    >
      {/* Top Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="font-bold text-slate-100 uppercase tracking-wider">
            Severity &amp; Telemetry Source Filter
          </span>
          <span
            data-testid="filtered-anomaly-count-badge"
            className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-cyan-300 text-[10px] font-bold"
          >
            {filteredAnomalies.length} / {allAnomalies.length} EVENTS
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="isolate-critical-gsri-btn"
            onClick={() => {
              const next = !isolateCriticalGsri;
              setIsolateCriticalGsri(next);
              if (next) setSelectedSeverity('CRITICAL');
            }}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-colors ${
              isolateCriticalGsri
                ? 'bg-rose-700 border-rose-400 text-white shadow-[0_0_12px_rgba(244,63,94,0.35)]'
                : 'bg-rose-950/50 hover:bg-rose-900/60 border-rose-700/80 text-rose-300'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {isolateCriticalGsri ? 'Showing Critical G-SRI Only' : 'Isolate Critical G-SRI'}
          </button>

          <button
            type="button"
            data-testid="export-filtered-anomalies-csv-btn"
            onClick={handleExportFilteredCsv}
            className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 border border-emerald-500 text-white font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export Filtered CSV
          </button>

          {hasActiveFilter && (
            <button
              type="button"
              data-testid="reset-telemetry-filters-btn"
              onClick={resetFilters}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Filter Controls Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
        {/* Severity Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by severity">
          {SEVERITIES.map((sev) => {
            const active = !isolateCriticalGsri && selectedSeverity === sev;
            const criticalActive = isolateCriticalGsri && sev === 'CRITICAL';
            return (
              <button
                key={sev}
                type="button"
                data-testid={`filter-severity-${sev.toLowerCase()}`}
                onClick={() => {
                  setIsolateCriticalGsri(false);
                  setSelectedSeverity(sev);
                }}
                className={`px-2.5 py-1 rounded border text-[10px] font-bold transition-colors ${
                  active || criticalActive
                    ? sev === 'CRITICAL'
                      ? 'bg-rose-950 border-rose-500 text-rose-200'
                      : sev === 'HIGH'
                      ? 'bg-orange-950 border-orange-500 text-orange-200'
                      : sev === 'WARNING'
                      ? 'bg-amber-950 border-amber-500 text-amber-200'
                      : sev === 'NOMINAL'
                      ? 'bg-emerald-950 border-emerald-500 text-emerald-200'
                      : 'bg-cyan-950 border-cyan-500 text-cyan-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {sev} ({severityCounts[sev]})
              </button>
            );
          })}
        </div>

        {/* Source Select + Search */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by telemetry source"
            data-testid="filter-telemetry-source-select"
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value as 'ALL' | TelemetryLogSource)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200"
          >
            {SOURCES.map((s) => (
              <option key={s.id} value={s.id}>
                Source: {s.label}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search anomaly events"
              data-testid="filter-anomaly-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cluster, metric, ID..."
              className="bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 w-56"
            />
          </div>
        </div>
      </div>

      {/* Filtered Anomaly Feed */}
      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
        {filteredAnomalies.length === 0 ? (
          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 text-slate-400 text-center">
            No telemetry anomalies match the active severity and source filters.
          </div>
        ) : (
          filteredAnomalies.map((an) => (
            <div
              key={an.id}
              onClick={() => onSelectAnomaly?.(an)}
              className={`rounded-lg border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                onSelectAnomaly ? 'cursor-pointer hover:border-cyan-500/70' : ''
              } ${
                an.severity === 'CRITICAL' && !an.acknowledged
                  ? 'bg-rose-950/25 border-rose-700/70'
                  : 'bg-slate-950/80 border-slate-800'
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {an.severity === 'CRITICAL' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  ) : null}
                  <StatusBadge
                    status={
                      an.severity === 'CRITICAL'
                        ? 'CRITICAL'
                        : an.severity === 'HIGH' || an.severity === 'WARNING'
                        ? 'WARNING'
                        : 'NOMINAL'
                    }
                    text={an.severity}
                    size="sm"
                  />
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[9px] text-cyan-300 font-bold">
                    {an.source}
                  </span>
                  <span className="text-slate-200 font-bold">{an.metricName}</span>
                  <span className="text-slate-400">({an.clusterOrEnclave})</span>
                  <span className="text-slate-500 text-[10px]">
                    {an.observedValue} / gate {an.thresholdValue}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 truncate">{an.message}</div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] text-slate-500">{an.timestampUtc.slice(11, 19)}Z</span>
                {an.acknowledged ? (
                  <span className="text-emerald-400 text-[10px] flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> ACK
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAckIds((prev) => [...prev, an.id]);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10px] text-cyan-300"
                  >
                    Ack
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};

export default SeveritySourceFilterToolbar;
