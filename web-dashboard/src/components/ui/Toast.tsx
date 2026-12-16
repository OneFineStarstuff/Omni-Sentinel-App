import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, ShieldAlert, Info, X, Siren, BellRing, ArrowRight, Check } from 'lucide-react';
import { telemetry } from '../../data/mockData';

export type ToastVariant = 'SUCCESS' | 'WARNING' | 'CRITICAL' | 'ERROR' | 'INFO';

export interface ToastOptions {
  title?: string;
  variant?: ToastVariant;
  detail?: string;
  durationMs?: number;
  source?: string;
}

export interface ToastItem {
  id: string;
  message: string;
  title?: string;
  variant: ToastVariant;
  detail?: string;
  timestamp: string;
  createdAt: number;
}

export interface EmergencyAlertItem {
  id: string;
  title: string;
  message: string;
  detail?: string;
  severity: 'EMERGENCY_SCRAM' | 'CRITICAL';
  createdAt: number;
  escalatedAt: number;
  elapsedUnacknowledgedSeconds: number;
  acknowledged: boolean;
  source?: string;
}

interface ToastContextType {
  showToast: (msg: string, options?: ToastOptions) => void;
  dismissToast: (id: string) => void;
  toasts: ToastItem[];
  isBreach: boolean;
  setBreachState: (state: boolean) => void;
  emergencyQueue: EmergencyAlertItem[];
  acknowledgeEmergencyAlert: (id: string) => void;
  escalateToEmergencyQueueNow: (title?: string, message?: string) => void;
  clearEmergencyQueue: () => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isBreach, setIsBreach] = useState(telemetry.s_sys >= 0.85);
  const [emergencyQueue, setEmergencyQueue] = useState<EmergencyAlertItem[]>([]);
  const criticalTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Audible announcement for high-priority emergency queue escalation
  const playEmergencySiren = useCallback((text: string) => {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.05;
        utterance.pitch = 0.85;
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        // Fallback gracefully if speech synthesis is blocked
      }
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    // Clear auto-escalation timer if dismissed before 300 seconds
    const timer = criticalTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      criticalTimers.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const escalateAlertToEmergency = useCallback((toast: ToastItem) => {
    const elapsed = Math.round((Date.now() - toast.createdAt) / 1000);
    const emergencyItem: EmergencyAlertItem = {
      id: `EMERGENCY-${Date.now()}-${toast.id}`,
      title: toast.title || 'UNACKNOWLEDGED CRITICAL SYSTEM ALERT',
      message: toast.message,
      detail: toast.detail || 'Escalated to High-Priority Emergency Queue after exceeding 300-second SLA limit.',
      severity: 'EMERGENCY_SCRAM',
      createdAt: toast.createdAt,
      escalatedAt: Date.now(),
      elapsedUnacknowledgedSeconds: elapsed,
      acknowledged: false,
      source: 'OmniSentinel Notification Service (300s SLA Watchdog)',
    };

    setEmergencyQueue((prev) => [emergencyItem, ...prev]);
    playEmergencySiren('High priority emergency escalation. Unacknowledged critical alert exceeds 300 seconds.');
  }, [playEmergencySiren]);

  const showToast = useCallback(
    (msg: string, options?: ToastOptions) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const inferredVariant: ToastVariant =
        options?.variant ||
        (msg.toLowerCase().includes('breach') ||
        msg.toLowerCase().includes('emergency') ||
        msg.toLowerCase().includes('critical') ||
        msg.toLowerCase().includes('failed')
          ? 'CRITICAL'
          : msg.toLowerCase().includes('warn') || msg.toLowerCase().includes('elevated')
          ? 'WARNING'
          : msg.toLowerCase().includes('export') ||
            msg.toLowerCase().includes('download') ||
            msg.toLowerCase().includes('verified') ||
            msg.toLowerCase().includes('complete') ||
            msg.toLowerCase().includes('success')
          ? 'SUCCESS'
          : 'INFO');

      const now = Date.now();
      const newToast: ToastItem = {
        id,
        message: msg,
        title: options?.title,
        variant: inferredVariant,
        detail: options?.detail,
        timestamp: new Date().toISOString().substring(11, 19) + ' UTC',
        createdAt: now,
      };

      setToasts((prev) => [...prev.slice(-3), newToast]);

      // If alert is CRITICAL or ERROR, register the 300-second auto-escalation timer!
      if (inferredVariant === 'CRITICAL' || inferredVariant === 'ERROR') {
        const escalationTimeout = setTimeout(() => {
          escalateAlertToEmergency(newToast);
          criticalTimers.current.delete(id);
        }, 300 * 1000); // 300 seconds (5 minutes)

        criticalTimers.current.set(id, escalationTimeout);
      }

      const duration = options?.durationMs ?? 4500;
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    [escalateAlertToEmergency]
  );

  const acknowledgeEmergencyAlert = useCallback((id: string) => {
    setEmergencyQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, acknowledged: true } : item))
    );
  }, []);

  const clearEmergencyQueue = useCallback(() => {
    setEmergencyQueue([]);
  }, []);

  const escalateToEmergencyQueueNow = useCallback(
    (title?: string, message?: string) => {
      const emergencyItem: EmergencyAlertItem = {
        id: `EMERGENCY-MANUAL-${Date.now()}`,
        title: title || 'TEST: CRITICAL UNACKNOWLEDGED ALERT ESCALATION',
        message:
          message ||
          'TEE hardware attestation mismatch unacknowledged after 300 seconds. Tier-1 SCRAM circuit breaker armed.',
        detail: 'Escalated to Emergency Queue via notification service SLA daemon (Rule: MAX_UNACK_SLA = 300s).',
        severity: 'EMERGENCY_SCRAM',
        createdAt: Date.now() - 305 * 1000,
        escalatedAt: Date.now(),
        elapsedUnacknowledgedSeconds: 305,
        acknowledged: false,
        source: 'AutoEscalationDaemon / Protocol SGR-028',
      };
      setEmergencyQueue((prev) => [emergencyItem, ...prev]);
      playEmergencySiren('Warning. Critical system alert escalated to high priority emergency queue.');
    },
    [playEmergencySiren]
  );

  const getVariantStyles = (variant: ToastVariant) => {
    switch (variant) {
      case 'SUCCESS':
        return {
          container: 'bg-slate-900/95 border-emerald-500/80 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.25)]',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
          badge: 'bg-emerald-950 text-emerald-300 border-emerald-700',
        };
      case 'WARNING':
        return {
          container: 'bg-slate-900/95 border-amber-500/80 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.25)]',
          icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />,
          badge: 'bg-amber-950 text-amber-300 border-amber-700',
        };
      case 'CRITICAL':
      case 'ERROR':
        return {
          container: 'bg-slate-900/95 border-red-500/90 text-red-300 shadow-[0_0_24px_rgba(239,68,68,0.35)]',
          icon: <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 animate-pulse" />,
          badge: 'bg-red-950 text-red-300 border-red-700',
        };
      default:
        return {
          container: 'bg-slate-900/95 border-cyan-600/80 text-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.2)]',
          icon: <Info className="w-4 h-4 text-cyan-400 shrink-0" />,
          badge: 'bg-cyan-950 text-cyan-300 border-cyan-700',
        };
    }
  };

  const unacknowledgedEmergencies = emergencyQueue.filter((e) => !e.acknowledged);

  return (
    <ToastContext.Provider
      value={{
        showToast,
        dismissToast,
        toasts,
        isBreach,
        setBreachState: setIsBreach,
        emergencyQueue,
        acknowledgeEmergencyAlert,
        escalateToEmergencyQueueNow,
        clearEmergencyQueue,
      }}
    >
      {children}

      {/* HIGH-PRIORITY EMERGENCY ESCALATION DRAWER / BANNER */}
      {unacknowledgedEmergencies.length > 0 && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-20 right-6 z-50 max-w-lg w-full bg-red-950/95 border-2 border-red-500 rounded-xl p-4 shadow-[0_0_35px_rgba(239,68,68,0.6)] backdrop-blur-md animate-in slide-in-from-top-4 duration-300 font-mono"
        >
          <div className="flex items-start justify-between gap-3 border-b border-red-800/80 pb-3 mb-3">
            <div className="flex items-center gap-2">
              <span className="p-1 bg-red-900 rounded text-red-200 animate-ping">
                <Siren className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-bold text-white tracking-wider flex items-center gap-2">
                  <span>HIGH-PRIORITY EMERGENCY QUEUE</span>
                  <span className="bg-red-600 text-white text-[9px] px-1.5 py-0.2 rounded font-black">
                    {unacknowledgedEmergencies.length} ACTIVE
                  </span>
                </div>
                <div className="text-[10px] text-red-300 mt-0.5">
                  Unacknowledged critical alert escalated after exceeding 300s SLA
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={clearEmergencyQueue}
              className="text-red-300 hover:text-white p-1 rounded hover:bg-red-900/60 transition-colors"
              title="Dismiss Emergency Queue"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {unacknowledgedEmergencies.map((item) => (
              <div
                key={item.id}
                className="bg-black/40 border border-red-800/80 rounded-lg p-3 text-xs space-y-1.5"
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="font-bold text-red-200 text-[11px] line-clamp-1">{item.title}</span>
                  <span className="text-[9px] bg-red-900/80 text-red-200 px-1.5 py-0.2 rounded border border-red-700 shrink-0">
                    &gt;{item.elapsedUnacknowledgedSeconds}s Unack
                  </span>
                </div>
                <p className="text-[11px] text-slate-200 leading-relaxed">{item.message}</p>
                {item.detail && (
                  <p className="text-[10px] text-red-300/80 border-t border-red-900/60 pt-1">
                    {item.detail}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => acknowledgeEmergencyAlert(item.id)}
                    className="bg-red-600 hover:bg-red-500 text-white px-3 py-1 rounded text-[10px] font-bold transition-colors flex items-center gap-1 shadow"
                  >
                    <Check className="w-3 h-3" /> Acknowledge &amp; Mitigate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STANDARD FLOATING TOASTS */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-14 right-6 z-50 flex flex-col gap-2.5 max-w-md w-full pointer-events-none"
          role="region"
          aria-label="System Notifications"
        >
          {toasts.map((item) => {
            const styles = getVariantStyles(item.variant);
            return (
              <div
                key={item.id}
                role="alert"
                className={`pointer-events-auto border rounded-xl px-4 py-3 font-mono text-xs backdrop-blur-md transition-all ${styles.container}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5">{styles.icon}</div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[9px] px-1.5 py-0.5 rounded border font-bold ${styles.badge}`}>
                          {item.variant}
                        </span>
                        {item.title && (
                          <span className="font-bold text-slate-100 text-xs">{item.title}</span>
                        )}
                        <span className="text-[10px] text-slate-400">{item.timestamp}</span>
                      </div>
                      <div className="text-slate-100 leading-relaxed break-words">
                        {item.message}
                      </div>
                      {item.detail && (
                        <div className="text-[10px] text-slate-400 border-t border-slate-800 pt-1 break-all">
                          {item.detail}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(item.id)}
                    className="text-slate-400 hover:text-slate-100 p-0.5 rounded"
                    aria-label="Dismiss notification"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast outside ToastProvider');
  return ctx;
};
