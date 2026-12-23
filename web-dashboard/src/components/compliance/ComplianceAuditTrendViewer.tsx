import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  History,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../ui/StatusBadge';

interface TrendPoint {
  date: string;
  euAiAct: number;
  dora: number;
  nistRmf: number;
  iso42001: number;
  oscalScore: number;
}

interface AuditHistoryEvent {
  id: string;
  date: string;
  framework: 'EU AI Act' | 'DORA' | 'NIST AI RMF' | 'ISO 42001' | 'OSCAL 1.2.3';
  status: 'PASS' | 'REMEDIATED' | 'WATCH';
  auditor: string;
  finding: string;
  deltaScore: string;
}

const TREND_DATA_30D: TrendPoint[] = [
  { date: '11/24', euAiAct: 94.1, dora: 93.0, nistRmf: 95.2, iso42001: 92.8, oscalScore: 93.6 },
  { date: '12/01', euAiAct: 94.8, dora: 93.9, nistRmf: 96.0, iso42001: 93.7, oscalScore: 94.4 },
  { date: '12/08', euAiAct: 95.6, dora: 94.8, nistRmf: 96.8, iso42001: 94.6, oscalScore: 95.2 },
  { date: '12/15', euAiAct: 96.5, dora: 95.9, nistRmf: 97.4, iso42001: 95.2, oscalScore: 96.0 },
  { date: '12/22', euAiAct: 97.2, dora: 96.5, nistRmf: 98.0, iso42001: 95.8, oscalScore: 96.4 },
];

const TREND_DATA_90D: TrendPoint[] = [
  { date: 'Sep', euAiAct: 89.2, dora: 88.4, nistRmf: 91.0, iso42001: 87.9, oscalScore: 89.0 },
  { date: 'Oct', euAiAct: 91.5, dora: 90.6, nistRmf: 93.1, iso42001: 90.3, oscalScore: 91.4 },
  { date: 'Nov', euAiAct: 94.1, dora: 93.0, nistRmf: 95.2, iso42001: 92.8, oscalScore: 93.6 },
  { date: 'Dec', euAiAct: 97.2, dora: 96.5, nistRmf: 98.0, iso42001: 95.8, oscalScore: 96.4 },
];

const TREND_DATA_1Y: TrendPoint[] = [
  { date: 'Q1 26', euAiAct: 82.0, dora: 80.5, nistRmf: 85.4, iso42001: 79.8, oscalScore: 81.9 },
  { date: 'Q2 26', euAiAct: 86.8, dora: 85.7, nistRmf: 89.1, iso42001: 84.5, oscalScore: 86.5 },
  { date: 'Q3 26', euAiAct: 91.5, dora: 90.6, nistRmf: 93.1, iso42001: 90.3, oscalScore: 91.4 },
  { date: 'Q4 26', euAiAct: 97.2, dora: 96.5, nistRmf: 98.0, iso42001: 95.8, oscalScore: 96.4 },
];

const AUDIT_HISTORY_EVENTS: AuditHistoryEvent[] = [
  { id: 'AUD-2026-1222', date: '2026-12-22', framework: 'OSCAL 1.2.3', status: 'PASS', auditor: 'CI Trust Gate', finding: 'SSP v4.0 validated cleanly with zero schema errors.', deltaScore: '+0.4%' },
  { id: 'AUD-2026-1219', date: '2026-12-19', framework: 'DORA', status: 'PASS', auditor: 'TLPT Assessor', finding: '48ms circuit-breaker isolation verified under drill.', deltaScore: '+0.6%' },
  { id: 'AUD-2026-1215', date: '2026-12-15', framework: 'EU AI Act', status: 'REMEDIATED', auditor: 'Annex IV Bot', finding: 'Added automated SHA-384 seal to Executive Security Brief PDF.', deltaScore: '+0.7%' },
  { id: 'AUD-2026-1210', date: '2026-12-10', framework: 'NIST AI RMF', status: 'PASS', auditor: 'Internal AI Risk', finding: 'PromptArchitect injection lint coverage expanded to 100%.', deltaScore: '+0.6%' },
  { id: 'AUD-2026-1204', date: '2026-12-04', framework: 'ISO 42001', status: 'WATCH', auditor: 'AIMS Review', finding: 'Two overdue pqc_worm_logger.py batch slots flagged for catch-up.', deltaScore: '-0.2%' },
];

