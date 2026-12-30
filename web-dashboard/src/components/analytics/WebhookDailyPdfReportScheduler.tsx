import React, { useCallback, useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Calendar, CheckCircle2, FileDown, FileText } from 'lucide-react';
import {
  loadLocalWebhookAuditLogs,
  type WebhookAuditLogEntry,
} from '../../services/firestoreWebhookAuditService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface DailyPdfReportRecord {
  id: string;
  generatedAtUtc: string;
  triggerMode: 'MANUAL' | 'SCHEDULED';
  filename: string;
  recordCount: number;
  avgLatencyMs: number;
  errorRatePct: number;
}

interface DailyPdfScheduleConfig {
  enabled: boolean;
  utcHour: number;
  utcMinute: number;
  includeChannels: boolean;
  includeRecentLogs: boolean;
  lastAutoDateUtc: string | null;
}

const CONFIG_KEY = 'omni_sentinel_daily_pdf_schedule_v1';
const HISTORY_KEY = 'omni_sentinel_daily_pdf_history_v1';

const DEFAULT_CONFIG: DailyPdfScheduleConfig = {
  enabled: false,
  utcHour: 9,
  utcMinute: 0,
  includeChannels: true,
  includeRecentLogs: true,
  lastAutoDateUtc: null,
};

function loadConfig(): DailyPdfScheduleConfig {
  if (typeof localStorage === 'undefined') return DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<DailyPdfScheduleConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function loadHistory(): DailyPdfReportRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DailyPdfReportRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isErrorEntry(e: WebhookAuditLogEntry): boolean {
  const s = e.deliveryStatus.toUpperCase();
  return s.startsWith('FAILED') || s.startsWith('BLOCKED') || s === 'INVALID' || e.httpStatus >= 400;
}

export const WebhookDailyPdfReportScheduler: React.FC = () => {
  const { showToast } = useToast();
  const [config, setConfig] = useState<DailyPdfScheduleConfig>(() => loadConfig());
  const [history, setHistory] = useState<DailyPdfReportRecord[]>(() => loadHistory());

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    } catch {
      // Ignore quota errors
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 15)));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  const generatePdfReport = useCallback(
    (triggerMode: 'MANUAL' | 'SCHEDULED') => {
      const logs = loadLocalWebhookAuditLogs();
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const filename = `OmniSentinel_Daily_Webhook_Audit_${dateStr}_${triggerMode.toLowerCase()}.pdf`;

      const avgLatency =
        logs.length > 0
          ? Math.round(logs.reduce((acc, e) => acc + (Number(e.latencyMs) || 0), 0) / logs.length)
          : 0;
      const errCount = logs.filter(isErrorEntry).length;
      const errRate = logs.length > 0 ? (errCount / logs.length) * 100 : 0;
      const hmacValid = logs.filter((e) => e.hmacVerified).length;
      const hmacRate = logs.length > 0 ? (hmacValid / logs.length) * 100 : 0;

      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42);
      doc.text('Omni-Sentinel Daily Webhook Audit Report', 14, 18);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Generated: ${now.toISOString()} | Mode: ${triggerMode} | Records: ${logs.length}`,
        14,
        25
      );
      doc.setDrawColor(203, 213, 225);
      doc.line(14, 29, 196, 29);

      let y = 38;
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('1. Executive Delivery Metrics Summary', 14, y);
      y += 7;
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      doc.text(`Total Audited Webhook Events: ${logs.length}`, 16, y);
      y += 6;
      doc.text(`Average Delivery Latency: ${avgLatency} ms`, 16, y);
      y += 6;
      doc.text(`Error / Blocked Rate: ${errRate.toFixed(1)}% (${errCount} events)`, 16, y);
      y += 6;
      doc.text(`HMAC Verified Proof Share: ${hmacRate.toFixed(1)}% (${hmacValid} verified)`, 16, y);
      y += 10;

      if (config.includeChannels) {
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text('2. Channel Breakdown', 14, y);
        y += 7;
        doc.setFontSize(10);
        doc.setTextColor(51, 65, 85);
        for (const ch of ['SLACK', 'PAGERDUTY', 'GENERIC', 'LOCAL_HMAC'] as const) {
          const count = logs.filter((e) => e.destinationKind === ch).length;
          doc.text(`${ch}: ${count} events`, 16, y);
          y += 5.5;
        }
        y += 5;
      }

      if (config.includeRecentLogs) {
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text('3. Recent Webhook Audit Entries (Top 12)', 14, y);
        y += 7;
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        if (logs.length === 0) {
          doc.text('No webhook audit events recorded during this reporting period.', 16, y);
          y += 6;
        } else {
          for (const entry of logs.slice(0, 12)) {
            if (y > 275) {
              doc.addPage();
              y = 18;
            }
            const line = `${entry.timestampUtc.slice(0, 19)}Z | ${entry.destinationKind} | ${entry.deliveryId} | ${entry.deliveryStatus} | HTTP ${entry.httpStatus || 0} | ${entry.latencyMs}ms`;
            doc.text(line.slice(0, 115), 16, y);
            y += 5;
          }
        }
      }

      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        'Note: Sensitive headers, API keys, and raw webhook secrets are redacted from all reports.',
        14,
        288
      );

      doc.save(filename);

      const rec: DailyPdfReportRecord = {
        id: `PDF-${Date.now().toString().slice(-6)}`,
        generatedAtUtc: now.toISOString(),
        triggerMode,
        filename,
        recordCount: logs.length,
        avgLatencyMs: avgLatency,
        errorRatePct: errRate,
      };
      setHistory((prev) => [rec, ...prev].slice(0, 15));
      showToast(`Generated daily PDF audit report (${logs.length} records).`, {
        title: triggerMode === 'SCHEDULED' ? 'Scheduled Daily PDF Created' : 'Daily PDF Downloaded',
        variant: 'SUCCESS',
      });
    },
    [config.includeChannels, config.includeRecentLogs, showToast]
  );

  // Check once every 30s whether daily scheduled UTC window has arrived
  useEffect(() => {
    if (!config.enabled) return;
    const id = window.setInterval(() => {
      const now = new Date();
      const todayUtc = now.toISOString().slice(0, 10);
      if (config.lastAutoDateUtc === todayUtc) return;
      if (now.getUTCHours() === config.utcHour && now.getUTCMinutes() === config.utcMinute) {
        setConfig((prev) => ({ ...prev, lastAutoDateUtc: todayUtc }));
        generatePdfReport('SCHEDULED');
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, [config, generatePdfReport]);

  const formattedTime = `${String(config.utcHour).padStart(2, '0')}:${String(config.utcMinute).padStart(2, '0')} UTC`;

  return (
    <section
      data-testid="webhook-daily-pdf-scheduler"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono text-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <FileText className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Scheduled Daily PDF Webhook Audit Report
            </h2>
            <StatusBadge
              status={config.enabled ? 'COMPLIANT' : 'INFO'}
              text={config.enabled ? `AUTO ${formattedTime}` : 'MANUAL ONLY'}
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Automatically compiles and downloads a DevSecOps PDF summary of webhook latency, error rates, channel counts, and audit entries once daily.
          </p>
        </div>

        <button
          type="button"
          data-testid="generate-daily-pdf-now-btn"
          onClick={() => generatePdfReport('MANUAL')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-600/70 text-emerald-200 font-bold flex items-center gap-1.5 shrink-0"
        >
          <FileDown className="w-3.5 h-3.5" /> Generate PDF Now
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-950/70 border border-slate-800 rounded-lg p-3.5 text-[11px]">
        <label className="flex items-center gap-2 cursor-pointer text-slate-200">
          <input
            type="checkbox"
            data-testid="daily-pdf-enable-toggle"
            checked={config.enabled}
            onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
            className="w-4 h-4 accent-emerald-500"
          />
          Enable Daily Automated PDF
        </label>

        <div className="flex items-center gap-2 text-slate-300">
          <Calendar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span>UTC Time:</span>
          <input
            type="time"
            aria-label="Daily PDF report time in UTC"
            value={`${String(config.utcHour).padStart(2, '0')}:${String(config.utcMinute).padStart(2, '0')}`}
            onChange={(e) => {
              const [h, m] = e.target.value.split(':').map(Number);
              if (!Number.isNaN(h) && !Number.isNaN(m)) {
                setConfig((prev) => ({ ...prev, utcHour: h, utcMinute: m }));
              }
            }}
            className="min-h-[32px] bg-slate-900 border border-slate-700 rounded px-2 text-cyan-200"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeChannels}
              onChange={(e) => setConfig((prev) => ({ ...prev, includeChannels: e.target.checked }))}
              className="accent-cyan-500"
            />
            Channels
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeRecentLogs}
              onChange={(e) => setConfig((prev) => ({ ...prev, includeRecentLogs: e.target.checked }))}
              className="accent-cyan-500"
            />
            Recent Logs
          </label>
        </div>
      </div>

      {history.length > 0 && (
        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
          {history.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="bg-slate-950 border border-slate-800 rounded px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]"
            >
              <div className="flex items-center gap-2 text-slate-200 min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{item.filename}</span>
                <span className="text-slate-500">({item.triggerMode})</span>
              </div>
              <span className="text-slate-400">
                {item.recordCount} recs • avg {item.avgLatencyMs}ms • err {item.errorRatePct.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
