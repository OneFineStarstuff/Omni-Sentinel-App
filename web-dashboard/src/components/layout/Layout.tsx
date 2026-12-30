import React, { Suspense, useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
// @ts-ignore
import RGL from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { Mic, MicOff, Radio, Sparkles, Compass, Bell } from 'lucide-react';
import { GovernanceEventFeed } from './GovernanceEventFeed';

import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { BottomStatusBar } from './BottomStatusBar';
import { WorkspaceTabs } from './WorkspaceTabs';
import { CriticalEventTickerBanner } from './CriticalEventTickerBanner';
import { RemediationWorkflowModal } from '../remediation/RemediationWorkflowModal';
import { ControlPanel } from '../ui/ControlPanel';
import { SupervisoryFABMenu } from '../ui/SupervisoryFABMenu';
import { usePDoomMonitor } from '../../hooks/usePDoomMonitor';
import { useWormTeeVerificationToast } from '../../hooks/useWormTeeVerificationToast';
import { useToast } from '../ui/Toast';
import { useVoiceCommands, VOICE_NAVIGATION_ROUTES } from '../../hooks/useVoiceCommands';
import { useTheme, ThemeMode, ThemeCssClass } from '../../context/ThemeContext';

const GridLayout = RGL as any;
const THEME_OPTIONS: { label: string; mode: ThemeMode; cssClass: ThemeCssClass }[] = [
  { label: 'Default', mode: 'Dark-Mode', cssClass: 'default' },
  { label: 'Cyberpunk', mode: 'Cyberpunk', cssClass: 'cyberpunk' },
  { label: 'High-Contrast', mode: 'High-Contrast', cssClass: 'high-contrast' },
];

export const Layout = () => {
  usePDoomMonitor(30.0);
  useWormTeeVerificationToast(60000);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1200);
  const { isBreach, setBreachState, showToast } = useToast();
  const navigate = useNavigate();
  const { theme, themeCssClass, setTheme, cycleTheme, themeClasses } = useTheme();

  // Web Speech API Voice-Activated Navigation within Layout
  const [isVoiceNavActive, setIsVoiceNavActive] = useState(false);
  const [showVoiceDrawer, setShowVoiceDrawer] = useState(false);
  const [showEventFeed, setShowEventFeed] = useState(false);
  const [showRemediationModal, setShowRemediationModal] = useState(false);
  const [scanlinesEnabled, setScanlinesEnabled] = useState(true);
  const {
    transcript,
    lastAction,
    error: voiceError,
    isSupported: isSpeechSupported,
    simulateVoiceCommand,
  } = useVoiceCommands(isVoiceNavActive);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Global Emergency Mode Shortcut (Ctrl+Shift+E)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        const newState = !isBreach;
        setBreachState(newState);
        showToast(
          newState
            ? 'GLOBAL OVERRIDE: EMERGENCY MODE ENGAGED'
            : 'EMERGENCY MODE DISENGAGED'
        );
      }
      // Global Theme Cycle Shortcut (Ctrl+Shift+T)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        cycleTheme();
        showToast(`Global Theme switched`);
      }
      // Global Voice Navigation Toggle Shortcut (Ctrl+Shift+V)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setIsVoiceNavActive((prev) => {
          const next = !prev;
          showToast(
            next
              ? 'Web Speech API Voice Navigation: LISTENING'
              : 'Web Speech API Voice Navigation: PAUSED'
          );
          return next;
        });
      }
      // Global Audit Navigation Shortcut (Ctrl+Shift+A)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        navigate('/ethics');
        showToast('Navigated to Ethics Audit Dashboard');
      }
      // Global PQC Navigation Shortcut (Ctrl+Shift+P)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        navigate('/pqc');
        showToast('Navigated to PQC Ledger');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBreach, setBreachState, showToast, navigate, cycleTheme]);

  const [layout, setLayout] = useState([
    { i: 'sidebar', x: 0, y: 0, w: 2, h: 11, minW: 2, maxW: 3, isResizable: true },
    { i: 'main', x: 2, y: 0, w: 10, h: 11, minW: 6, isResizable: true },
  ]);

  return (
    <div
      className={`${themeCssClass} relative flex flex-col h-screen overflow-hidden transition-colors ${themeClasses.appBg}`}
      data-theme={theme}
      data-theme-class={themeCssClass}
    >
      {/* Non-blocking immersive operator cockpit CRT scanline & vignette overlays */}
      {scanlinesEnabled && (
        <div
          aria-hidden="true"
          data-testid="cockpit-scanline-overlay"
          className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
        >
          <div className="absolute inset-0 cockpit-scanlines" />
          <div className="absolute inset-0 cockpit-vignette" />
          <div className="absolute inset-x-0 top-0 cockpit-scan-sweep" />
        </div>
      )}
      <TopBar />
      <CriticalEventTickerBanner onOpenRemediation={() => setShowRemediationModal(true)} />
      <WorkspaceTabs onOpenRemediation={() => setShowRemediationModal(true)} />

      {/* Web Speech API Voice-Activated Navigation Status & Command Bar */}
      {showVoiceDrawer && (
        <div className="bg-slate-950/95 border-b border-cyan-800/70 px-4 py-2.5 text-xs font-mono flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 z-20">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-cyan-400 font-bold">
              <Compass className="w-3.5 h-3.5" />
              WEB SPEECH API VOICE NAVIGATION
            </span>
            <span className="text-slate-400">
              Speak any dashboard name (e.g., &ldquo;RAG Governance&rdquo;, &ldquo;Post Quantum Ledger&rdquo;, &ldquo;Systemic Risk Telemetry&rdquo;, &ldquo;Executive Summary&rdquo;) or click a quick-command below:
            </span>
            {transcript && (
              <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-700 text-cyan-300">
                Heard: &ldquo;{transcript}&rdquo;
              </span>
            )}
            {lastAction && (
              <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700 text-emerald-300">
                {lastAction}
              </span>
            )}
            {voiceError && (
              <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700 text-amber-300">
                {voiceError}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {VOICE_NAVIGATION_ROUTES.slice(0, 7).map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => simulateVoiceCommand(item.phrases[0])}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-cyan-950 text-slate-300 hover:text-cyan-300 border border-slate-700 hover:border-cyan-600 text-[10px] transition-colors flex items-center gap-1"
                title={`Simulate speaking "${item.phrases[0]}"`}
              >
                <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
                &ldquo;{item.label}&rdquo;
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto relative p-2" ref={containerRef}>
        {/* @ts-ignore */}
        <GridLayout
          className="layout h-full"
          layout={layout}
          cols={12}
          rowHeight={60}
          width={width}
          onLayoutChange={(newLayout: any) => setLayout(newLayout)}
          draggableHandle=".drag-handle"
          isBounded={true}
        >
          <div
            key="sidebar"
            className={`${themeClasses.sidebarBg} border rounded flex flex-col overflow-hidden transition-colors`}
          >
            <div
              className={`drag-handle h-8 cursor-move flex items-center justify-between px-3 text-xs font-mono select-none ${themeClasses.dragHandleBg}`}
            >
              <span>≡ SIDEBAR WIDGET</span>
              <span className="text-[10px] opacity-80">.{themeCssClass}</span>
            </div>
            <div className="flex-1 overflow-y-auto overflow-x-hidden">
              <Sidebar />
            </div>
          </div>
          <div
            key="main"
            className={`${themeClasses.mainBg} neon-glow-cyan border rounded flex flex-col overflow-hidden shadow-lg transition-all ${
              isBreach
                ? 'neon-glow-rose border-red-500/70'
                : ''
            }`}
          >
            <div
              className={`drag-handle h-8 cursor-move flex items-center justify-between px-3 text-xs font-mono select-none transition-colors ${
                isBreach ? 'bg-red-950/50 text-red-400' : themeClasses.dragHandleBg
              }`}
            >
              <div className="flex items-center gap-3">
                <span>≡ GOVERNANCE DASHBOARD</span>
                {lastAction && (
                  <span className="hidden md:inline-block text-[10px] text-cyan-400">
                    [Voice: {lastAction}]
                  </span>
                )}
              </div>

              <div
                className="flex items-center gap-2"
                onMouseDown={(e) => e.stopPropagation()}
              >
                {/* Web Speech API Voice Navigation Controls in Layout */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !isVoiceNavActive;
                    setIsVoiceNavActive(next);
                    if (next) setShowVoiceDrawer(true);
                    showToast(
                      next
                        ? 'Web Speech API Voice Navigation Enabled — Speak any page name'
                        : 'Web Speech API Voice Navigation Paused'
                    );
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] flex items-center gap-1 transition-colors border ${
                    isVoiceNavActive
                      ? 'bg-rose-950/80 border-rose-500 text-rose-300 font-bold animate-pulse'
                      : 'bg-slate-900/80 border-slate-700 text-cyan-300 hover:border-cyan-500'
                  }`}
                  title={
                    isSpeechSupported
                      ? 'Toggle Web Speech API Voice Navigation (Ctrl+Shift+V)'
                      : 'Web Speech API Voice Navigation (Simulation Ready)'
                  }
                >
                  {isVoiceNavActive ? (
                    <>
                      <Radio className="w-3 h-3 text-rose-400 animate-spin" />
                      <span>VOICE NAV: LISTENING</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3 h-3 text-cyan-400" />
                      <span>VOICE NAV</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowVoiceDrawer((prev) => !prev)}
                  className={`px-2 py-0.5 rounded text-[10px] border transition-colors ${
                    showVoiceDrawer
                      ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                      : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Show/Hide Voice Navigation Command Bar"
                >
                  VOICE COMMANDS
                </button>

                <div className="h-3 w-px bg-slate-700 mx-0.5" />

                {/* Real-time Governance Event Feed Trigger */}
                <button
                  type="button"
                  onClick={() => setShowEventFeed((prev) => !prev)}
                  className="px-2 py-0.5 rounded text-[10px] flex items-center gap-1.5 border transition-colors bg-slate-900/80 border-slate-700 text-slate-300 hover:text-white"
                  title="Toggle Real-Time Governance Event Feed (Python Telemetry Anomalies)"
                >
                  <Bell className="w-3 h-3 text-amber-400 animate-pulse" />
                  <span>EVENT FEED</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                </button>
                <button
                  type="button"
                  data-testid="toggle-cockpit-hud-fx-btn"
                  onClick={() => setScanlinesEnabled((prev) => !prev)}
                  className={`px-2 py-0.5 rounded text-[10px] border transition-all font-bold ${
                    scanlinesEnabled
                      ? 'bg-cyan-950/80 border-cyan-500/80 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.25)]'
                      : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Toggle immersive CRT scanline overlay & HUD sweep"
                >
                  {scanlinesEnabled ? 'HUD FX: ON' : 'HUD FX: OFF'}
                </button>
                <div className="h-3 w-px bg-slate-700 mx-0.5" />
                {/* Layout Theme Switcher toggling between default, cyberpunk, and high-contrast CSS classes */}
                <div
                  className="flex items-center gap-1"
                  data-testid="layout-theme-switcher"
                  role="group"
                  aria-label="Theme Switcher"
                >
                  {THEME_OPTIONS.map((opt) => {
                    const isActive = themeCssClass === opt.cssClass;
                    return (
                      <button
                        key={opt.cssClass}
                        type="button"
                        data-theme-class={opt.cssClass}
                        onClick={() => {
                          setTheme(opt.cssClass);
                          showToast(`Theme CSS class toggled: .${opt.cssClass} (${opt.label})`);
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                          isActive
                            ? 'bg-cyan-500/20 border border-cyan-400 font-bold'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        title={`Apply .${opt.cssClass} CSS class`}
                      >
                        {opt.label} (.{opt.cssClass})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <main className="flex-1 overflow-y-auto p-6 scroll-smooth">
              <div className="max-w-7xl mx-auto pb-8">
                <Suspense
                  fallback={
                    <div
                      data-testid="outlet-loading-fallback"
                      className="min-h-[260px] flex items-center justify-center p-6"
                    >
                      <div className="bg-slate-900/90 border border-cyan-900/70 rounded-xl px-5 py-3 flex items-center gap-3 font-mono text-xs text-cyan-300">
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping shrink-0" />
                        <span>Loading view...</span>
                      </div>
                    </div>
                  }
                >
                  <Outlet />
                </Suspense>
              </div>
            </main>
          </div>
        </GridLayout>
      </div>
      <GovernanceEventFeed
        isOpen={showEventFeed}
        onClose={() => setShowEventFeed(false)}
      />
      <RemediationWorkflowModal
        isOpen={showRemediationModal}
        onClose={() => setShowRemediationModal(false)}
      />
      <BottomStatusBar />
      <ControlPanel />
      <SupervisoryFABMenu />
    </div>
  );
};
