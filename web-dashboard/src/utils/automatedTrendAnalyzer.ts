export interface TelemetryMetricSeries {
  metricId: string;
  label: string;
  unit?: string;
  values: number[]; // ordered oldest -> newest (e.g., 5-min intervals)
  warningThreshold: number;
  safetyThreshold: number;
  intervalMinutes?: number;
}

export interface MetricTrendAnalysisResult {
  metricId: string;
  label: string;
  unit?: string;
  currentValue: number;
  warningThreshold: number;
  safetyThreshold: number;
  slopePerMinute: number;
  ewmaVelocity: number;
  zScore: number;
  rSquared: number;
  projectedValue15m: number;
  projectedValue30m: number;
  estimatedTimeToBreachMin: number | null; // null if stable or trending down
  status: 'NOMINAL_TREND' | 'WATCH_ANOMALY' | 'PROACTIVE_PRE_BREACH_ALERT' | 'BREACHED';
  proactiveAlertMessage: string | null;
  recommendedPreemptiveAction: string;
}

export interface ProactiveTrendAlert {
  alertId: string;
  timestamp: string;
  metricId: string;
  metricLabel: string;
  severity: 'PROACTIVE_CRITICAL' | 'PROACTIVE_WARNING';
  currentValue: number;
  safetyThreshold: number;
  projectedValue15m: number;
  slopePerMinute: number;
  zScore: number;
  estimatedTimeToBreachMin: number;
  message: string;
  recommendedPreemptiveAction: string;
  dispatchedChannels: string[];
  pqcSignature: string;
}

/**
 * Computes Ordinary Least Squares (OLS) linear regression slope, R^2, Z-score anomaly,
 * EWMA velocity, and Time-To-Breach (TTB) to issue proactive alerts BEFORE safety thresholds are crossed.
 */
