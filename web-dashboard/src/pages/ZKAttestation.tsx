import React, { useState } from 'react';
import { Fingerprint, CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { domains } from '../data/mockData';
import { ZKMLProofVerifier } from '../components/compliance/ZKMLProofVerifier';
import { ZKProofVerifier } from '../components/compliance/ZKProofVerifier';
import { HardwareAttestationView } from '../components/compliance/HardwareAttestationView';
import { ZKPComplianceWormTeeAggregator } from '../components/compliance/ZKPComplianceWormTeeAggregator';

export const ZKAttestation = () => {
  const [isVerifierOpen, setIsVerifierOpen] = useState(false);
  const ztDomain = domains.find(d => d.id === '02');
  const zkDomain = domains.find(d => d.id === '03');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
          <Fingerprint className="text-cyan-400" /> ZERO-KNOWLEDGE & ATTESTATION
        </h1>
        <button
          onClick={() => setIsVerifierOpen(true)}
          className="flex items-center gap-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-mono text-xs px-4 py-2 rounded-lg shadow-lg shadow-cyan-950/40 border border-cyan-400/30 transition-all"
        >
          <ShieldCheck className="w-4 h-4 text-cyan-200" />
          VERIFY ZK-SNARK PROOF
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <div className="flex justify-between items-start mb-6">
            <h2 className="text-slate-100 font-semibold">zkML Proof Pipeline</h2>
            <StatusBadge status={zkDomain?.status || 'NOMINAL'} size="sm" />
          </div>
          <div className="space-y-4 font-mono text-sm">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Proving System</span>
              <span className="text-cyan-400">SnarkPack / STARK</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">P99 Latency</span>
              <span className="text-slate-100">1.84s (Target: {"<"} 2.0s)</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">Fair Lending ZK-Proof</span>
              <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> VERIFIED</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 border-l-4 border-l-amber-500">
          <div className="flex justify-between items-start mb-6">
            <h2 className="text-amber-400 font-semibold">Hardware & RTEE Attestation</h2>
            <StatusBadge status={ztDomain?.status || 'DEGRADED'} text="DEGRADED" size="sm" />
          </div>
          <p className="text-slate-400 text-sm mb-4">
            RTEE (Runtime Trusted Execution Environment) attestation density has fallen below the 99.9% threshold in Region 4 due to the ongoing GIEN-ZTAI-02 vulnerability.
          </p>
          <div className="space-y-4 font-mono text-sm">
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">TPM/vTPM Coherence</span>
              <span className="text-slate-100">99.94%</span>
            </div>
            <div className="flex justify-between border-b border-slate-800 pb-2">
              <span className="text-slate-400">RTEE Attestation Density</span>
              <span className="text-amber-400 flex items-center gap-1"><XCircle className="w-3 h-3"/> 98.71% (FAIL)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">GIEN-ZTAI-02 Status</span>
              <span className="bg-amber-900/30 text-amber-400 px-2 py-0.5 rounded text-xs border border-amber-800">REMEDIATION IN PROGRESS</span>
            </div>
          </div>
        </div>
      </div>

      {/* Unified ZKP, AWS S3 Object Lock WORM & TEE/TPM Attestation Aggregator */}
      <ZKPComplianceWormTeeAggregator />

      {/* Real-Time Hardware RTEE/TPM/vTPM Status Ring */}
      <HardwareAttestationView />

      {/* Autonomous zkML Proof Verifier & Statutory Constraint Engine */}
      <ZKMLProofVerifier />

      {/* Interactive ZK-SNARK Local Modal Verifier */}
      <ZKProofVerifier
        isOpen={isVerifierOpen}
        onClose={() => setIsVerifierOpen(false)}
      />
    </div>
  );
};
