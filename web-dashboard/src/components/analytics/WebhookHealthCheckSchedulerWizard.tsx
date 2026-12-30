import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  sendAdminWebhookTestDelivery,
  verifyAdminWebhookHmac,
} from '../../services/vardataApiService';
import {
  buildAuditEntryFromDelivery,
  buildAuditEntryFromHmacVerify,
  persistWebhookAuditLog,
} from '../../services/firestoreWebhookAuditService';
import { subscribeAuthUser } from '../../services/firestoreRemediationService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

type ChannelKind = 'SLACK' | 'PAGERDUTY' | 'GENERIC';
type CheckKind = 'DELIVERY_HEALTH' | 'HMAC_SIGNATURE' | 'REPLAY_GUARD';

export interface WebhookHealthSchedule {
  id: string;
  name: string;
  channels: ChannelKind[];
  checks: CheckKind[];
  eventType: 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE';
  optionalUrl: string;
  intervalMinutes: number;
  activeWindow: '24_7' | 'UTC_BUSINESS';
  autoPauseAfterFailures: number;
  notifyOnFailure: boolean;
  enabled: boolean;
  consecutiveFailures: number;
  totalRuns: number;
  passedRuns: number;
  lastRunUtc: string | null;
  lastStatus: 'IDLE' | 'RUNNING' | 'PASSED' | 'FAILED' | 'BLOCKED';
  lastSummary: string;
  nextRunAtMs: number;
  createdAtUtc: string;
}

const STORAGE_KEY = 'omni_sentinel_webhook_health_schedules_v1';

const INTERVAL_OPTIONS: { label: string; minutes: number }[] = [
  { label: 'Every 1 min', minutes: 1 },
  { label: 'Every 5 min', minutes: 5 },
  { label: 'Every 15 min', minutes: 15 },
  { label: 'Every 30 min', minutes: 30 },
  { label: 'Hourly (60m)', minutes: 60 },
  { label: 'Every 6 hours', minutes: 360 },
  { label: 'Daily (24h)', minutes: 1440 },
];

const CHANNEL_OPTIONS: { id: ChannelKind; label: string; desc: string }[] = [
  { id: 'SLACK', label: 'Slack SecOps', desc: 'Block Kit alert delivery probe' },
  { id: 'PAGERDUTY', label: 'PagerDuty v2', desc: 'Events API trigger validation' },
  { id: 'GENERIC', label: 'Generic HTTPS', desc: 'Custom SIEM / receiver webhook' },
];

const CHECK_OPTIONS: { id: CheckKind; label: string; desc: string }[] = [
  { id: 'DELIVERY_HEALTH', label: 'Delivery Health', desc: 'Endpoint reachability & latency' },
  { id: 'HMAC_SIGNATURE', label: 'HMAC Signature', desc: 'Canonical SHA-256 proof check' },
  { id: 'REPLAY_GUARD', label: 'Replay Nonce', desc: 'Fresh nonce & timestamp window' },
];

function isBlockedClientUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'https:') return true;
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.endsWith('.local')
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function loadSchedules(): WebhookHealthSchedule[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WebhookHealthSchedule[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSchedules(items: WebhookHealthSchedule[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues
  }
}

function formatCountdown(targetMs: number, nowMs: number, enabled: boolean): string {
  if (!enabled) return 'Paused';
  const diffSec = Math.max(0, Math.round((targetMs - nowMs) / 1000));
  if (diffSec === 0) return 'Due now';
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export const WebhookHealthCheckSchedulerWizard: React.FC = () => {
  const { showToast } = useToast();
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [schedules, setSchedules] = useState<WebhookHealthSchedule[]>(() => loadSchedules());
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [runningIds, setRunningIds] = useState<Set<string>>(new Set());

  // Wizard draft fields
  const [name, setName] = useState('SecOps Hourly Integration Probe');
  const [channels, setChannels] = useState<ChannelKind[]>(['SLACK', 'PAGERDUTY']);
  const [checks, setChecks] = useState<CheckKind[]>(['DELIVERY_HEALTH', 'HMAC_SIGNATURE']);
  const [eventType, setEventType] = useState<'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE'>(
    'G_SRI_THRESHOLD_EXCEEDED'
  );
  const [optionalUrl, setOptionalUrl] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState<number>(15);
  const [activeWindow, setActiveWindow] = useState<'24_7' | 'UTC_BUSINESS'>('24_7');
  const [autoPauseAfterFailures, setAutoPauseAfterFailures] = useState<number>(3);
  const [notifyOnFailure, setNotifyOnFailure] = useState<boolean>(true);

  useEffect(() => subscribeAuthUser((user) => setAuthUid(user?.uid ?? null)), []);

  useEffect(() => {
    saveSchedules(schedules);
  }, [schedules]);

  const executeSchedule = useCallback(
    async (schedule: WebhookHealthSchedule, manual = false) => {
      if (runningIds.has(schedule.id)) return;
      setRunningIds((prev) => new Set(prev).add(schedule.id));
      setSchedules((prev) =>
        prev.map((s) => (s.id === schedule.id ? { ...s, lastStatus: 'RUNNING' } : s))
      );

      let anyBlocked = false;
      let anyFailed = false;
      const summaryParts: string[] = [];

      try {
        if (schedule.optionalUrl && isBlockedClientUrl(schedule.optionalUrl)) {
          anyBlocked = true;
          summaryParts.push('Blocked unsafe/non-HTTPS URL by safety policy');
        } else {
          for (const ch of schedule.channels) {
            const res = await sendAdminWebhookTestDelivery({
              eventType: schedule.eventType,
              webhookUrl: schedule.optionalUrl.trim() || undefined,
              customPayload: {
                scheduled_check_id: schedule.id,
                scheduled_check_name: schedule.name,
                channel: ch,
                checks: schedule.checks,
                automated_health_probe: true,
              },
            });
            const normalizedRes = { ...res, destination_kind: ch, destination_label: ch };
            void persistWebhookAuditLog(
              buildAuditEntryFromDelivery(normalizedRes, 'DELIVERY'),
              authUid
            );

            if (res.delivery_status.startsWith('BLOCKED')) {
              anyBlocked = true;
              summaryParts.push(`${ch}: BLOCKED`);
            } else if (res.delivery_status.startsWith('FAILED') || (res.http_status ?? 0) >= 400) {
              anyFailed = true;
              summaryParts.push(`${ch}: FAIL (${res.http_status ?? 'ERR'})`);
            } else {
              summaryParts.push(`${ch}: OK (${res.latency_ms}ms)`);
            }

            if (schedule.checks.includes('HMAC_SIGNATURE') && !anyBlocked) {
              const verifyRes = await verifyAdminWebhookHmac({
                rawPayload: res.canonical_payload_json,
                signature: res.hmac_signature,
              });
              void persistWebhookAuditLog(
                buildAuditEntryFromHmacVerify(
                  verifyRes,
                  res.canonical_payload_json,
                  res.hmac_signature,
                  res.delivery_id
                ),
                authUid
              );
              if (!verifyRes.verified) {
                anyFailed = true;
                summaryParts.push(`${ch} HMAC: INVALID`);
              } else {
                summaryParts.push(`${ch} HMAC: VALID`);
              }
            }
          }
        }
      } catch (err) {
        anyFailed = true;
        summaryParts.push(err instanceof Error ? err.message : 'Probe error');
      } finally {
        const nowIso = new Date().toISOString();
        const nextRunMs = Date.now() + schedule.intervalMinutes * 60 * 1000;
        const outcome: WebhookHealthSchedule['lastStatus'] = anyBlocked
          ? 'BLOCKED'
          : anyFailed
          ? 'FAILED'
          : 'PASSED';

        setSchedules((prev) =>
          prev.map((s) => {
            if (s.id !== schedule.id) return s;
            const nextFailures = outcome === 'PASSED' ? 0 : s.consecutiveFailures + 1;
            const shouldPause =
              outcome === 'BLOCKED' ||
              (outcome === 'FAILED' && nextFailures >= s.autoPauseAfterFailures);
            return {
              ...s,
              totalRuns: s.totalRuns + 1,
              passedRuns: outcome === 'PASSED' ? s.passedRuns + 1 : s.passedRuns,
              consecutiveFailures: nextFailures,
              lastRunUtc: nowIso,
              lastStatus: outcome,
              lastSummary: summaryParts.join(' • '),
              nextRunAtMs: nextRunMs,
              enabled: shouldPause ? false : s.enabled,
            };
          })
        );

        setRunningIds((prev) => {
          const next = new Set(prev);
          next.delete(schedule.id);
          return next;
        });

        if (manual || (outcome !== 'PASSED' && schedule.notifyOnFailure)) {
          showToast(`${schedule.name}: ${summaryParts.join(' • ')}`, {
            title:
              outcome === 'PASSED'
                ? 'Scheduled Health Check Passed'
                : outcome === 'BLOCKED'
                ? 'Schedule Paused (Safety Policy)'
                : 'Scheduled Health Check Alert',
            variant: outcome === 'PASSED' ? 'SUCCESS' : outcome === 'BLOCKED' ? 'ERROR' : 'WARNING',
          });
        }
      }
    },
    [authUid, runningIds, showToast]
  );

  // Countdown tick & automatic execution
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      const utcHour = new Date(current).getUTCHours();
      const inBusinessHours = utcHour >= 8 && utcHour < 20;

      for (const s of schedules) {
        if (!s.enabled || runningIds.has(s.id)) continue;
        if (s.activeWindow === 'UTC_BUSINESS' && !inBusinessHours) continue;
        if (s.nextRunAtMs <= current) {
          void executeSchedule(s, false);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [schedules, runningIds, executeSchedule]);

  const toggleChannel = (ch: ChannelKind) => {
    setChannels((prev) =>
      prev.includes(ch) ? (prev.length > 1 ? prev.filter((x) => x !== ch) : prev) : [...prev, ch]
    );
  };

  const toggleCheck = (ck: CheckKind) => {
    setChecks((prev) =>
      prev.includes(ck) ? (prev.length > 1 ? prev.filter((x) => x !== ck) : prev) : [...prev, ck]
    );
  };

  const urlPolicyError = optionalUrl.trim() ? isBlockedClientUrl(optionalUrl) : false;

  const handleActivateSchedule = () => {
    if (!name.trim()) {
      showToast('Enter a schedule name before activating.', {
        title: 'Name Required',
        variant: 'WARNING',
      });
      return;
    }
    if (urlPolicyError) {
      showToast('Custom URL must use HTTPS and cannot target private, local, or metadata hosts.', {
        title: 'Unsafe Endpoint Blocked',
        variant: 'ERROR',
      });
      return;
    }
    const created: WebhookHealthSchedule = {
      id: `SCH-${Date.now().toString().slice(-6)}`,
      name: name.trim(),
      channels: [...channels],
      checks: [...checks],
      eventType,
      optionalUrl: optionalUrl.trim(),
      intervalMinutes,
      activeWindow,
      autoPauseAfterFailures,
      notifyOnFailure,
      enabled: true,
      consecutiveFailures: 0,
      totalRuns: 0,
      passedRuns: 0,
      lastRunUtc: null,
      lastStatus: 'IDLE',
      lastSummary: 'Awaiting first scheduled execution',
      nextRunAtMs: Date.now() + intervalMinutes * 60 * 1000,
      createdAtUtc: new Date().toISOString(),
    };
    setSchedules((prev) => [created, ...prev]);
    setWizardOpen(false);
    setStep(1);
    showToast(`Activated recurring health check "${created.name}" (${created.intervalMinutes}m cadence).`, {
      title: 'Schedule Activated',
      variant: 'SUCCESS',
    });
  };

  const toggleScheduleEnabled = (id: string) => {
    setSchedules((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              enabled: !s.enabled,
              nextRunAtMs: !s.enabled ? Date.now() + s.intervalMinutes * 60 * 1000 : s.nextRunAtMs,
            }
          : s
      )
    );
  };

  const deleteSchedule = (id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        data-testid="webhook-scheduler-wizard-section"
        className="bg-slate-900 border border-indigo-800/60 rounded-xl p-5 space-y-4 font-mono text-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <CalendarClock className="w-4 h-4 text-indigo-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                Automated Webhook Health Check &amp; Signature Validation Scheduler ({schedules.length})
              </h2>
              <StatusBadge
                status={schedules.some((s) => s.enabled) ? 'COMPLIANT' : 'INFO'}
                text={`${schedules.filter((s) => s.enabled).length} ACTIVE`}
                size="sm"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Configure recurring integration probes for Slack, PagerDuty, and HTTPS receivers plus automated HMAC signature checks. Results flow directly into the audit log and metrics trend.
            </p>
          </div>
          <button
            type="button"
            data-testid="open-scheduler-wizard-btn"
            onClick={() => {
              setStep(1);
              setWizardOpen((v) => !v);
            }}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/70 text-indigo-100 font-bold flex items-center gap-1.5 shrink-0"
          >
            {wizardOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {wizardOpen ? 'Close Wizard' : 'New Schedule Wizard'}
          </button>
        </div>

        {/* Multi-Step Interactive Scheduling Wizard */}
        <AnimatePresence initial={false}>
          {wizardOpen && (
            <motion.div
              key="scheduler-wizard-card"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="overflow-hidden"
            >
              <div
                data-testid="scheduler-wizard-form"
                className="bg-slate-950 border border-indigo-700/60 rounded-xl p-4 space-y-4"
              >
                {/* Step Indicator */}
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
                  {[
                    { num: 1 as const, label: '1. Channels & Checks' },
                    { num: 2 as const, label: '2. Cadence & Policy' },
                    { num: 3 as const, label: '3. Review & Activate' },
                  ].map((s) => (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => setStep(s.num)}
                      className={`min-h-[34px] px-3 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                        step === s.num
                          ? 'bg-indigo-900/80 border-indigo-400 text-indigo-100'
                          : step > s.num
                          ? 'bg-emerald-950/50 border-emerald-700/70 text-emerald-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {step === 1 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="sched-name">
                          Schedule Name
                        </label>
                        <input
                          id="sched-name"
                          data-testid="scheduler-name-input"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-3 text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="sched-event">
                          Probe Scenario
                        </label>
                        <select
                          id="sched-event"
                          value={eventType}
                          onChange={(e) =>
                            setEventType(
                              e.target.value as 'G_SRI_THRESHOLD_EXCEEDED' | 'TEE_PCR_MATCH_FALSE'
                            )
                          }
                          className="w-full min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-3 text-slate-100"
                        >
                          <option value="G_SRI_THRESHOLD_EXCEEDED">G-SRI Critical Breach Payload</option>
                          <option value="TEE_PCR_MATCH_FALSE">TEE/TPM PCR_MATCH=FALSE Payload</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] uppercase text-slate-400 block">Target Channels</span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {CHANNEL_OPTIONS.map((opt) => {
                          const active = channels.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={`scheduler-channel-${opt.id.toLowerCase()}`}
                              onClick={() => toggleChannel(opt.id)}
                              className={`text-left p-2.5 rounded-lg border transition-colors ${
                                active
                                  ? 'bg-cyan-950/60 border-cyan-500/80 text-cyan-100'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <div className="font-bold text-[11px]">{opt.label}</div>
                              <div className="text-[10px] opacity-80">{opt.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] uppercase text-slate-400 block">Validation Checks</span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {CHECK_OPTIONS.map((opt) => {
                          const active = checks.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={`scheduler-check-${opt.id.toLowerCase()}`}
                              onClick={() => toggleCheck(opt.id)}
                              className={`text-left p-2.5 rounded-lg border transition-colors ${
                                active
                                  ? 'bg-emerald-950/50 border-emerald-500/80 text-emerald-100'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <div className="font-bold text-[11px]">{opt.label}</div>
                              <div className="text-[10px] opacity-80">{opt.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="sched-url">
                        Optional Custom HTTPS Endpoint (leave blank for env/local signed spool)
                      </label>
                      <input
                        id="sched-url"
                        type="url"
                        value={optionalUrl}
                        onChange={(e) => setOptionalUrl(e.target.value)}
                        placeholder="https://hooks.slack.com/services/..."
                        className={`w-full min-h-[38px] bg-slate-900 border rounded-lg px-3 text-slate-100 placeholder:text-slate-600 ${
                          urlPolicyError ? 'border-rose-500' : 'border-slate-700'
                        }`}
                      />
                      {urlPolicyError && (
                        <p className="text-[10px] text-rose-400 mt-1">
                          Blocked by outbound safety policy: only public HTTPS endpoints are permitted.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="sched-interval">
                        Execution Interval
                      </label>
                      <select
                        id="sched-interval"
                        data-testid="scheduler-interval-select"
                        value={intervalMinutes}
                        onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                        className="w-full min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-3 text-cyan-200 font-bold"
                      >
                        {INTERVAL_OPTIONS.map((opt) => (
                          <option key={opt.minutes} value={opt.minutes}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="sched-window">
                        Active Window
                      </label>
                      <select
                        id="sched-window"
                        value={activeWindow}
                        onChange={(e) => setActiveWindow(e.target.value as '24_7' | 'UTC_BUSINESS')}
                        className="w-full min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-3 text-slate-100"
                      >
                        <option value="24_7">24/7 Continuous Surveillance</option>
                        <option value="UTC_BUSINESS">UTC Business Hours (08:00–20:00)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-slate-400 mb-1" htmlFor="sched-autopause">
                        Auto-Pause After Failures
                      </label>
                      <select
                        id="sched-autopause"
                        value={autoPauseAfterFailures}
                        onChange={(e) => setAutoPauseAfterFailures(Number(e.target.value))}
                        className="w-full min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-3 text-slate-100"
                      >
                        {[1, 2, 3, 5].map((n) => (
                          <option key={n} value={n}>
                            Pause after {n} consecutive fail{n > 1 ? 's' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="md:col-span-3 flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={notifyOnFailure}
                        onChange={(e) => setNotifyOnFailure(e.target.checked)}
                        className="w-4 h-4 accent-cyan-500"
                      />
                      Trigger operator toast alerts immediately whenever a scheduled health check or HMAC proof fails.
                    </label>
                  </div>
                )}

                {step === 3 && (
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-3.5 space-y-2 text-[11px]">
                    <div className="flex items-center gap-2 text-emerald-300 font-bold">
                      <ShieldCheck className="w-4 h-4" />
                      Ready to Activate Recurring Integration Check
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-300">
                      <div>
                        <span className="text-slate-500">Name:</span> <strong>{name}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Cadence:</span>{' '}
                        <strong className="text-cyan-300">Every {intervalMinutes} min</strong> ({activeWindow === '24_7' ? '24/7' : '08–20 UTC'})
                      </div>
                      <div>
                        <span className="text-slate-500">Channels:</span>{' '}
                        <strong>{channels.join(', ')}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Checks:</span>{' '}
                        <strong>{checks.join(', ')}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Endpoint:</span>{' '}
                        <strong>{optionalUrl.trim() || 'Env / Local Signed Spool'}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Auto-Pause:</span>{' '}
                        <strong>{autoPauseAfterFailures} consecutive failures</strong>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => (step === 1 ? setWizardOpen(false) : setStep((s) => (s - 1) as 1 | 2))}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {step === 1 ? 'Cancel' : 'Back'}
                  </button>
                  {step < 3 ? (
                    <button
                      type="button"
                      data-testid="scheduler-next-step-btn"
                      onClick={() => setStep((s) => (s + 1) as 2 | 3)}
                      disabled={step === 1 && urlPolicyError}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-cyan-900/80 hover:bg-cyan-800 border border-cyan-500/70 text-cyan-100 font-bold flex items-center gap-1 disabled:opacity-50"
                    >
                      Next Step <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid="scheduler-activate-btn"
                      onClick={handleActivateSchedule}
                      className="min-h-[36px] px-4 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/80 text-emerald-100 font-bold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Activate Schedule
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Schedules List */}
        {schedules.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-[11px] text-slate-400 text-center">
            No automated webhook schedules configured yet. Click <strong className="text-indigo-300">New Schedule Wizard</strong> to automate recurring delivery and HMAC signature checks.
          </div>
        ) : (
          <div className="space-y-2">
            {schedules.map((sched) => {
              const badgeStatus =
                sched.lastStatus === 'PASSED'
                  ? 'COMPLIANT'
                  : sched.lastStatus === 'FAILED' || sched.lastStatus === 'BLOCKED'
                  ? 'CRITICAL'
                  : sched.lastStatus === 'RUNNING'
                  ? 'WARNING'
                  : 'INFO';
              return (
                <div
                  key={sched.id}
                  data-testid={`schedule-row-${sched.id}`}
                  className="bg-slate-950/85 border border-slate-800 rounded-lg p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-100">{sched.name}</span>
                      <StatusBadge status={badgeStatus} text={sched.lastStatus} size="sm" />
                      <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-indigo-300 text-[10px]">
                        Every {sched.intervalMinutes}m
                      </span>
                      <span className="text-[10px] text-cyan-300">
                        {sched.channels.join(' · ')}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">
                      {sched.lastSummary} • Next run:{' '}
                      <strong className="text-slate-200">
                        {formatCountdown(sched.nextRunAtMs, nowMs, sched.enabled)}
                      </strong>{' '}
                      • Runs: {sched.passedRuns}/{sched.totalRuns} passed
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`schedule-run-now-${sched.id}`}
                      onClick={() => void executeSchedule(sched, true)}
                      disabled={runningIds.has(sched.id)}
                      className="min-h-[34px] px-2.5 rounded bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-700/70 text-cyan-200 text-[10px] font-bold flex items-center gap-1 disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" /> {runningIds.has(sched.id) ? 'Running…' : 'Run Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleScheduleEnabled(sched.id)}
                      className="min-h-[34px] px-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[10px] flex items-center gap-1"
                    >
                      {sched.enabled ? (
                        <>
                          <Pause className="w-3 h-3 text-amber-400" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 text-emerald-400" /> Resume
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete schedule ${sched.name}`}
                      onClick={() => deleteSchedule(sched.id)}
                      className="min-w-[34px] min-h-[34px] rounded bg-slate-900 hover:bg-rose-950 border border-slate-700 hover:border-rose-700 text-slate-400 hover:text-rose-300 flex items-center justify-center"
                    >
                      {sched.lastStatus === 'BLOCKED' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </MotionConfig>
  );
};
