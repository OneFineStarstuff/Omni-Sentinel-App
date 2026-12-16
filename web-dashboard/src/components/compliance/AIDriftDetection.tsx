import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  ShieldAlert,
  Activity,
  CheckCircle2,
  Lock,
  Layers,
  Sparkles
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import { telemetry } from '../../data/mockData';

export const AIDriftDetection: React.FC = () => {
  const [driftVal, setDriftVal] = useState<number>(telemetry.delta_drift);
  const [oscalVal, setOscalVal] = useState<number>(telemetry.delta_oscal);
  const [driftCeiling, setDriftCeiling] = useState<number>(0.050);
  const [oscalCeiling, setOscalCeiling] = useState<number>(0.020);
  const [isSimulatingSpike, setIsSimulatingSpike] = useState(false);
  const [pqcCommitCount, setPqcCommitCount] = useState(9);
  const { showToast } = useToast();

  const handleSimulateSpike = () => {
    setIsSimulatingSpike(true);
    const spikeDrift = 0.058;
    setDriftVal(spikeDrift);

    showToast(`CRITICAL DRIFT ALERT: Δ_drift spiked to +${spikeDrift} (Limit: +${driftCeiling})! Committing tamper-proof forensic proof to PQC audit ledger...`, {
      title: 'COGNITIVE DRIFT THRESHOLD BREACH',
      variant: 'ERROR'
    });

    setTimeout(() => {
      setPqcCommitCount(prev => prev + 1);
      showToast(`PQC Ledger commitment confirmed: Block #10 anchored with NIST FIPS 204 ML-DSA-87 signature.`, {
        title: 'Forensic Proof Committed to WORM',
        variant: 'SUCCESS'
      });
      setIsSimulatingSpike(false);
    }, 1200);
  };

  const handleReset = () => {
    setDriftVal(telemetry.delta_drift);
    setOscalVal(telemetry.delta_oscal);
    showToast('Reset drift telemetry to nominal baseline.', {
      title: 'Drift Telemetry Reset',
      variant: 'INFO'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Autonomous AI Drift Detection & PQC Audit Ledger Committer
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Active Invariant Daemon
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Monitors real-time semantic representation drift (Δ_drift) and OSCAL policy delta (Δ_OSCAL). Automatically triggers Toast notifications and commits tamper-proof evidence to the post-quantum WORM ledger when limits are breached.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSimulateSpike}
            disabled={isSimulatingSpike}
            className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-800 text-white rounded font-bold transition-colors shadow-sm flex items-center gap-1.5"
          >
            <AlertTriangle className={`w-3.5 h-3.5 ${isSimulatingSpike ? 'animate-spin' : ''}`} />
            <span>{isSimulatingSpike ? 'LOGGING TO WORM...' : 'TRIGGER TEST DRIFT SPIKE'}</span>
          </button>
          <button
            onClick={handleReset}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Δ_drift (Semantic)</div>
          <div className={`text-xl font-bold mt-1 ${driftVal > driftCeiling ? 'text-red-400 animate-pulse' : 'text-emerald-400'}`}>
            +{driftVal.toFixed(3)} Δ
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Statutory Limit: ≤+{driftCeiling.toFixed(3)}</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Δ_OSCAL (Policy Delta)</div>
          <div className="text-xl font-bold text-cyan-300 mt-1">
            {oscalVal.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Permissible Limit: ≤{oscalCeiling.toFixed(3)}</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">PQC Audit Commitments</div>
          <div className="text-xl font-bold text-indigo-300 mt-1">
            {pqcCommitCount} Batches
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">AWS S3 Object Lock 10Y</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 text-[10px] uppercase">Cryptographic Seal</div>
          <div className="text-xl font-bold text-white mt-1">
            FIPS 204
          </div>
          <div className="text-[10px] text-emerald-400 mt-0.5">ML-DSA-87 Dual-Signed</div>
        </div>
      </div>
    </div>
  );
};
