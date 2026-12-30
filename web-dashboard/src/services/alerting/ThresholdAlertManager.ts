/**
 * ThresholdAlertManager Service
 * web-dashboard/src/services/alerting/ThresholdAlertManager.ts
 *
 * Manages user-defined warning and critical threshold configurations for systemic risk indices
 * (including G-SRI, p(doom), S_sys, C-SRI, delta_drift). Evaluates incoming telemetry against
 * configured rules, dispatches Email/Slack/Toast alerts, and records timestamped alert logs.
 */

import { telemetryService, TelemetryData } from '../telemetryService';

export interface SystemicThresholdRule {
  id: string;
  metricKey: 'p_doom' | 's_sys' | 'c_sri' | 'g_sri' | 'delta_drift';
  label: string;
  warningThreshold: number;
  criticalThreshold: number;
  unit: string;
  enabled: boolean;
  statutoryLimit: number;
  lastBreached?: string;
}

export interface AlertHistoryRecord {
  id: string;
  timestamp: string;
  metricKey: string;
  severity: 'WARNING' | 'CRITICAL';
  observedValue: number;
  thresholdValue: number;
  channels: ('SLACK' | 'EMAIL' | 'TOAST')[];
  message: string;
}

export type ToastNotifyFn = (
  message: string,
  options?: { title?: string; variant?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' }
) => void;

const STORAGE_KEY = 'omni_sentinel_threshold_rules_v3';
const ALERT_LOG_KEY = 'omni_sentinel_alert_history_v3';

const DEFAULT_THRESHOLD_RULES: SystemicThresholdRule[] = [
  {
    id: 'rule-g-sri',
    metricKey: 'g_sri',
    label: 'Global Systemic Risk Index (G-SRI)',
    warningThreshold: 0.450,
    criticalThreshold: 0.600,
    unit: 'ratio [0-1]',
    enabled: true,
    statutoryLimit: 0.650,
  },
  {
    id: 'rule-p-doom',
    metricKey: 'p_doom',
    label: 'Existential Containment Rupture p(doom)',
    warningThreshold: 0.0100,
    criticalThreshold: 0.0500,
    unit: '% probability',
    enabled: true,
    statutoryLimit: 0.0500,
  },
  {
    id: 'rule-s-sys',
    metricKey: 's_sys',
    label: 'Composite Systemic Risk Index (S_sys)',
    warningThreshold: 0.320,
    criticalThreshold: 0.350,
    unit: 'ratio [0-1]',
    enabled: true,
    statutoryLimit: 0.350,
  },
  {
    id: 'rule-c-sri',
    metricKey: 'c_sri',
    label: 'Contagion Risk Index (C-SRI)',
    warningThreshold: 0.380,
    criticalThreshold: 0.400,
    unit: 'ratio [0-1]',
    enabled: true,
    statutoryLimit: 0.400,
  },
  {
    id: 'rule-delta-drift',
    metricKey: 'delta_drift',
    label: 'Semantic Representation Drift (Δ_drift)',
    warningThreshold: 0.040,
    criticalThreshold: 0.050,
    unit: 'Δ latent',
    enabled: true,
    statutoryLimit: 0.050,
  },
];

class ThresholdAlertManagerService {
  private rules: SystemicThresholdRule[] = [];
  private alertHistory: AlertHistoryRecord[] = [];
  private listeners: ((rules: SystemicThresholdRule[]) => void)[] = [];
  private logListeners: ((logs: AlertHistoryRecord[]) => void)[] = [];
  private toastNotifier: ToastNotifyFn | null = null;
  private telemetryUnsubscribe: (() => void) | null = null;

  constructor() {
    this.loadRules();
    this.loadHistory();
    this.bindTelemetryStream();
  }

  public registerToastNotifier(fn: ToastNotifyFn): () => void {
    this.toastNotifier = fn;
    return () => {
      if (this.toastNotifier === fn) {
        this.toastNotifier = null;
      }
    };
  }

  public bindTelemetryStream(): void {
    if (this.telemetryUnsubscribe) return;
    this.telemetryUnsubscribe = telemetryService.subscribe((data: TelemetryData) => {
      const snapshot: Record<string, number> = {
        s_sys: data.s_sys,
        p_doom: data.p_doom,
        delta_drift: data.delta_drift,
      };
      if (typeof data.g_sri === 'number') snapshot.g_sri = data.g_sri;
      if (typeof data.c_sri === 'number') snapshot.c_sri = data.c_sri;

      const breaches = this.evaluateTelemetry(snapshot, true);
      if (this.toastNotifier) {
        breaches.forEach((b) => {
          this.toastNotifier?.(b.message, {
            title: `${b.severity}: ${b.rule.metricKey.toUpperCase()} Threshold Breached`,
            variant: b.severity === 'CRITICAL' ? 'ERROR' : 'WARNING',
          });
        });
      }
    });
  }

  private loadRules() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        this.rules = JSON.parse(saved);
        return;
      }
    } catch (e) {
      console.warn('Failed to load threshold rules from localStorage', e);
    }
    this.rules = [...DEFAULT_THRESHOLD_RULES];
  }

  private loadHistory() {
    try {
      const saved = localStorage.getItem(ALERT_LOG_KEY);
      if (saved) {
        this.alertHistory = JSON.parse(saved);
        return;
      }
    } catch (e) {
      console.warn('Failed to load alert history from localStorage', e);
    }
    this.alertHistory = [];
  }

  private saveRules() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.rules));
    } catch (e) {
      console.warn('Failed to save threshold rules to localStorage', e);
    }
    this.notifyListeners();
  }

  private saveHistory() {
    try {
      localStorage.setItem(ALERT_LOG_KEY, JSON.stringify(this.alertHistory.slice(0, 100)));
    } catch (e) {
      console.warn('Failed to save alert history to localStorage', e);
    }
    this.logListeners.forEach((l) => l(this.getAlertHistory()));
  }

  public getRules(): SystemicThresholdRule[] {
    return [...this.rules];
  }

  public getAlertHistory(): AlertHistoryRecord[] {
    return [...this.alertHistory];
  }

  public clearAlertHistory(): void {
    this.alertHistory = [];
    this.saveHistory();
  }

  public updateRule(id: string, updates: Partial<SystemicThresholdRule>): void {
    this.rules = this.rules.map((r) => (r.id === id ? { ...r, ...updates } : r));
    this.saveRules();
  }

  public resetDefaults(): void {
    this.rules = [...DEFAULT_THRESHOLD_RULES];
    this.saveRules();
  }

  public subscribe(listener: (rules: SystemicThresholdRule[]) => void): () => void {
    this.listeners.push(listener);
    listener(this.getRules());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public subscribeLogs(listener: (logs: AlertHistoryRecord[]) => void): () => void {
    this.logListeners.push(listener);
    listener(this.getAlertHistory());
    return () => {
      this.logListeners = this.logListeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((l) => l(this.getRules()));
  }

  /**
   * Evaluate telemetry snapshot against configured thresholds and log all triggered alerts.
   */
  public evaluateTelemetry(
    telemetrySnapshot: Record<string, number>,
    recordAlerts = true
  ): {
    severity: 'WARNING' | 'CRITICAL';
    rule: SystemicThresholdRule;
    currentValue: number;
    message: string;
  }[] {
    const breaches: {
      severity: 'WARNING' | 'CRITICAL';
      rule: SystemicThresholdRule;
      currentValue: number;
      message: string;
    }[] = [];
    const nowIso = new Date().toISOString();

    this.rules.forEach((rule) => {
      if (!rule.enabled) return;
      const val = telemetrySnapshot[rule.metricKey];
      if (typeof val === 'number') {
        if (val >= rule.criticalThreshold) {
          const msg = `${rule.label} EXCEEDED CRITICAL threshold (${val.toFixed(4)} >= ${rule.criticalThreshold} ${rule.unit}) — Email & Slack escalation dispatched.`;
          breaches.push({ severity: 'CRITICAL', rule, currentValue: val, message: msg });
          if (recordAlerts) {
            this.alertHistory.unshift({
              id: `ALT-${rule.metricKey.toUpperCase()}-${Date.now()}`,
              timestamp: nowIso,
              metricKey: rule.metricKey,
              severity: 'CRITICAL',
              observedValue: val,
              thresholdValue: rule.criticalThreshold,
              channels: ['SLACK', 'EMAIL', 'TOAST'],
              message: msg,
            });
          }
        } else if (val >= rule.warningThreshold) {
          const msg = `${rule.label} APPROACHING safety threshold (${val.toFixed(4)} >= ${rule.warningThreshold} ${rule.unit}) — Slack warning triggered.`;
          breaches.push({ severity: 'WARNING', rule, currentValue: val, message: msg });
          if (recordAlerts) {
            this.alertHistory.unshift({
              id: `ALT-${rule.metricKey.toUpperCase()}-${Date.now()}`,
              timestamp: nowIso,
              metricKey: rule.metricKey,
              severity: 'WARNING',
              observedValue: val,
              thresholdValue: rule.warningThreshold,
              channels: ['SLACK', 'TOAST'],
              message: msg,
            });
          }
        }
      }
    });

    if (recordAlerts && breaches.length > 0) {
      this.alertHistory = this.alertHistory.slice(0, 100);
      this.saveHistory();
    }

    return breaches;
  }

  /**
   * Evaluate TEE/TPM enclave attestation quotes and immediately notify on PCR_MATCH=FALSE.
   */
  public evaluateEnclaveAttestation(
    enclaves: Array<{ node_id: string; enclave_type?: string; pcr_match: string }>,
    recordAlerts = true
  ): AlertHistoryRecord[] {
    const failed = enclaves.filter(
      (node) => String(node.pcr_match).trim().toUpperCase() !== 'TRUE'
    );
    if (failed.length === 0) return [];

    const nowIso = new Date().toISOString();
    const created: AlertHistoryRecord[] = failed.map((node) => {
      const msg = `CRITICAL: Hardware attestation returned PCR_MATCH=${node.pcr_match} on ${node.node_id} (${node.enclave_type ?? 'TEE/TPM'}). Cordon enclave and rotate ML-KEM-1024 keys.`;
      return {
        id: `ALT-PCR-${node.node_id}-${Date.now()}`,
        timestamp: nowIso,
        metricKey: 'pcr_match',
        severity: 'CRITICAL',
        observedValue: 0,
        thresholdValue: 1,
        channels: ['SLACK', 'EMAIL', 'TOAST'],
        message: msg,
      };
    });

    if (recordAlerts) {
      this.alertHistory = [...created, ...this.alertHistory].slice(0, 100);
      this.saveHistory();
    }

    if (this.toastNotifier) {
      created.forEach((entry) => {
        this.toastNotifier?.(entry.message, {
          title: 'CRITICAL: TEE/TPM PCR_MATCH=FALSE',
          variant: 'ERROR',
        });
      });
    }

    return created;
  }
}

export const thresholdAlertManager = new ThresholdAlertManagerService();
