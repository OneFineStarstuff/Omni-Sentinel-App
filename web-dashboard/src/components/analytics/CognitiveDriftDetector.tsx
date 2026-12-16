import React, { useState, useEffect, useMemo } from 'react';
import {
  BrainCircuit,
  AlertTriangle,
  Activity,
  CheckCircle2,
  RefreshCw,
  Sliders,
  ShieldAlert,
  TrendingUp,
  Zap,
  RotateCcw,
  SlidersHorizontal
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import { StatusBadge } from '../ui/StatusBadge';

export interface CognitiveDriftSample {
  timestamp: string;
  varianceScore: number;    // 0.000 to 0.200 (Output variance / latent drift)
  cosineDisplacement: number; // Cosine distance from baseline embeddings
  entropyDivergence: number;  // Shannon entropy delta
  klDivergence: number;       // Logit KL divergence
  status: 'NOMINAL' | 'WARNING' | 'CRITICAL';
}

interface CognitiveDriftDetectorProps {
  onThresholdBreach?: (isBreached: boolean, currentScore: number) => void;
}

export const CognitiveDriftDetector: React.FC<CognitiveDriftDetectorProps> = ({
  onThresholdBreach
}) => {
  const { showToast } = useToast();
  const [warningThreshold, setWarningThreshold] = useState<number>(0.075);
  const [criticalThreshold, setCriticalThreshold] = useState<number>(0.120);
  
  // Real-time variance samples
  const [samples, setSamples] = useState<CognitiveDriftSample[]>(() => {
    const list: CognitiveDriftSample[] = [];
    const now = Date.now();
    for (let i = 15; i >= 0; i--) {
      const v = +(0.032 + Math.random() * 0.025).toFixed(4);
      list.push({
        timestamp: new Date(now - i * 3000).toLocaleTimeString(),
        varianceScore: v,
        cosineDisplacement: +(v * 0.85).toFixed(4),
        entropyDivergence: +(v * 1.15).toFixed(4),
        klDivergence: +(v * 0.45).toFixed(4),
        status: 'NOMINAL'
      });
    }
    return list;
  });

  const [isSimulatingSpike, setIsSimulatingSpike] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [autoDamping, setAutoDamping] = useState(true);

  // Latest sample
  const latestSample = samples[samples.length - 1];
  const isBreached = latestSample.varianceScore >= warningThreshold;
  const isCritical = latestSample.varianceScore >= criticalThreshold;

  // Inform parent callback
  useEffect(() => {
    if (onThresholdBreach) {
      onThresholdBreach(isBreached, latestSample.varianceScore);
    }
  }, [isBreached, latestSample.varianceScore, onThresholdBreach]);

  // Periodic real-time variance monitoring
  useEffect(() => {
    const interval = setInterval(() => {
      setSamples((prev) => {
        const last = prev[prev.length - 1];
        let nextVariance = 0;

        if (isSimulatingSpike) {
          // Keep variance elevated above threshold for demonstration
          nextVariance = +(0.088 + Math.random() * 0.045).toFixed(4);
        } else {
          // Nominal fluctuation with minor noise
          nextVariance = +(0.030 + (Math.random() - 0.45) * 0.025).toFixed(4);
          if (nextVariance < 0.015) nextVariance = 0.018;
          if (nextVariance > 0.065) nextVariance = 0.062;
        }

        let status: 'NOMINAL' | 'WARNING' | 'CRITICAL' = 'NOMINAL';
        if (nextVariance >= criticalThreshold) status = 'CRITICAL';
        else if (nextVariance >= warningThreshold) status = 'WARNING';

        const newSample: CognitiveDriftSample = {
          timestamp: new Date().toLocaleTimeString(),
          varianceScore: nextVariance,
          cosineDisplacement: +(nextVariance * 0.84).toFixed(4),
          entropyDivergence: +(nextVariance * 1.12).toFixed(4),
          klDivergence: +(nextVariance * 0.42).toFixed(4),
          status
        };

        const updated = [...prev.slice(1), newSample];
        return updated;
      });
    }, 2500);

    return () => clearInterval(interval);
  }, [isSimulatingSpike, warningThreshold, criticalThreshold]);

  // Handle simulating drift surge
  const toggleDriftSurge = () => {
    const nextState = !isSimulatingSpike;
    setIsSimulatingSpike(nextState);
    if (nextState) {
      showToast('⚠️ Simulated Cognitive Drift Surge Initiated: AI Output Variance Exceeding 0.075 Threshold');
    } else {
      showToast('✓ Drift Surge Simulation Cleared: Nominal Attention Temperature Restored');
    }
  };

  // Recalibrate baseline
  const handleRecalibrate = () => {
    setIsCalibrating(true);
    setTimeout(() => {
      setIsCalibrating(false);
      setIsSimulatingSpike(false);
      setSamples((prev) =>
        prev.map((s) => ({
          ...s,
          varianceScore: +(0.024 + Math.random() * 0.012).toFixed(4),
          status: 'NOMINAL'
        }))
      );
      showToast('✓ Baseline Embeddings Recalibrated: Latent Representation Variance Re-centered');
    }, 1200);
  };

  // Compute stats
  const meanVariance = useMemo(() => {
    const sum = samples.reduce((acc, curr) => acc + curr.varianceScore, 0);
    return (sum / samples.length).toFixed(4);
  }, [samples]);

  return (
    <div className={`bg-slate-900 border rounded-xl p-5 font-mono text-xs transition-all duration-300 ${
      isCritical
        ? 'border-rose-500/80 shadow-[0_0_20px_rgba(244,63,94,0.25)]'
        : isBreached
        ? 'border-amber-500/80 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
        : 'border-slate-800'
    }`}>
      {/* Top Banner Alert if Breached */}
      {isBreached && (
        <div className={`mb-4 p-3 rounded-lg border flex items-center justify-between gap-3 animate-pulse ${
          isCritical
            ? 'bg-rose-950/80 border-rose-600 text-rose-200'
            : 'bg-amber-950/80 border-amber-600 text-amber-200'
        }`}>
          <div className="flex items-center gap-2.5">
            <AlertTriangle className={`w-5 h-5 shrink-0 ${isCritical ? 'text-rose-400' : 'text-amber-400'}`} />
            <div>
              <div className="font-bold text-xs uppercase tracking-wider">
                {isCritical ? 'CRITICAL COGNITIVE DRIFT BREACH' : 'ELEVATED OUTPUT VARIANCE DETECTED'}
              </div>
              <div className="text-[11px] opacity-90">
                Model output variance (+{latestSample.varianceScore}) exceeds warning limit (&tau;={warningThreshold}). Attention entropy decoupling in progress.
              </div>
            </div>
          </div>
          <button
            onClick={handleRecalibrate}
            className={`px-2.5 py-1 rounded text-[10px] font-bold border transition-colors shrink-0 ${
              isCritical
                ? 'bg-rose-900 hover:bg-rose-800 border-rose-500 text-white'
                : 'bg-amber-900 hover:bg-amber-800 border-amber-500 text-white'
            }`}
          >
            AUTO-DAMPEN DRIFT
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <BrainCircuit
            className={`w-5 h-5 ${
              isCritical
                ? 'text-rose-400 animate-heartbeat-beat'
                : isBreached
                ? 'text-amber-400 animate-pulse-smooth'
                : 'text-cyan-400 animate-pulse-smooth'
            }`}
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wide">
                REAL-TIME COGNITIVE DRIFT MONITOR
              </h3>
              <StatusBadge
                status={isCritical ? 'CRITICAL' : isBreached ? 'WARNING' : 'LIVE'}
                text={isCritical ? 'CRITICAL DRIFT' : isBreached ? 'THRESHOLD EXCEEDED' : 'LIVE ALIGNED'}
                size="sm"
                live={true}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Continuous sampling of output distribution variance, embedding cosine displacement, and attention logit entropy.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleDriftSurge}
            className={`px-3 py-1.5 rounded border text-[11px] font-bold transition-all flex items-center gap-1.5 ${
              isSimulatingSpike
                ? 'bg-rose-950/80 border-rose-500 text-rose-300'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Simulate sudden AI model output variance surge to test threshold triggers"
          >
            <Zap className={`w-3.5 h-3.5 ${isSimulatingSpike ? 'text-rose-400 animate-spin' : 'text-amber-400'}`} />
            <span>{isSimulatingSpike ? 'STOP SURGE SIM' : 'SIMULATE DRIFT SURGE'}</span>
          </button>

          <button
            onClick={handleRecalibrate}
            disabled={isCalibrating}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 rounded text-[11px] flex items-center gap-1.5 transition-colors disabled:opacity-50"
            title="Recalibrate semantic baseline and re-anchor attention temperatures"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCalibrating ? 'animate-spin' : ''}`} />
            <span>RECALIBRATE</span>
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">Current Variance (&sigma;&sup2;)</div>
          <div className={`text-base font-bold mt-0.5 ${
            isCritical ? 'text-rose-400' : isBreached ? 'text-amber-400' : 'text-cyan-400'
          }`}>
            +{latestSample.varianceScore}
          </div>
          <div className="text-[10px] text-slate-500">Threshold: &le; {warningThreshold}</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">Cosine Displacement (&Delta;)</div>
          <div className="text-base font-bold text-slate-200 mt-0.5">
            +{latestSample.cosineDisplacement}
          </div>
          <div className="text-[10px] text-slate-500">Latent Vector Space</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">Entropy Divergence (H)</div>
          <div className="text-base font-bold text-slate-200 mt-0.5">
            {latestSample.entropyDivergence} nats
          </div>
          <div className="text-[10px] text-slate-500">Shannon Logit Entropy</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase">15-Cycle Mean Variance</div>
          <div className="text-base font-bold text-emerald-400 mt-0.5">
            +{meanVariance}
          </div>
          <div className="text-[10px] text-slate-500">Stability Index: 98.4%</div>
        </div>
      </div>

      {/* Real-time Variance Visualizer Bars */}
      <div>
        <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1.5">
          <span className="flex items-center gap-1">
            <Activity className="w-3 h-3 text-cyan-400" />
            REAL-TIME OUTPUT VARIANCE SPECTROGRAM (LAST 16 EVALUATION CYCLES)
          </span>
          <span className="text-slate-500">Sample Frequency: 2.5s</span>
        </div>

        <div className="h-16 bg-slate-950 rounded-lg border border-slate-800 p-2 flex items-end justify-between gap-1">
          {samples.map((s, idx) => {
            const heightPercent = Math.min(100, Math.max(12, (s.varianceScore / 0.14) * 100));
            const isWarn = s.varianceScore >= warningThreshold;
            const isCrit = s.varianceScore >= criticalThreshold;

            return (
              <div
                key={idx}
                className="flex-1 flex flex-col items-center gap-1 group relative h-full justify-end"
              >
                {/* Bar */}
                <div
                  className={`w-full rounded-t transition-all duration-300 ${
                    isCrit
                      ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                      : isWarn
                      ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.5)]'
                      : 'bg-cyan-500/70 hover:bg-cyan-400'
                  }`}
                  style={{ height: `${heightPercent}%` }}
                />

                {/* Tooltip on hover */}
                <div className="absolute bottom-full mb-1 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                  <div className="bg-slate-950 border border-slate-700 px-2 py-1 rounded text-[9px] text-slate-200 whitespace-nowrap shadow-lg">
                    <div>{s.timestamp}</div>
                    <div className="font-bold text-cyan-300">Variance: +{s.varianceScore}</div>
                    <div className="text-slate-400">Cosine: +{s.cosineDisplacement}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500/70" /> Nominal (&le; {warningThreshold})
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Warning Exceeded (&gt; {warningThreshold})
            </span>
            <span className="flex items-center gap-1 text-rose-400">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Critical Breach (&ge; {criticalThreshold})
            </span>
          </div>

          <span className="text-slate-400">
            Current Status: <strong className={isCritical ? 'text-rose-400' : isBreached ? 'text-amber-400' : 'text-emerald-400'}>
              {latestSample.status}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
};
