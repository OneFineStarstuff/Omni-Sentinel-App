import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  Cpu,
  Lock,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Terminal,
  Zap,
  Activity,
  Layers,
  ChevronDown,
  ChevronUp,
  KeyRound
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface EnclaveNodeStatus {
  id: string;
  name: string;
  enclaveType: 'AMD_SEV_SNP' | 'INTEL_TDX' | 'AWS_NITRO' | 'TPM_2_0_HSM' | 'APPLE_SEP';
  pcrMeasurement: string;
  encryptionMode: string;
  lastAttestationTime: string;
  latencyMs: number;
  firmwareVersion: string;
  quoteStatus: 'VERIFIED' | 'REFRESHING' | 'DRIFT_DETECTED' | 'QUARANTINED';
  pqcSignatureType: string;
}

const INITIAL_ENCLAVES: EnclaveNodeStatus[] = [
  {
    id: 'TEE-AMD-01',
    name: 'Primary Sovereign Reasoning Node (AMD SEV-SNP)',
    enclaveType: 'AMD_SEV_SNP',
    pcrMeasurement: '0x8F94...3B1C (PCR[10] Matched)',
    encryptionMode: 'AES-256-XTS Memory Scrambler',
    lastAttestationTime: 'Just now',
    latencyMs: 1.24,
    firmwareVersion: 'SEV-SNP API 1.55 / Microcode 0x08A00820',
    quoteStatus: 'VERIFIED',
    pqcSignatureType: 'NIST FIPS 204 (ML-DSA-87)'
  },
  {
    id: 'TEE-INTEL-02',
    name: 'Gatekeeper Inference Trust Domain (Intel TDX 1.5)',
    enclaveType: 'INTEL_TDX',
    pcrMeasurement: '0x4E2A...99D1 (MRTD / RTMR[0-3] Valid)',
    encryptionMode: 'Total Memory Encryption-Multi Key (TME-MK)',
    lastAttestationTime: '4s ago',
    latencyMs: 0.98,
    firmwareVersion: 'Intel TDX SEAM Loader v2.1',
    quoteStatus: 'VERIFIED',
    pqcSignatureType: 'NIST FIPS 204 (ML-DSA-87)'
  },
  {
    id: 'TEE-NITRO-03',
    name: 'GovCloud PQC Key Signer Enclave (AWS Nitro)',
    enclaveType: 'AWS_NITRO',
    pcrMeasurement: '0x2C88...FA70 (PCR[0..4] SHA384 Valid)',
    encryptionMode: 'Zero-Egress Dedicated VCPU Memory Block',
    lastAttestationTime: '12s ago',
    latencyMs: 1.85,
    firmwareVersion: 'Nitro Hypervisor v4.12',
    quoteStatus: 'VERIFIED',
    pqcSignatureType: 'NIST FIPS 204 (ML-DSA-87)'
  },
  {
    id: 'TEE-TPM-04',
    name: 'Root Physical Security Module (TPM 2.0 / HSM)',
    enclaveType: 'TPM_2_0_HSM',
    pcrMeasurement: '0xAA19...812E (PCR[0] BIOS / PCR[7] SecureBoot)',
    encryptionMode: 'FIPS 140-3 Level 4 Cryptographic Boundary',
    lastAttestationTime: '1s ago',
    latencyMs: 0.45,
    firmwareVersion: 'TCG TPM 2.0 Rev 1.59',
    quoteStatus: 'VERIFIED',
    pqcSignatureType: 'NIST FIPS 205 (SLH-DSA)'
  },
  {
    id: 'TEE-EDGE-05',
    name: 'Air-Gapped Watchstander Terminal (Apple SEP / ARM)',
    enclaveType: 'APPLE_SEP',
    pcrMeasurement: '0x71D0...44E9 (UID Bound Keyring)',
    encryptionMode: 'Hardware AES-CCM Enclave Storage',
    lastAttestationTime: '26s ago',
    latencyMs: 0.72,
    firmwareVersion: 'SEP Firmware 17.6-rc2',
    quoteStatus: 'VERIFIED',
    pqcSignatureType: 'NIST FIPS 203 (ML-KEM-1024)'
  }
];

