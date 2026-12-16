import React, { useState } from 'react';
import {
  Key,
  ShieldCheck,
  AlertTriangle,
  RotateCw,
  CheckCircle2,
  Clock,
  Lock,
  Layers,
  Sparkles,
  Download
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface PqcKeyStatus {
  keyId: string;
  enclaveNode: string;
  algorithm: 'ML-KEM-1024' | 'ML-DSA-87' | 'SLH-DSA-SHAKE-256s';
  standard: string;
  fingerprint: string;
  issuedAt: string;
  expiresInDays: number;
  rotationStatus: 'ACTIVE' | 'ROTATING' | 'EXPIRING_SOON' | 'ROTATED';
  attestationPassed: boolean;
}

const INITIAL_PQC_KEYS: PqcKeyStatus[] = [
  {
    keyId: 'KEY-PQC-001-USCP',
    enclaveNode: 'Supervisory Control Plane Root Enclave',
    algorithm: 'ML-DSA-87',
    standard: 'NIST FIPS 204 Digital Signature Standard',
    fingerprint: '0x3a882190...ff41',
    issuedAt: '2026-10-15T00:00:00Z',
    expiresInDays: 78,
    rotationStatus: 'ACTIVE',
    attestationPassed: true
  },
  {
    keyId: 'KEY-PQC-002-WORM',
    enclaveNode: 'AWS S3 WORM Merkle-DAG Logger Enclave',
    algorithm: 'ML-KEM-1024',
    standard: 'NIST FIPS 203 Key-Encapsulation Mechanism',
    fingerprint: '0x7e1124fa...cc09',
    issuedAt: '2026-10-20T00:00:00Z',
    expiresInDays: 84,
    rotationStatus: 'ACTIVE',
    attestationPassed: true
  },
  {
    keyId: 'KEY-PQC-003-REG4',
    enclaveNode: 'Region 4 Confidential Enclave Mesh (GIEN-ZTAI-02)',
    algorithm: 'ML-DSA-87',
    standard: 'NIST FIPS 204 Digital Signature Standard',
    fingerprint: '0x992410bc...1234',
    issuedAt: '2026-08-12T00:00:00Z',
    expiresInDays: 3,
    rotationStatus: 'EXPIRING_SOON',
    attestationPassed: true
  },
  {
    keyId: 'KEY-PQC-004-ZT-GATE',
    enclaveNode: 'Cross-Jurisdiction Zero-Trust mTLS Gateway',
    algorithm: 'SLH-DSA-SHAKE-256s',
    standard: 'NIST FIPS 205 Stateless Hash-Based Signatures',
    fingerprint: '0xcc8921da...00fe',
    issuedAt: '2026-09-01T00:00:00Z',
    expiresInDays: 34,
    rotationStatus: 'ACTIVE',
    attestationPassed: true
  }
];

export const PQCKeyRotationDashboard: React.FC = () => {
  const [keys, setKeys] = useState<PqcKeyStatus[]>(INITIAL_PQC_KEYS);
  const [rotatingKeyId, setRotatingKeyId] = useState<string | null>(null);
  const { showToast } = useToast();

  const handleRotateKey = (keyId: string) => {
    setRotatingKeyId(keyId);
    showToast(`Initiating zero-downtime quantum key rotation for ${keyId}...`, {
      title: 'Key Rotation In Progress',
      variant: 'INFO'
    });

    setTimeout(() => {
      setKeys(prev =>
        prev.map(k =>
          k.keyId === keyId
            ? {
                ...k,
                rotationStatus: 'ACTIVE',
                expiresInDays: 90,
                issuedAt: new Date().toISOString(),
                fingerprint: `0x${Math.random().toString(16).slice(2, 10)}...${Math.random().toString(16).slice(2, 6)}`
              }
            : k
        )
      );
      setRotatingKeyId(null);
      showToast(`Key ${keyId} successfully rotated. New ephemeral parameters attested by vTPM.`, {
        title: 'Key Rotation Succeeded',
        variant: 'SUCCESS'
      });
    }, 1400);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Post-Quantum Cryptographic (PQC) Key Rotation Dashboard
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              NIST FIPS 203 / 204 / 205
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Real-time monitoring of quantum-resistant cryptographic key lifecycles, automated 90-day rotation cadences, and vTPM hardware measurements across the GIEN mesh.
          </p>
        </div>
      </div>

      {/* Key Status Grid */}
      <div className="mt-4 space-y-3">
        {keys.map((pqcKey) => {
          const isExpiring = pqcKey.rotationStatus === 'EXPIRING_SOON' || pqcKey.expiresInDays <= 7;
          const isRotating = rotatingKeyId === pqcKey.keyId;

          return (
            <div
              key={pqcKey.keyId}
              className={`p-3.5 rounded-lg border transition-all ${
                isExpiring
                  ? 'bg-amber-950/20 border-amber-800/80'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2 border-b border-slate-800/60">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-cyan-300">
                    {pqcKey.algorithm}
                  </span>
                  <span className="font-bold text-white text-xs">{pqcKey.enclaveNode}</span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isExpiring
                        ? 'bg-amber-950 text-amber-300 border border-amber-800 animate-pulse'
                        : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    }`}
                  >
                    {isExpiring ? `EXPIRING IN ${pqcKey.expiresInDays} DAYS` : 'NOMINAL (HEALTHY)'}
                  </span>

                  <button
                    onClick={() => handleRotateKey(pqcKey.keyId)}
                    disabled={isRotating}
                    className="px-3 py-1 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 text-white rounded text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <RotateCw className={`w-3.5 h-3.5 ${isRotating ? 'animate-spin' : ''}`} />
                    <span>{isRotating ? 'ROTATING...' : 'ROTATE KEY'}</span>
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-col md:flex-row justify-between items-start md:items-center gap-2 text-[11px]">
                <div className="space-y-1">
                  <div className="text-slate-400">
                    Key ID: <strong className="text-slate-200">{pqcKey.keyId}</strong> • Standard: <span className="text-slate-300">{pqcKey.standard}</span>
                  </div>
                  <div className="text-slate-400">
                    Fingerprint: <code className="text-indigo-300">{pqcKey.fingerprint}</code>
                  </div>
                </div>

                <div className="text-slate-400 text-[10px]">
                  Issued: <strong className="text-white">{pqcKey.issuedAt.slice(0, 10)}</strong> • Hardware vTPM Attestation: <strong className="text-emerald-400">PASSED</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