export const ComplianceAuditTrendViewer: React.FC = () => {
  const [range, setRange] = useState<'30D' | '90D' | '1Y'>('30D');
  const [frameworkFilter, setFrameworkFilter] = useState<string>('ALL');

  const chartData = range === '30D' ? TREND_DATA_30D : range === '90D' ? TREND_DATA_90D : TREND_DATA_1Y;

  const filteredEvents = useMemo(
    () =>
      AUDIT_HISTORY_EVENTS.filter(
        (ev) => frameworkFilter === 'ALL' || ev.framework === frameworkFilter
      ),
    [frameworkFilter]
  );

  const exportHistoryCsv = () => {
    const header = 'ID,DATE,FRAMEWORK,STATUS,AUDITOR,DELTA,FINDING\r\n';
    const body = filteredEvents
      .map(
        (e) =>
          `"${e.id}","${e.date}","${e.framework}","${e.status}","${e.auditor}","${e.deltaScore}","${e.finding.replace(/"/g, '""')}"`
      )
      .join('\r\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OmniSentinel-Compliance-Audit-History-${range}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section
      data-testid="compliance-audit-trend-viewer"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono text-xs space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
              Compliance Audit History &amp; Trend Report Viewer
            </h2>
            <StatusBadge status="VERIFIED" text="96.4% OSCAL SCORE" size="sm" />
          </div>
          <p className="text-[11px] text-slate-400">
            Tracks multi-framework regulatory alignment progression over time across EU AI Act, DORA, NIST AI RMF, ISO 42001 &amp; OSCAL 1.2.3 — [SIMULATED].
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
            {(['30D', '90D', '1Y'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                  range === r
                    ? 'bg-cyan-900/70 text-cyan-200 border border-cyan-600'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="export-audit-history-csv-btn"
            onClick={exportHistoryCsv}
            className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 border border-emerald-500 text-white font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Trend CSV
          </button>
        </div>
      </div>

      {/* Multi-framework Trend Area Chart */}
      <div className="h-64 w-full bg-slate-950/60 border border-slate-800 rounded-xl p-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="date" stroke="#64748b" fontSize={10} />
            <YAxis domain={[75, 100]} stroke="#64748b" fontSize={10} unit="%" />
            <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 11 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Area type="monotone" dataKey="euAiAct" name="EU AI Act" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.12} strokeWidth={2} />
            <Area type="monotone" dataKey="dora" name="DORA" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={2} />
            <Area type="monotone" dataKey="nistRmf" name="NIST AI RMF" stroke="#a855f7" fill="#a855f7" fillOpacity={0.08} strokeWidth={2} />
            <Area type="monotone" dataKey="iso42001" name="ISO 42001" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.06} strokeWidth={1.8} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Audit History Events Table */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 uppercase">
            <History className="w-3.5 h-3.5 text-cyan-400" /> Historical Audit Events
          </div>
          <select
            aria-label="Filter audit history by framework"
            value={frameworkFilter}
            onChange={(e) => setFrameworkFilter(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-[11px] text-slate-200"
          >
            <option value="ALL">All Frameworks</option>
            <option value="EU AI Act">EU AI Act</option>
            <option value="DORA">DORA</option>
            <option value="NIST AI RMF">NIST AI RMF</option>
            <option value="ISO 42001">ISO 42001</option>
            <option value="OSCAL 1.2.3">OSCAL 1.2.3</option>
          </select>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-slate-950 text-[10px] text-slate-400 uppercase">
              <tr>
                <th className="px-3 py-2">Audit ID / Date</th>
                <th className="px-3 py-2">Framework</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Delta</th>
                <th className="px-3 py-2">Finding Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-800/40">
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="font-bold text-slate-100">{ev.id}</div>
                    <div className="text-[10px] text-slate-500">{ev.date} • {ev.auditor}</div>
                  </td>
                  <td className="px-3 py-2 text-cyan-300 font-semibold whitespace-nowrap">{ev.framework}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 font-bold ${ev.status === 'WATCH' ? 'text-amber-400' : 'text-emerald-400'}`}>
                      <CheckCircle2 className="w-3 h-3" /> {ev.status}
                    </span>
                  </td>
                  <td className={`px-3 py-2 font-bold whitespace-nowrap ${ev.deltaScore.startsWith('-') ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {ev.deltaScore}
                  </td>
                  <td className="px-3 py-2 text-slate-300">{ev.finding}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

export default ComplianceAuditTrendViewer;
