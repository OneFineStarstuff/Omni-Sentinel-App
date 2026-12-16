import React from 'react';

export interface StatusBadgeProps {
  status: string;
  text?: string;
  size?: 'sm' | 'md' | 'lg';
  live?: boolean;
  testId?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  text,
  size = 'md',
  live,
  testId,
}) => {
  const normalized = (status || 'NOMINAL').toUpperCase();

  let bg = 'bg-emerald-900/30';
  let textCol = 'text-emerald-400';
  let border = 'border-emerald-800';
  let dotCol = 'bg-emerald-500';
  let pulse = false;

  if (
    normalized === 'GREEN' ||
    normalized === 'NOMINAL' ||
    normalized === 'PASS' ||
    normalized === 'COMPLIANT' ||
    normalized === 'ACTIVE' ||
    normalized === 'STREAMING' ||
    normalized === 'LIVE'
  ) {
    bg = 'bg-emerald-950/60';
    textCol = 'text-emerald-400';
    border = 'border-emerald-700/70';
    dotCol = 'bg-emerald-400';
    pulse = normalized === 'STREAMING' || normalized === 'LIVE';
  } else if (
    normalized === 'AMBER' ||
    normalized === 'DEGRADED' ||
    normalized === 'WARN' ||
    normalized === 'WARNING' ||
    normalized === 'ELEVATED' ||
    normalized === 'PARTIAL' ||
    normalized === 'INITIALIZING'
  ) {
    bg = 'bg-amber-950/60';
    textCol = 'text-amber-400';
    border = 'border-amber-700/70';
    dotCol = 'bg-amber-400';
    pulse = normalized === 'ELEVATED' || normalized === 'AMBER' || normalized === 'WARNING';
  } else if (
    normalized === 'SAFEGUARD' ||
    normalized === 'SAFEGUARD MODE'
  ) {
    bg = 'bg-purple-950/60';
    textCol = 'text-purple-300';
    border = 'border-purple-700/70';
    dotCol = 'bg-purple-400';
    pulse = true;
  } else if (normalized === 'VERIFIED') {
    bg = 'bg-cyan-950/60';
    textCol = 'text-cyan-300';
    border = 'border-cyan-700/70';
    dotCol = 'bg-cyan-400';
  } else if (normalized === 'SEALED') {
    bg = 'bg-violet-950/60';
    textCol = 'text-violet-300';
    border = 'border-violet-700/70';
    dotCol = 'bg-violet-400';
  } else if (normalized === 'PENDING' || normalized === 'PENDING ASSESSMENT' || normalized === 'INFO') {
    bg = 'bg-blue-950/60';
    textCol = 'text-blue-300';
    border = 'border-blue-700/70';
    dotCol = 'bg-blue-400';
  } else if (
    normalized === 'NOT_APPLICABLE' ||
    normalized === 'DORMANT' ||
    normalized === 'STANDBY' ||
    normalized === 'PAUSED'
  ) {
    bg = 'bg-gray-800/70';
    textCol = 'text-gray-400';
    border = 'border-gray-700';
    dotCol = 'bg-gray-500';
  } else {
    bg = 'bg-red-950/60';
    textCol = 'text-red-400';
    border = 'border-red-700/80';
    dotCol = 'bg-red-500';
    pulse = true;
  }

  const shouldPulse = live !== undefined ? live : pulse;

  const szClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-[10px]'
      : size === 'lg'
      ? 'px-4 py-1.5 text-sm'
      : 'px-2.5 py-1 text-xs';

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-1.5 rounded-full border ${bg} ${textCol} ${border} ${szClasses} font-mono font-medium tracking-wide uppercase transition-all duration-300 ${
        shouldPulse ? 'shadow-[0_0_10px_rgba(34,211,238,0.12)]' : ''
      }`}
    >
      {shouldPulse ? (
        <span className="relative flex h-2 w-2 shrink-0">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${dotCol}`}
          />
          <span
            className={`relative inline-flex rounded-full h-2 w-2 animate-pulse-smooth ${dotCol}`}
          />
        </span>
      ) : (
        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotCol}`} />
      )}
      {text || status}
    </span>
  );
};