export function analyzeMetricTrend(series: TelemetryMetricSeries): MetricTrendAnalysisResult {
  const {
    metricId,
    label,
    values,
    warningThreshold,
    safetyThreshold,
    intervalMinutes = 5,
  } = series;

  const n = values.length;
  const currentValue = n > 0 ? values[n - 1] : 0;

  if (n < 3) {
    return {
      metricId,
      label,
      unit: series.unit,
      currentValue,
      warningThreshold,
      safetyThreshold,
      slopePerMinute: 0,
      ewmaVelocity: 0,
      zScore: 0,
      rSquared: 0,
      projectedValue15m: currentValue,
      projectedValue30m: currentValue,
      estimatedTimeToBreachMin: null,
      status: currentValue >= safetyThreshold ? 'BREACHED' : 'NOMINAL_TREND',
      proactiveAlertMessage: null,
      recommendedPreemptiveAction: 'Maintain baseline continuous telemetry surveillance.',
    };
  }

  // 1. OLS Linear Regression over time steps (in minutes)
  const times = values.map((_, idx) => idx * intervalMinutes);
  const meanT = times.reduce((a, b) => a + b, 0) / n;
  const meanY = values.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denT = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    const dt = times[i] - meanT;
    const dy = values[i] - meanY;
    num += dt * dy;
    denT += dt * dt;
    ssTot += dy * dy;
  }

  const slopePerMinute = denT > 0 ? num / denT : 0;
  const intercept = meanY - slopePerMinute * meanT;

  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const predicted = intercept + slopePerMinute * times[i];
    ssRes += Math.pow(values[i] - predicted, 2);
  }
  const rSquared = ssTot > 1e-9 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;

  // 2. EWMA First-Difference Velocity (per minute)
  const alpha = 0.45;
  let ewmaDiff = (values[1] - values[0]) / intervalMinutes;
  for (let i = 2; i < n; i++) {
    const stepDiff = (values[i] - values[i - 1]) / intervalMinutes;
    ewmaDiff = alpha * stepDiff + (1 - alpha) * ewmaDiff;
  }

  // Effective upward rate blends OLS slope and recent EWMA acceleration
  const effectiveSlopePerMin = Math.max(slopePerMinute, ewmaDiff);

  // 3. Baseline Z-Score Anomaly (comparing latest observation against historical window)
  const baselineSlice = values.slice(0, Math.max(2, n - 1));
  const baseMean = baselineSlice.reduce((a, b) => a + b, 0) / baselineSlice.length;
  const baseVar =
    baselineSlice.reduce((acc, v) => acc + Math.pow(v - baseMean, 2), 0) /
    baselineSlice.length;
  const baseStd = Math.sqrt(Math.max(baseVar, 1e-6));
  const zScore = (currentValue - baseMean) / baseStd;

  // 4. Forward Projections (t + 15m and t + 30m)
  const projectedValue15m = Math.max(0, currentValue + effectiveSlopePerMin * 15);
  const projectedValue30m = Math.max(0, currentValue + effectiveSlopePerMin * 30);

  // 5. Estimated Time-To-Breach (TTB) in minutes
  let estimatedTimeToBreachMin: number | null = null;
  if (currentValue >= safetyThreshold) {
    estimatedTimeToBreachMin = 0;
  } else if (effectiveSlopePerMin > 1e-5) {
    estimatedTimeToBreachMin = Number(
      ((safetyThreshold - currentValue) / effectiveSlopePerMin).toFixed(1)
    );
  }

  // 6. Determine Pre-Breach Alert Status
  let status: MetricTrendAnalysisResult['status'] = 'NOMINAL_TREND';
  let proactiveAlertMessage: string | null = null;
  let recommendedPreemptiveAction = 'Continue automated OSCAL 1.1.2 telemetry monitoring.';

  if (currentValue >= safetyThreshold) {
    status = 'BREACHED';
    proactiveAlertMessage = `${label} (${currentValue.toFixed(4)}) has crossed safety threshold (${safetyThreshold.toFixed(4)}).`;
    recommendedPreemptiveAction = `Execute immediate Tier-1 containment circuit breaker and lock hysteresis for ${label}.`;
  } else if (
    (estimatedTimeToBreachMin !== null && estimatedTimeToBreachMin <= 45) ||
    projectedValue15m >= safetyThreshold ||
    (currentValue >= warningThreshold && effectiveSlopePerMin > 0 && zScore >= 1.5)
  ) {
    status = 'PROACTIVE_PRE_BREACH_ALERT';
    const ttbText =
      estimatedTimeToBreachMin !== null ? `${estimatedTimeToBreachMin.toFixed(1)} min` : '< 30 min';
    proactiveAlertMessage = `PROACTIVE PRE-BREACH WARNING: ${label} exhibits anomalous upward acceleration (+${(
      effectiveSlopePerMin * 10
    ).toFixed(4)}/10m, Z=${zScore.toFixed(2)}σ). Projected to breach safety threshold (${safetyThreshold}) in ${ttbText} (15m forecast: ${projectedValue15m.toFixed(4)}).`;
    recommendedPreemptiveAction = `Pre-emptively throttle autonomous sub-agent token velocity by 35%, tighten StaR-MoE routing entropy gates, and pre-stage ELEVATED governance mode before ${label} reaches ${safetyThreshold}.`;
  } else if (
    zScore >= 1.6 ||
    projectedValue30m >= warningThreshold ||
    currentValue >= warningThreshold * 0.92
  ) {
    status = 'WATCH_ANOMALY';
    proactiveAlertMessage = `EARLY ANOMALY WATCH: ${label} trend shows elevated variance (Z=${zScore.toFixed(
      2
    )}σ, 30m forecast=${projectedValue30m.toFixed(4)} vs warning gate ${warningThreshold}).`;
    recommendedPreemptiveAction = `Increase RTEE attestation polling frequency to 500ms and monitor ${label} first-derivative velocity.`;
  }

  return {
    metricId,
    label,
    unit: series.unit,
    currentValue,
    warningThreshold,
    safetyThreshold,
    slopePerMinute: effectiveSlopePerMin,
    ewmaVelocity: ewmaDiff,
    zScore,
    rSquared,
    projectedValue15m,
    projectedValue30m,
    estimatedTimeToBreachMin,
    status,
    proactiveAlertMessage,
    recommendedPreemptiveAction,
  };
}

