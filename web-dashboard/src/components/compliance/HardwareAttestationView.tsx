import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { motion } from 'framer-motion';
import { Cpu, ShieldCheck, KeyRound, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

interface EnclaveSegment {
  id: string;
  label: string;
  architecture: string;
  nodeCount: number;
  pcrMatchCount: number;
  coherencePct: number;
  latencyMs: number;
  firmware: string;
  status: 'HEALTHY' | 'DEGRADED';
}

interface FirmwareCheck {
  component: string;
  version: string;
  pcrRegister: string;
  goldenDigest: string;
  verified: boolean;
}

const ENCLAVE_SEGMENTS: EnclaveSegment[] = [
  {
    id: 'AMD-SEV-SNP',
    label: 'AMD SEV-SNP',
    architecture: 'x86_64 Confidential VM',
    nodeCount: 12,
    pcrMatchCount: 12,
    coherencePct: 99.98,
    latencyMs: 1.18,
    firmware: 'SEV Firmware 1.55 / PSP-2026.10',
    status: 'HEALTHY',
  },
  {
    id: 'INTEL-TDX',
    label: 'Intel TDX 1.5',
    architecture: 'Trust Domain Extensions',
    nodeCount: 12,
    pcrMatchCount: 12,
    coherencePct: 99.96,
    latencyMs: 0.96,
    firmware: 'TDX Module v1.5.08',
    status: 'HEALTHY',
  },
  {
    id: 'INTEL-SGX2',
    label: 'Intel SGX2',
    architecture: 'Enclave EPC 512GB',
    nodeCount: 16,
    pcrMatchCount: 16,
    coherencePct: 99.95,
    latencyMs: 0.88,
    firmware: 'PSW 2.24 + DCAP QE3',
    status: 'HEALTHY',
  },
  {
    id: 'ARM-CCA',
    label: 'ARM CCA / Nitro',
    architecture: 'Realm Management Extension',
    nodeCount: 8,
    pcrMatchCount: 8,
    coherencePct: 99.92,
    latencyMs: 1.24,
    firmware: 'RMM v1.0-rel2',
    status: 'HEALTHY',
  },
  {
    id: 'NVIDIA-CC-GPU',
    label: 'Confidential GPU',
    architecture: 'H100 / B200 CC-On SPDM',
    nodeCount: 16,
    pcrMatchCount: 16,
    coherencePct: 99.94,
    latencyMs: 1.42,
    firmware: 'CC Driver 560.35 / SPDM 1.2',
    status: 'HEALTHY',
  },
  {
    id: 'K8S-VTPM',
    label: 'K8s vTPM 2.0',
    architecture: 'Region-4 Measured Boot',
    nodeCount: 14,
    pcrMatchCount: 13,
    coherencePct: 98.71,
    latencyMs: 148.0,
    firmware: 'swtpm 0.9.0 + liboqs-v3.1.2-ct',
    status: 'DEGRADED',
  },
];

const FIRMWARE_CHECKS: FirmwareCheck[] = [
  {
    component: 'UEFI / Measured Boot Root',
    version: 'GIEN-BIOS-4.2.1-SIGNED',
    pcrRegister: 'PCR[0,1]',
    goldenDigest: '0x9f8e7d6c5b4a...3f2e1d0c',
    verified: true,
  },
  {
    component: 'Hypervisor & Kernel IMA',
    version: 'Linux 6.8.12-rt-gien',
    pcrRegister: 'PCR[4,7]',
    goldenDigest: '0x3b2a1f0e9d8c...7b6a5f4e',
    verified: true,
  },
  {
    component: 'GIEN-ZTAI-02 PQC Library',
    version: 'liboqs-gien-v3.1.2-ct (87% fleet)',
    pcrRegister: 'PCR[11]',
    goldenDigest: '0x7c6b5a4f3e2d...1c0b9a8f',
    verified: true,
  },
  {
    component: 'OPA Gatekeeper Bundle Anchor',
    version: 'opa-bundle-v2.4.184',
    pcrRegister: 'PCR[12]',
    goldenDigest: '0x1e2f3a4b5c6d...7e8f9a0b',
    verified: true,
  },
];

export const HardwareAttestationView: React.FC = () => {
  const { showToast } = useToast();
  const [selectedSegId, setSelectedSegId] = useState<string>('AMD-SEV-SNP');
  const [epochNumber, setEpochNumber] = useState<number>(18492045);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const selectedSegment =
    ENCLAVE_SEGMENTS.find((s) => s.id === selectedSegId) || ENCLAVE_SEGMENTS[0];

  const totalNodes = ENCLAVE_SEGMENTS.reduce((sum, s) => sum + s.nodeCount, 0);
  const matchedNodes = ENCLAVE_SEGMENTS.reduce((sum, s) => sum + s.pcrMatchCount, 0);
  const overallCoherence = ((matchedNodes / totalNodes) * 100).toFixed(2);

  const ringArcs = useMemo(() => {
    const outerRadius = 96;
    const innerRadius = 68;
    const padAngle = 0.04;
    const pieGen = d3
      .pie<EnclaveSegment>()
      .value((d) => d.nodeCount)
      .sort(null)
      .padAngle(padAngle);

    const arcGen = d3
      .arc<d3.PieArcDatum<EnclaveSegment>>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .cornerRadius(4);

    return pieGen(ENCLAVE_SEGMENTS).map((slice) => ({
      segment: slice.data,
      pathD: arcGen(slice) || '',
    }));
  }, []);

  const handleTriggerSweep = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setEpochNumber((prev) => prev + 1);
      setIsRefreshing(false);
      showToast(
        `Completed live RTEE/TPM/vTPM quote sweep for Epoch #${epochNumber + 1}.`,
        {
          title: 'Hardware Attestation Sweep Verified',
          variant: 'SUCCESS',
          detail: `${matchedNodes}/${totalNodes} enclaves matched PCR0–PCR12 golden digests.`,
        }
      );
    }, 450);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="hardware-attestation-view"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-emerald-300">
              Hardware Attestation View — RTEE / TPM 2.0 / vTPM &amp; HSM Health
            </h2>
            <StatusBadge status="ACTIVE" text={`EPOCH #${epochNumber}`} size="sm" />
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Real-time attestation status ring across 78 confidential compute &amp; vTPM enclaves, firmware PCR measurements, and FIPS 140-3 Level 4 HSM root metrics.
          </p>
        </div>
        <button
          type="button"
          onClick={handleTriggerSweep}
          disabled={isRefreshing}
          className="px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-700 font-mono text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          {isRefreshing ? 'POLLING QUOTES...' : 'POLL ATTESTATION EPOCH'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col items-center justify-between space-y-3">
          <div className="w-full flex items-center justify-between font-mono text-[11px] text-slate-400">
            <span>REAL-TIME ATTESTATION RING</span>
            <span className="text-emerald-400 font-bold">
              {matchedNodes}/{totalNodes} PCR_MATCH=TRUE
            </span>
          </div>

          <div className="relative flex items-center justify-center my-1">
            <svg viewBox="-115 -115 230 230" className="w-56 h-56">
              {ringArcs.map(({ segment, pathD }) => {
                const isSelected = segment.id === selectedSegId;
                const fill =
                  segment.status === 'DEGRADED'
                    ? '#f59e0b'
                    : isSelected
                    ? '#34d399'
                    : '#059669';

                return (
                  <path
                    key={segment.id}
                    d={pathD}
                    fill={fill}
                    fillOpacity={isSelected ? 1 : 0.72}
                    stroke={isSelected ? '#ffffff' : '#020617'}
                    strokeWidth={isSelected ? 2 : 1}
                    className="cursor-pointer transition-all duration-200"
                    onClick={() => setSelectedSegId(segment.id)}
                  />
                );
              })}
              <text
                x="0"
                y="-8"
                textAnchor="middle"
                className="fill-emerald-400 font-mono font-bold text-2xl"
              >
                {overallCoherence}%
              </text>
              <text
                x="0"
                y="12"
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[10px]"
              >
                FLEET COHERENCE
              </text>
              <text
                x="0"
                y="28"
                textAnchor="middle"
                className="fill-cyan-300 font-mono text-[9px]"
              >
                EPOCH-{epochNumber}
              </text>
            </svg>
          </div>

          <div className="w-full bg-slate-900/80 border border-slate-800 rounded-lg p-3 font-mono text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-100">{selectedSegment.label}</span>
              <StatusBadge
                status={selectedSegment.status === 'HEALTHY' ? 'VERIFIED' : 'WARNING'}
                text={selectedSegment.status}
                size="sm"
              />
            </div>
            <div className="text-[11px] text-slate-400">
              {selectedSegment.architecture} • {selectedSegment.firmware}
            </div>
            <div className="flex justify-between text-[11px] pt-1 border-t border-slate-800">
              <span className="text-slate-400">
                PCR Match: <strong className="text-emerald-400">{selectedSegment.pcrMatchCount}/{selectedSegment.nodeCount}</strong>
              </span>
              <span className="text-slate-400">
                Quote Latency:{' '}
                <strong className={selectedSegment.latencyMs > 10 ? 'text-amber-400' : 'text-cyan-300'}>
                  {selectedSegment.latencyMs} ms
                </strong>
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between gap-4 font-mono">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-300 uppercase flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Firmware &amp; Measured Boot Integrity Matrix
              </span>
              <span className="text-[11px] text-emerald-400">4 / 4 GOLDEN MATCH</span>
            </div>

            <div className="divide-y divide-slate-800/80 text-xs">
              {FIRMWARE_CHECKS.map((fw) => (
                <div key={fw.component} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <div className="font-bold text-slate-200">{fw.component}</div>
                    <div className="text-[11px] text-slate-400">
                      {fw.version} • {fw.pcrRegister}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-cyan-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                      {fw.goldenDigest}
                    </span>
                    {fw.verified ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300 uppercase flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-cyan-400" />
                FIPS 140-3 Level 4 HSM Cluster Health
              </span>
              <StatusBadge status="NOMINAL" text="TRNG & TAMPER NOMINAL" size="sm" />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">ML-DSA-87 SIGN OPS</div>
                <div className="text-base font-bold text-emerald-400 mt-0.5">8,420 /s</div>
                <div className="text-[10px] text-slate-500">0 FIFO drops</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">ML-KEM-1024 HANDSHAKES</div>
                <div className="text-base font-bold text-cyan-300 mt-0.5">15,680 /s</div>
                <div className="text-[10px] text-slate-500">0.05ms encap</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">ENTROPY / TRNG</div>
                <div className="text-base font-bold text-emerald-400 mt-0.5">7.99 bits/B</div>
                <div className="text-[10px] text-slate-500">NIST SP 800-90B</div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-400">KEY SLOTS SEALED</div>
                <div className="text-base font-bold text-indigo-300 mt-0.5">12 / 12 HSM</div>
                <div className="text-[10px] text-slate-500">0 tamper triggers</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