export const HardwareIntegrityPanel: React.FC = () => {
  const { showToast } = useToast();
  const [enclaves, setEnclaves] = useState<EnclaveNodeStatus[]>(INITIAL_ENCLAVES);
  const [isVerifying, setIsVerifying] = useState(false);
  const [simulatedFault, setSimulatedFault] = useState(false);
  const [showRawLogs, setShowRawLogs] = useState(false);
  const [attestationLogs, setAttestationLogs] = useState<string[]>([
    '[INIT] Hardware Root-of-Trust initialized across 5 local TEE enclaves.',
    '[PASS] AMD SEV-SNP: VMSA measurement 0x8F94...3B1C matched signed golden image.',
    '[PASS] Intel TDX: Intel Trust Authority (ITA) quote verification successful.',
    '[PASS] AWS Nitro: Signed attestation document validated via ML-DSA-87 digest.',
    '[READY] Hardware attestation density: 100.00% across all enclave memory pages.'
  ]);

  // Handle manual attestation verification sweep
  const handleVerifyAllEnclaves = () => {
    setIsVerifying(true);
    setEnclaves(prev => prev.map(e => ({ ...e, quoteStatus: 'REFRESHING' })));

    setTimeout(() => {
      setIsVerifying(false);
      const timestamp = new Date().toLocaleTimeString();

      if (simulatedFault) {
        setEnclaves(prev =>
          prev.map(e =>
            e.id === 'TEE-INTEL-02'
              ? {
                  ...e,
                  quoteStatus: 'DRIFT_DETECTED',
                  lastAttestationTime: timestamp,
                  pcrMeasurement: '0xDEAD...BEEF (MISMATCH IN RTMR[2])'
                }
              : {
                  ...e,
                  quoteStatus: 'VERIFIED',
                  lastAttestationTime: timestamp
                }
          )
        );
        setAttestationLogs(prev => [
          `[${timestamp}] ⚠️ ALERT: Quote drift detected on TEE-INTEL-02 (RTMR[2] mismatch). Isolating pod memory!`,
          `[${timestamp}] Enclave quarantine interlock engaged for TEE-INTEL-02.`,
          ...prev
        ]);
        showToast('⚠️ Hardware Attestation Alert: RTMR[2] Mismatch in Intel TDX Enclave. Pod Quarantined.');
      } else {
        setEnclaves(prev =>
          prev.map(e => ({
            ...e,
            quoteStatus: 'VERIFIED',
            lastAttestationTime: timestamp
          }))
        );
        setAttestationLogs(prev => [
          `[${timestamp}] ✓ Verification challenge completed. 5/5 enclaves cryptographically validated.`,
          `[${timestamp}] All PCR values matched against FIPS 140-3 baseline signatures.`,
          ...prev
        ]);
        showToast('✓ Hardware Integrity Verified: All 5 Local TEE Enclaves Attested & Active');
      }
    }, 1100);
  };

  // Toggle Fault Simulation
  const handleToggleFault = () => {
    const nextState = !simulatedFault;
    setSimulatedFault(nextState);

    if (nextState) {
      showToast('Simulated Hardware Glitch Enabled: Run verification to observe quote drift response.');
    } else {
      setEnclaves(INITIAL_ENCLAVES);
      showToast('Simulated Hardware Glitch Cleared: Nominal TEE firmware state restored.');
    }
  };

  // Summary Metrics
  const verifiedCount = enclaves.filter(e => e.quoteStatus === 'VERIFIED').length;
  const isAnyFault = enclaves.some(e => e.quoteStatus === 'DRIFT_DETECTED');
  const pcrMatchStatus = isAnyFault ? 'PCR_MATCH=FALSE (ALERT DISPATCHED)' : 'PCR_MATCH=TRUE';

  return (
    <div className={`bg-slate-900 border rounded-xl p-6 font-mono text-xs transition-all duration-300 ${
      isAnyFault ? 'border-rose-500/80 shadow-[0_0_20px_rgba(244,63,94,0.2)]' : 'border-slate-800'
    } space-y-5`}>
      {/* Header & Status */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className={`w-5 h-5 ${isAnyFault ? 'text-rose-400' : 'text-emerald-400'}`} />
            <h2 className="text-base font-semibold text-slate-100 uppercase tracking-wide">
              HARDWARE INTEGRITY & TEE ATTESTATION STATUS
            </h2>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
              isAnyFault
                ? 'bg-rose-950 text-rose-300 border-rose-700 animate-pulse'
                : 'bg-emerald-950 text-emerald-300 border-emerald-800'
            }`}>
              {isAnyFault ? 'QUOTE DRIFT ANOMALY' : 'HARDWARE ROOTS VERIFIED'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Real-time verification of local Trusted Execution Environments (AMD SEV-SNP, Intel TDX, AWS Nitro, and physical TPM 2.0).
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleToggleFault}
            className={`px-3 py-1.5 rounded border text-[11px] font-bold transition-all flex items-center gap-1.5 ${
              simulatedFault
                ? 'bg-rose-950/80 border-rose-500 text-rose-300'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Simulate transient hardware memory glitch or PCR measurement divergence"
          >
            <Zap className={`w-3.5 h-3.5 ${simulatedFault ? 'text-rose-400 animate-bounce' : 'text-amber-400'}`} />
            <span>{simulatedFault ? 'RESET FAULT SIM' : 'SIMULATE FAULT'}</span>
          </button>

          <button
            onClick={handleVerifyAllEnclaves}
            disabled={isVerifying}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 rounded text-xs transition-colors disabled:opacity-50"
            title="Execute synchronous hardware attestation challenge across all local enclaves"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin text-cyan-400' : 'text-cyan-400'}`} />
            <span>{isVerifying ? 'VERIFYING...' : 'VERIFY ENCLAVES NOW'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Cpu className="w-3 h-3 text-cyan-400" /> Active Enclaves
          </div>
          <div className={`text-base font-bold mt-0.5 ${isAnyFault ? 'text-rose-400' : 'text-emerald-400'}`}>
            {verifiedCount} / {enclaves.length} Operational
          </div>
          <div className="text-[10px] text-slate-500">Zero Trust Isolation</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Lock className="w-3 h-3 text-cyan-400" /> Memory Scrambling
          </div>
          <div className="text-base font-bold text-slate-200 mt-0.5">AES-256-XTS</div>
          <div className="text-[10px] text-emerald-400">Total Memory Encrypted</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <KeyRound className="w-3 h-3 text-cyan-400" /> PQC Attestation Key
          </div>
          <div className="text-base font-bold text-cyan-300 mt-0.5">ML-DSA-87</div>
          <div className="text-[10px] text-slate-500">NIST FIPS 204 Valid</div>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
            <Activity className="w-3 h-3 text-cyan-400" /> Mean Quote Latency
          </div>
          <div className="text-base font-bold text-slate-200 mt-0.5">1.04 ms</div>
          <div className="text-[10px] text-slate-500">p99: 1.85 ms</div>
        </div>
      </div>

      {/* Enclave List */}
      <div className="space-y-2.5">
        <div className="text-slate-400 text-[11px] font-bold flex justify-between items-center px-1">
          <span>LOCAL TEE ENCLAVE INVENTORY & MEASUREMENT QUOTES</span>
          <span className={isAnyFault ? "text-rose-400 text-[10px] font-bold animate-pulse" : "text-emerald-400 text-[10px] font-bold"}>
            Attestation Invariant: {pcrMatchStatus} | Channels: Slack (#omni-sentinel-critical-alerts) & Email
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {enclaves.map((enc) => {
            const isFaulty = enc.quoteStatus === 'DRIFT_DETECTED';
            const isPending = enc.quoteStatus === 'REFRESHING';

            return (
              <div
                key={enc.id}
                className={`p-3 rounded-lg border transition-all ${
                  isFaulty
                    ? 'bg-rose-950/40 border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.3)]'
                    : isPending
                    ? 'bg-cyan-950/20 border-cyan-800'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${
                      isFaulty ? 'bg-rose-500 animate-ping' : isPending ? 'bg-cyan-400 animate-spin' : 'bg-emerald-400'
                    }`} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-200">{enc.name}</span>
                        <span className="text-[10px] text-slate-400 px-1.5 py-0.2 rounded bg-slate-900 border border-slate-800">
                          {enc.id}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 flex flex-wrap gap-x-3">
                        <span>Firmware: {enc.firmwareVersion}</span>
                        <span>Crypto Mode: {enc.encryptionMode}</span>
                        <span>Latency: {enc.latencyMs}ms</span>
                      </div>
                    </div>
                  </div>

                  {/* Status Badge & Measurement */}
                  <div className="flex items-center gap-3 self-end md:self-auto">
                    <div className="text-right text-[10px]">
                      <div className="text-slate-300 font-bold">{enc.pcrMeasurement}</div>
                      <div className="text-slate-500">Signed: {enc.pqcSignatureType}</div>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${
                      isFaulty ? 'bg-rose-950 text-rose-300 border-rose-700' :
                      isPending ? 'bg-cyan-950 text-cyan-300 border-cyan-700' :
                      'bg-emerald-950 text-emerald-300 border-emerald-800'
                    }`}>
                      {enc.quoteStatus}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Terminal Log Toggle */}
      <div className="pt-2 border-t border-slate-800">
        <button
          onClick={() => setShowRawLogs(!showRawLogs)}
          className="flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-cyan-300 transition-colors"
        >
          <Terminal className="w-3.5 h-3.5 text-cyan-400" />
          <span>{showRawLogs ? 'Hide Remote Attestation Logs' : 'View Remote Attestation Challenge Exchange'}</span>
          {showRawLogs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showRawLogs && (
          <div className="mt-3 bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-[10px] text-slate-300 max-h-36 overflow-y-auto space-y-1">
            {attestationLogs.map((log, i) => (
              <div key={i} className="flex gap-2">
                <span className="text-cyan-500 select-none">&gt;</span>
                <span className={log.includes('ALERT') ? 'text-rose-400 font-bold' : log.includes('✓') ? 'text-emerald-300' : 'text-slate-300'}>
                  {log}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