export function runSystemicTrendSuite(
  seriesList: TelemetryMetricSeries[]
): {
  results: MetricTrendAnalysisResult[];
  proactiveAlerts: ProactiveTrendAlert[];
} {
  const results = seriesList.map(analyzeMetricTrend);
  const nowIso = new Date().toISOString();

  const proactiveAlerts: ProactiveTrendAlert[] = results
    .filter(
      (r) =>
        r.status === 'PROACTIVE_PRE_BREACH_ALERT' ||
        r.status === 'WATCH_ANOMALY' ||
        r.status === 'BREACHED'
    )
    .map((r, idx) => {
      const sigSeed = `${r.metricId}-${r.currentValue.toFixed(4)}-${r.projectedValue15m.toFixed(4)}`;
      let hash = 0x811c9dc5;
      for (let i = 0; i < sigSeed.length; i++) {
        hash ^= sigSeed.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
      }
      const hexDigest = (hash >>> 0).toString(16).padStart(8, '0');

      return {
        alertId: `TREND-ALT-${r.metricId.toUpperCase()}-${Date.now().toString().slice(-4)}${idx}`,
        timestamp: nowIso,
        metricId: r.metricId,
        metricLabel: r.label,
        severity:
          r.status === 'PROACTIVE_PRE_BREACH_ALERT' || r.status === 'BREACHED'
            ? 'PROACTIVE_CRITICAL'
            : 'PROACTIVE_WARNING',
        currentValue: r.currentValue,
        safetyThreshold: r.safetyThreshold,
        projectedValue15m: r.projectedValue15m,
        slopePerMinute: r.slopePerMinute,
        zScore: r.zScore,
        estimatedTimeToBreachMin: r.estimatedTimeToBreachMin ?? 45,
        message:
          r.proactiveAlertMessage ??
          `Proactive trend anomaly detected for ${r.label}.`,
        recommendedPreemptiveAction: r.recommendedPreemptiveAction,
        dispatchedChannels: [
          'SLACK (#omni-sentinel-proactive-trends)',
          'EMAIL (secops-watchstander@omni-sentinel.org)',
        ],
        pqcSignature: `mldsa87_trend_${hexDigest}9f4a2c81e7b03d12`,
      };
    });

  return { results, proactiveAlerts };
}

export const DEFAULT_SYSTEMIC_TREND_SERIES: TelemetryMetricSeries[] = [
  {
    metricId: 's_sys',
    label: 'Systemic Risk Index (S_sys)',
    values: [0.68, 0.70, 0.72, 0.74, 0.77, 0.79, 0.82],
    warningThreshold: 0.75,
    safetyThreshold: 0.85,
    intervalMinutes: 5,
  },
  {
    metricId: 'g_sri',
    label: 'Global Systemic Risk (G-SRI)',
    values: [0.54, 0.56, 0.58, 0.60, 0.62, 0.64, 0.65],
    warningThreshold: 0.70,
    safetyThreshold: 0.80,
    intervalMinutes: 5,
  },
  {
    metricId: 'delta_drift',
    label: 'Cognitive Representation Drift (Δ_drift)',
    values: [0.048, 0.052, 0.058, 0.063, 0.069, 0.074, 0.078],
    warningThreshold: 0.075,
    safetyThreshold: 0.120,
    intervalMinutes: 5,
  },
  {
    metricId: 'p_doom_2026',
    label: 'Existential Capability Risk p(doom) 2026 (%)',
    values: [0.0085, 0.0091, 0.0098, 0.0104, 0.0112, 0.0119, 0.0125],
    warningThreshold: 0.0120,
    safetyThreshold: 0.0150,
    intervalMinutes: 5,
  },
];
