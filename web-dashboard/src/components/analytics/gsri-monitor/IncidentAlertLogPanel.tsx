import React from 'react';
import { Download, FileJson, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import { DataSourceBadge, type DataSourceKind } from './DataSourceBadge';
import type { AlertItem } from './types';

interface IncidentAlertLogPanelProps {
  alerts: AlertItem[];
  dataSource: DataSourceKind;
  onExportCsv: () => void;
  onExportJson: () => void;
  onExportAlertPdf: (alert: AlertItem) => void;
}

export const IncidentAlertLogPanel: React.FC<IncidentAlertLogPanelProps> = ({
  alerts,
  dataSource,
  onExportCsv,
  onExportJson,
  onExportAlertPdf,
}) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <ShieldAlert className="w-4 h-4 text-cyan-400" />
        <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase">
          Historical &amp; Live G-SRI / TEE / WORM Incident Log ({alerts.length})
        </h2>
        <DataSourceBadge source={dataSource} compact />
      </div>

      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
        <button
          type="button"
          data-testid="export-incident-logs-csv"
          onClick={onExportCsv}
          className="px-3 py-1.5 rounded-lg border border-emerald-700/70 bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 font-bold transition-colors flex items-center gap-1.5 min-h-[42px]"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Export Logs CSV
        </button>
        <button
          type="button"
          data-testid="export-incident-logs-json"
          onClick={onExportJson}
          className="px-3 py-1.5 rounded-lg border border-cyan-700/70 bg-cyan-950/40 hover:bg-cyan-900/60 text-cyan-300 font-bold transition-colors flex items-center gap-1.5 min-h-[42px]"
        >
          <FileJson className="w-3.5 h-3.5" />
          Export Logs JSON
        </button>
      </div>
    </div>

    <div className="space-y-3">
      {alerts.map((alt) => (
        <div
          key={alt.alert_id}
          className={`p-4 rounded-lg font-mono text-xs border transition-all ${
            alt.severity === 'CRITICAL'
              ? 'bg-red-950/30 border-red-800/80 text-red-300'
              : 'bg-amber-950/30 border-amber-800/80 text-amber-300'
          }`}
        >
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  alt.severity === 'CRITICAL' ? 'bg-red-900 text-white' : 'bg-amber-900 text-white'
                }`}
              >
                {alt.severity}
              </span>
              <span className="font-bold text-slate-100">{alt.title}</span>
            </div>
            <span className="text-slate-400 text-[10px]">{alt.timestamp}</span>
          </div>

          <div className="bg-slate-950 p-3 rounded border border-slate-800 text-slate-300 text-[11px] space-y-1 mb-2">
            <div className="text-slate-500">Failure Diagnostics:</div>
            <pre className="overflow-x-auto text-cyan-300">{JSON.stringify(alt.details, null, 2)}</pre>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pt-1 text-[11px]">
            <span className="text-emerald-400">
              <strong className="text-slate-400">Remediation:</strong> {alt.recommended_action}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid={`export-alert-pdf-${alt.alert_id}`}
                onClick={() => onExportAlertPdf(alt)}
                className="bg-slate-800 hover:bg-slate-700 text-cyan-300 px-3 py-1.5 rounded border border-slate-700 transition-colors flex items-center gap-1 min-h-[38px]"
              >
                <Download className="w-3 h-3" /> DOSSIER PDF
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);
