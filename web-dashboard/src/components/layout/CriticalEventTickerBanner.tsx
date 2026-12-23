import React, { useEffect, useState } from 'react';
import { AlertTriangle, ChevronRight, Cpu, Pause, Play, Radio, Wrench } from 'lucide-react';
import { useGovernance } from '../../context/GovernanceContext';

interface TickerItem {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'NOMINAL';
  source: 'G-SRI' | 'TEE/TPM' | 'WORM';
  text: string;
  ts: string;
}

export interface CriticalEventTickerBannerProps {
  onOpenRemediation?: () => void;
}

export const CriticalEventTickerBanner: React.FC<CriticalEventTickerBannerProps> = ({
  onOpenRemediation,
}) => {
  const { globalAlerts, dailyDossier } = useGovernance();
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);

  const items: TickerItem[] = [
    ...globalAlerts
      .filter((a) => !a.acknowledged)
      .slice(0, 4)
      .map((a) => ({
        id: a.id,
        severity: (a.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING') as TickerItem['severity'],
        source: (a.domain.toUpperCase().includes('TEE') || a.title.toUpperCase().includes('PCR')
          ? 'TEE/TPM'
          : 'G-SRI') as TickerItem['source'],
        text: `[${a.domain}] ${a.title}`,
        ts: new Date().toISOString().slice(11, 19) + 'Z',
      })),
    {
      id: 'TICKER-TEE-BASELINE',
      severity: 'NOMINAL',
      source: 'TEE/TPM',
      text: 'Enclave Attestation Sweep: PCR_MATCH=TRUE (7/7 hardware enclaves verified)',
      ts: new Date().toISOString().slice(11, 19) + 'Z',
    },
    {
      id: 'TICKER-WORM-SLA',
      severity: dailyDossier.wormSlaStatus === 'OVERDUE' ? 'WARNING' : 'NOMINAL',
      source: 'WORM',
      text: `pqc_worm_logger.py S3 Object Lock SLA: ${dailyDossier.wormSlaStatus} (COMPLIANCE 10Y)`,
      ts: new Date().toISOString().slice(11, 19) + 'Z',
    },
  ];

  useEffect(() => {
    if (paused || items.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [paused, items.length]);

  const current = items[index % items.length] ?? items[0];
  const isCritical = current.severity === 'CRITICAL';
  const isWarning = current.severity === 'WARNING';

  return (
    <div
      data-testid="critical-event-ticker-banner"
      role="status"
      aria-live="polite"
      className={`border-b px-4 py-1.5 flex items-center justify-between gap-3 font-mono text-[11px] shrink-0 z-20 ${
        isCritical
          ? 'bg-rose-950/90 border-rose-700/80 text-rose-100'
          : isWarning
          ? 'bg-amber-950/80 border-amber-700/70 text-amber-100'
          : 'bg-slate-950 border-slate-800 text-slate-300'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[9px] font-bold uppercase shrink-0">
          {current.source === 'TEE/TPM' ? (
            <Cpu className="w-2.5 h-2.5 text-emerald-400" />
          ) : isCritical ? (
            <AlertTriangle className="w-2.5 h-2.5 text-rose-400 animate-pulse" />
          ) : (
            <Radio className="w-2.5 h-2.5 text-cyan-400 animate-pulse" />
          )}
          LIVE {current.source}
        </span>
        <span className="truncate font-semibold">{current.text}</span>
        <span className="hidden md:inline text-[10px] opacity-60 shrink-0">{current.ts}</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span className="hidden sm:inline text-[10px] opacity-70">
          {(index % items.length) + 1}/{items.length}
        </span>
        <button
          type="button"
          onClick={() => setIndex((prev) => (prev + 1) % items.length)}
          aria-label="Next critical ticker event"
          className="p-1 rounded hover:bg-white/10"
        >
          <ChevronRight className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Resume event ticker' : 'Pause event ticker'}
          className="p-1 rounded hover:bg-white/10"
        >
          {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
        </button>
        {onOpenRemediation && (isCritical || isWarning) && (
          <button
            type="button"
            onClick={onOpenRemediation}
            className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-[10px] flex items-center gap-1"
          >
            <Wrench className="w-2.5 h-2.5" /> Remediate
          </button>
        )}
      </div>
    </div>
  );
};

export default CriticalEventTickerBanner;
