import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Palette,
  Users,
  Bell,
  CheckCircle2,
  Clock,
  Radio,
  FlaskConical,
  AlertTriangle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { VoiceCommander } from '../audio/VoiceCommander';
import { GlobalSearchModal } from '../ui/GlobalSearchModal';
import { GlobalGovSearch } from '../compliance/GlobalGovSearch';
import { GlobalSearch } from './GlobalSearch';
import { useTheme, ThemeMode } from '../../context/ThemeContext';
import {
  useGovernance,
  STAKEHOLDER_ROLES,
  StakeholderRole,
} from '../../context/GovernanceContext';
import { DetailDrawer } from '../gien/GienComponents';
import { StatusBadge } from '../ui/StatusBadge';
import { WebAuthnHeaderBadge } from './WebAuthnHeaderBadge';

const THEME_MODES: ThemeMode[] = ['Dark-Mode', 'Cyberpunk', 'High-Contrast'];

export const TopBar = () => {
  const [time, setTime] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAlertDrawerOpen, setIsAlertDrawerOpen] = useState(false);

  const navigate = useNavigate();
  const { theme, setTheme, cycleTheme, themeClasses } = useTheme();
  const {
    role,
    setRole,
    currentPhase,
    evaluationWindow,
    globalStatus,
    alerts,
    acknowledgeAlert,
    telemetrySourceMode,
    setTelemetrySourceMode,
    liveBackendStatus,
    telemetryFallbackReason,
    refreshTelemetryHealth,
  } = useGovernance();

  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  useEffect(() => {
    const intv = setInterval(() => {
      const now = new Date();
      setTime(now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
    }, 1000);
    return () => clearInterval(intv);
  }, []);

  return (
    <div
      className={`min-h-14 py-1.5 ${themeClasses.headerBg} flex flex-wrap items-center justify-between px-4 lg:px-6 shrink-0 z-30 transition-colors gap-2`}
    >
      {/* Brand + GIEN Phase + Evaluation Window + Global Invariant Status */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div
          className={`flex items-center gap-2 ${themeClasses.accentText} font-bold tracking-widest text-sm lg:text-base cursor-pointer font-mono`}
          onClick={() => navigate('/')}
        >
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>GIEN // OMNI-SENTINEL</span>
        </div>

        <span className="px-2 py-0.5 rounded bg-indigo-950/80 border border-indigo-700/70 text-[10px] font-mono text-indigo-300 font-bold">
          {currentPhase}
        </span>

        <span
          className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-900 border border-gray-800 text-[10px] font-mono text-gray-300"
          title={`Evaluation Window: ${evaluationWindow}`}
        >
          <Clock className="w-3 h-3 text-cyan-400" />
          24h Window → 09:00 UTC
        </span>

        <span className="hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-700/60 text-[10px] font-mono text-emerald-300 font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          {globalStatus}
        </span>
      </div>

      {/* Fuse.js GlobalSearch Component in Layout Navigation Header */}
      <GlobalSearch onOpenCommandPalette={() => setIsSearchOpen(true)} />

      {/* Global Governance Fuse.js Search Modal Trigger */}
      <div className="hidden xl:block">
        <GlobalGovSearch />
      </div>

      {/* Right Controls: Telemetry Mode Toggle, Role Selector, Theme Toggle, Alert Drawer Button, VoiceCommander */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Global Telemetry Source Toggle (Mock vs Live Backend + Auto-Fallback Indicator) */}
        <div
          className="flex items-center gap-1 bg-slate-950/90 border border-slate-700 rounded-full p-0.5 text-[10px] font-mono"
          title={
            telemetryFallbackReason ??
            (telemetrySourceMode === 'LIVE'
              ? 'Polling live backend endpoints with automatic fallback'
              : 'Streaming bundled simulated telemetry')
          }
          data-testid="global-telemetry-mode-toggle"
        >
          <button
            type="button"
            data-testid="telemetry-mode-mock-btn"
            onClick={() => setTelemetrySourceMode('MOCK')}
            className={`px-2 py-1 min-h-[28px] rounded-full transition-all flex items-center gap-1 ${
              telemetrySourceMode === 'MOCK'
                ? 'bg-amber-900/80 text-amber-200 border border-amber-600/80 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FlaskConical className="w-3 h-3 shrink-0" />
            <span>Mock</span>
          </button>
          <button
            type="button"
            data-testid="telemetry-mode-live-btn"
            onClick={() => {
              setTelemetrySourceMode('LIVE');
              void refreshTelemetryHealth();
            }}
            className={`px-2 py-1 min-h-[28px] rounded-full transition-all flex items-center gap-1 ${
              telemetrySourceMode === 'LIVE'
                ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-500/80 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3 h-3 shrink-0" />
            <span>Live</span>
          </button>
          <span
            data-testid="global-telemetry-status-pill"
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
              liveBackendStatus === 'LIVE_API'
                ? 'bg-emerald-950 text-emerald-300'
                : liveBackendStatus === 'DAEMON_SNAPSHOT'
                ? 'bg-cyan-950 text-cyan-300'
                : liveBackendStatus === 'FALLBACK_MOCK'
                ? 'bg-rose-950 text-rose-300'
                : liveBackendStatus === 'CONNECTING'
                ? 'bg-indigo-950 text-indigo-300'
                : 'bg-amber-950/70 text-amber-300'
            }`}
          >
            {liveBackendStatus === 'FALLBACK_MOCK' && (
              <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
            )}
            <span className={liveBackendStatus === 'CONNECTING' ? 'animate-pulse' : ''}>
              {liveBackendStatus === 'LIVE_API'
                ? 'LIVE OK'
                : liveBackendStatus === 'DAEMON_SNAPSHOT'
                ? 'SNAPSHOT'
                : liveBackendStatus === 'FALLBACK_MOCK'
                ? 'FALLBACK'
                : liveBackendStatus === 'CONNECTING'
                ? 'PROBING'
                : 'SIM'}
            </span>
          </span>
        </div>

        {/* Real-time WebAuthn Authenticator Status & Session TTL Countdown */}
        <WebAuthnHeaderBadge />

        {/* Role-Based Access Selector (4 Stakeholder Views) */}
        <div className="flex items-center bg-slate-950/90 border border-indigo-700/70 rounded-lg px-2 py-1 text-[11px] font-mono">
          <Users className="w-3.5 h-3.5 text-indigo-400 mr-1.5 shrink-0" />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as StakeholderRole)}
            aria-label="Stakeholder Role Selector"
            className="bg-transparent text-indigo-200 font-semibold focus:outline-none text-[11px] cursor-pointer"
          >
            {STAKEHOLDER_ROLES.map((r) => (
              <option key={r} value={r} className="bg-slate-900 text-slate-100">
                {r}
              </option>
            ))}
          </select>
        </div>

        {/* Global Theme Context Toggle ('Dark-Mode' | 'Cyberpunk' | 'High-Contrast') */}
        <div
          className="hidden md:flex items-center gap-1 bg-slate-950/90 border border-slate-700 rounded-full p-1 text-[11px] font-mono"
          title="Global Theme Selector (Persisted across all pages)"
        >
          <button
            type="button"
            onClick={cycleTheme}
            className="flex items-center gap-1 px-1.5 py-0.5 text-cyan-400 hover:text-cyan-300"
            title="Cycle Global Theme"
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
          {THEME_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTheme(mode)}
              className={`px-2 py-0.5 rounded-full transition-colors text-[10px] ${
                theme === mode
                  ? mode === 'Cyberpunk'
                    ? 'bg-fuchsia-700 text-white font-bold'
                    : mode === 'High-Contrast'
                    ? 'bg-yellow-400 text-black font-bold'
                    : 'bg-cyan-900 text-cyan-200 font-bold border border-cyan-600'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Supervisory Alert Counter & Notification Drawer Trigger */}
        <button
          type="button"
          onClick={() => setIsAlertDrawerOpen(true)}
          className="relative px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-indigo-500 text-slate-200 flex items-center gap-1.5 text-xs font-mono"
          title="Open Supervisory Alert & Telemetry Notification Drawer"
        >
          <Bell className="w-3.5 h-3.5 text-indigo-400" />
          {unacknowledgedCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-black font-bold text-[10px]">
              {unacknowledgedCount}
            </span>
          )}
        </button>

        {/* Hands-Free Voice Commander (Web Speech API) */}
        <VoiceCommander />

        <div className="font-mono text-[11px] text-slate-400 hidden 2xl:block">
          {time}
        </div>
      </div>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      <DetailDrawer
        isOpen={isAlertDrawerOpen}
        onClose={() => setIsAlertDrawerOpen(false)}
        title="GIEN Supervisory Telemetry & Governance Alerts"
        subtitle={`Evaluation Window: ${evaluationWindow} • Active Role: ${role}`}
      >
        <div className="space-y-3 font-mono text-xs">
          {alerts.map((al) => (
            <div
              key={al.id}
              className="bg-gray-950 border border-gray-800 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-300">
                  {al.id} • {al.domain}
                </span>
                <StatusBadge status={al.severity} size="sm" />
              </div>
              <div className="text-sm font-bold text-gray-100">{al.title}</div>
              <p className="text-gray-300 leading-relaxed">{al.detail}</p>
              <div className="flex items-center justify-between pt-2 border-t border-gray-900 text-[11px]">
                <span className="text-gray-500">{al.timestamp}</span>
                {al.acknowledged ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => acknowledgeAlert(al.id)}
                    className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px]"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </DetailDrawer>
    </div>
  );
};
