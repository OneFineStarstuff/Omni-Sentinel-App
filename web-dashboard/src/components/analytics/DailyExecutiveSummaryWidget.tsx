import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Cpu,
  Download,
  FileCheck2,
  HardDrive,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useGovernance } from '../../context/GovernanceContext';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { exportSignedTagDossierPdf } from '../../utils/signedTagDossierPdf';

export const DailyExecutiveSummaryWidget: React.FC = () => {
  const {
    dailyDossier,
    isFetchingDossier,
    fetchDailyExecutiveDossier,
    role,
    currentPhase,
    evaluationWindow,
    computeMode,
    globalAlerts,
  } = useGovernance();
  const { showToast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const [lastSignedPdf, setLastSignedPdf] = useState<{
    fileName: string;
    sha384: string;
    signature: string;
    timestampUtc: string;
  } | null>(null);

  const handleRefresh = async () => {
    const updated = await fetchDailyExecutiveDossier();
    showToast(
      `Fetched 09:00 UTC dossier (${updated.evaluationWindow}) via ${updated.source}.`,
      {
        title: 'Daily Executive Summary Synced',
        variant: 'SUCCESS',
      }
    );
  };

  const activeAlertsCount = globalAlerts.filter((a) => !a.acknowledged).length;

  const handleDownloadReport = async () => {
    setIsExporting(true);
    try {
      const res = await exportSignedTagDossierPdf({
        dailyDossier,
        role,
        currentPhase,
        evaluationWindow,
        computeMode,
        globalAlerts,
      });

      setLastSignedPdf({
        fileName: res.fileName,
        sha384: res.sha384,
        signature: res.signature,
        timestampUtc: res.exportedAtUtc,
      });

      showToast(
        `Signed regulator-ready PDF dossier exported (${res.fileName}). SHA-384: ${res.sha384.slice(0, 18)}...`,
        {
          title: 'Cryptographically Signed PDF Exported',
          variant: 'SUCCESS',
        }
      );
    } catch (err: any) {
      showToast(`Failed to generate signed dossier PDF: ${err?.message || 'Unknown error'}`, {
        title: 'PDF Export Failed',
        variant: 'CRITICAL',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section
      data-testid="daily-executive-summary-widget"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100 tracking-wide">
              Daily Executive Summary — 09:00 UTC Risk Dossier
            </h2>
            <StatusBadge
              status={dailyDossier.overallPosture}
              size="sm"
              live={true}
            />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-700/60">
              [FICTIONAL GIEN / SIMULATED — PLACEHOLDER VALUES ONLY]
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-400">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              Window: <strong className="text-slate-200">{dailyDossier.evaluationWindow}</strong>
            </span>
            <span>•</span>
            <span>Ref: {dailyDossier.filingRef}</span>
            <span>•</span>
            <span>Stakeholder: {role}</span>
            <span>•</span>
            <span>Mode: {computeMode}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <button
            type="button"
            data-testid="download-daily-dossier-pdf-btn"
            onClick={handleDownloadReport}
            disabled={isExporting}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500 font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? 'SIGNING PDF...' : 'Download Report'}
          </button>

          <button
            type="button"
            data-testid="refresh-daily-executive-summary-btn"
            onClick={handleRefresh}
            disabled={isFetchingDossier}
            className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingDossier ? 'animate-spin' : ''}`} />
            {isFetchingDossier ? 'SYNCING 09:00 UTC...' : 'FETCH 09:00 UTC DOSSIER'}
          </button>

          <Link
            to="/risk-indices"
            className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-300 flex items-center gap-1 transition-colors"
          >
            12-Index Console <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {lastSignedPdf && (
        <div
          data-testid="daily-dossier-signed-pdf-banner"
          className="bg-emerald-950/30 border border-emerald-700/70 rounded-lg px-3.5 py-2.5 font-mono text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-emerald-300"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              <strong>Signed Dossier PDF:</strong> {lastSignedPdf.fileName} • SHA-384:{' '}
              {lastSignedPdf.sha384.slice(0, 22)}... • Sig: {lastSignedPdf.signature.slice(0, 24)}...
            </span>
          </div>
          <span className="text-[10px] opacity-80">{lastSignedPdf.timestampUtc}</span>
        </div>
      )}

      {/* Main 2-Column Layout: Key GIEN-Index Status + Recent Drift Metrics */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Key GIEN-Index Status (7 cols) */}
        <div className="xl:col-span-7 bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Key [FICTIONAL] GIEN-Index Status (09:00 UTC)
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              Source: {dailyDossier.source}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 font-mono">
            {dailyDossier.keyIndices.map((idx) => {
              const formattedVal =
                idx.symbol === 'p(doom)_kernel'
                  ? idx.value.toFixed(6)
                  : idx.value.toFixed(3);
              const formattedThresh =
                idx.symbol === 'p(doom)_kernel'
                  ? idx.threshold.toFixed(5)
                  : idx.threshold.toFixed(2);
              const isBreach = idx.status === 'CRITICAL';
              const isElev = idx.status === 'ELEVATED';

              return (
                <div
                  key={idx.symbol}
                  data-testid={`summary-index-${idx.symbol}`}
                  className={`rounded-lg p-3 border ${
                    isBreach
                      ? 'bg-rose-950/25 border-rose-700/70'
                      : isElev
                      ? 'bg-amber-950/20 border-amber-700/60'
                      : 'bg-slate-900 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">{idx.symbol}</span>
                    <StatusBadge status={idx.status} size="sm" />
                  </div>
                  <div className="text-xl font-bold text-slate-100 mt-1.5">{formattedVal}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate" title={idx.name}>
                    {idx.name}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">
                    Gate: &lt; {formattedThresh}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Drift Metrics & Integrity Strip (5 cols) */}
        <div className="xl:col-span-5 bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-300 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Recent Drift &amp; Stability Metrics
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              {activeAlertsCount} unack global alert(s)
            </span>
          </div>

          <div className="space-y-2.5 font-mono">
            {dailyDossier.driftMetrics.map((dm) => {
              const ratioPct =
                dm.symbol === 'H(R)'
                  ? Math.min(100, Math.round((dm.value / 8.0) * 100))
                  : Math.min(100, Math.round((Math.abs(dm.value) / dm.threshold) * 100));
              const isElev = dm.status === 'ELEVATED' || dm.status === 'CRITICAL';
              return (
                <div
                  key={dm.symbol}
                  className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-100">{dm.symbol}</span>{' '}
                      <span className="text-[11px] text-slate-400">({dm.label})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`font-bold ${isElev ? 'text-amber-300' : 'text-emerald-300'}`}>
                        {dm.value.toFixed(dm.symbol === 'H(R)' ? 2 : 3)} {dm.unit}
                      </span>
                      <StatusBadge status={dm.status} size="sm" />
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isElev ? 'bg-amber-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${Math.max(8, ratioPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Attestation & WORM Quick Status Row */}
          <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
            <div className="rounded-lg bg-emerald-950/30 border border-emerald-800/60 p-2 flex items-center gap-2 text-emerald-300">
              <Cpu className="w-4 h-4 shrink-0" />
              <div>
                <div className="font-bold">
                  TEE {dailyDossier.teePcrVerifiedCount}/{dailyDossier.teePcrTotalNodes}
                </div>
                <div className="text-[10px] opacity-80">PCR_MATCH=TRUE</div>
              </div>
            </div>
            <div
              className={`rounded-lg p-2 border flex items-center gap-2 ${
                dailyDossier.wormSlaStatus === 'COMPLIANT'
                  ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
                  : 'bg-amber-950/30 border-amber-700/70 text-amber-300'
              }`}
            >
              <HardDrive className="w-4 h-4 shrink-0" />
              <div className="min-w-0">
                <div className="font-bold truncate">WORM {dailyDossier.wormSlaStatus}</div>
                <div className="text-[10px] opacity-80 truncate">{dailyDossier.wormLatestBatch}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Highlights Footer */}
      <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 font-mono text-[11px] flex flex-col md:flex-row md:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-300">
          {dailyDossier.highlights.map((note, idx) => (
            <span key={idx} className="flex items-center gap-1.5">
              {idx === 0 ? (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              )}
              {note}
            </span>
          ))}
        </div>
        <span className="text-[10px] text-slate-500 shrink-0">
          Synced: {dailyDossier.fetchedAtUtc}
        </span>
      </div>
    </section>
  );
};
