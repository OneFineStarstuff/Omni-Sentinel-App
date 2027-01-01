import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface ContainmentMetricsStripProps {
  liveCSri: number;
  liveSSys: number;
  liveDeltaDrift: number;
  livePDoom2026: number;
}

const TickerValue: React.FC<{ valueKey: string; className: string; children: React.ReactNode }> = ({
  valueKey,
  className,
  children,
}) => (
  <div className="relative overflow-hidden h-7 flex items-center">
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={valueKey}
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -12, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        className={`text-lg font-bold block leading-none ${className}`}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  </div>
);

export const ContainmentMetricsStrip: React.FC<ContainmentMetricsStripProps> = React.memo(
  ({ liveCSri, liveSSys, liveDeltaDrift, livePDoom2026 }) => {
    return (
      <div
        data-testid="agi-containment-metrics-strip"
        className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono"
      >
        <div className="bg-slate-900 border border-amber-800/40 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">Contagion Risk (C-SRI)</span>
          <TickerValue valueKey={liveCSri.toFixed(3)} className="text-amber-300 mt-0.5">
            {liveCSri.toFixed(3)}
          </TickerValue>
          <span className="text-[10px] text-slate-500">Gate ≤ 0.800 • S_sys {liveSSys.toFixed(3)}</span>
        </div>
        <div className="bg-slate-900 border border-cyan-800/40 rounded-xl p-3.5 animate-neon-pulse-cyan">
          <span className="text-[10px] text-slate-400 uppercase block">EAIP Delegation Depth</span>
          <TickerValue valueKey="depth-4" className="text-cyan-300 mt-0.5">
            Depth 4 / 5
          </TickerValue>
          <span className="text-[10px] text-slate-500">OPA Max Spawning Ceiling</span>
        </div>
        <div className="bg-slate-900 border border-rose-800/40 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">Cognitive Drift (Δ_drift)</span>
          <TickerValue valueKey={liveDeltaDrift.toFixed(3)} className="text-rose-300 mt-0.5">
            {liveDeltaDrift.toFixed(3)}
          </TickerValue>
          <span className="text-[10px] text-slate-500">StaR-MoE H = 3.412 nats</span>
        </div>
        <div className="bg-slate-900 border border-emerald-800/40 rounded-xl p-3.5 animate-neon-pulse-emerald">
          <span className="text-[10px] text-slate-400 uppercase block">Cgroup SCRAM Latency</span>
          <TickerValue valueKey="scram-31.4" className="text-emerald-300 mt-0.5">
            31.4 ms
          </TickerValue>
          <span className="text-[10px] text-slate-500">Hardware Target ≤ 48 ms</span>
        </div>
        <div className="bg-slate-900 border border-cyan-800/40 rounded-xl p-3.5">
          <span className="text-[10px] text-slate-400 uppercase block">p(doom)_kernel 2026</span>
          <TickerValue valueKey={livePDoom2026.toFixed(4)} className="text-cyan-300 mt-0.5">
            {livePDoom2026.toFixed(4)}%
          </TickerValue>
          <span className="text-[10px] text-slate-500">SCRAM Gate 0.0500%</span>
        </div>
      </div>
    );
  }
);

ContainmentMetricsStrip.displayName = 'ContainmentMetricsStrip';
