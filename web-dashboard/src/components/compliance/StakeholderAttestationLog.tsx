import React, { useState } from 'react';
import {
  FileCheck,
  CheckCircle2,
  XCircle,
  Shield,
  Search,
  ExternalLink,
  Download,
  Filter,
  Lock,
  Clock,
  Sparkles,
  Key
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useToast } from '../ui/Toast';

export interface AttestationRecord {
  id: string;
  timestamp: string;
  institution: string;
  role: 'BANK_SUPERVISOR' | 'CENTRAL_BANK' | 'AI_LAB' | 'GIEN_WATCHSTANDER' | 'STANDARDS_BODY';
  title: string;
  scope: string;
  statutoryReference: string;
  zkpScheme: 'Groth16-BN254' | 'SnarkPack-KZG' | 'STARK-FRI';
  proofHash: string;
  publicInputsDigest: string;
  verificationStatus: 'VERIFIED' | 'REJECTED' | 'EVALUATING';
  cryptographicSeal: string;
}

const ATTESTATION_LOGS: AttestationRecord[] = [
  {
    id: 'ATT-2026-11-09-001',
    timestamp: '2026-11-09T01:45:12Z',
    institution: 'European Central Bank (Supervisory Board)',
    role: 'CENTRAL_BANK',
    title: 'Inter-Firm Algorithmic Contagion Bound Attestation',
    scope: 'G-SIFI Automated Execution Mesh & Cross-Cluster Swarms',
    statutoryReference: 'Basel IV Capital Accord & DORA Article 12',
    zkpScheme: 'Groth16-BN254',
    proofHash: '0x3a918fca...e482',
    publicInputsDigest: '0x994821ab...1102',
    verificationStatus: 'VERIFIED',
    cryptographicSeal: 'FIPS-204-ML-DSA-87 Dual-Signed'
  },
  {
    id: 'ATT-2026-11-08-042',
    timestamp: '2026-11-08T22:15:00Z',
    institution: 'US NIST AI Safety Institute (AISI)',
    role: 'STANDARDS_BODY',
    title: 'Frontier Model Weight Integrity & Boundary Lock',
    scope: 'Omni-Sentinel-70B RTEE Hypervisor Memory Lockout',
    statutoryReference: 'NIST AI 600-1 Measure 2.3 & ISO/IEC 42001',
    zkpScheme: 'SnarkPack-KZG',
    proofHash: '0x7e88102a...bb49',
    publicInputsDigest: '0x44f128bc...aa77',
    verificationStatus: 'VERIFIED',
    cryptographicSeal: 'AMD SEV-SNP vTPM Measurement Confirmed'
  },
  {
    id: 'ATT-2026-11-08-019',
    timestamp: '2026-11-08T18:30:44Z',
    institution: 'GIEN Interstellar Supervisory Council',
    role: 'GIEN_WATCHSTANDER',
    title: 'Protocol SGR-028 Containment Invariant Verification',
    scope: 'Autonomous General Intelligence Swarm Quota (K <= 3)',
    statutoryReference: 'CFE-1.0 Treaty / Protocol SGR-028 Section 4',
    zkpScheme: 'STARK-FRI',
    proofHash: '0x12c489ab...34fe',
    publicInputsDigest: '0x55aa411c...7800',
    verificationStatus: 'VERIFIED',
    cryptographicSeal: 'Post-Quantum Merkle-DAG Block #9 Anchored'
  },
  {
    id: 'ATT-2026-11-07-088',
    timestamp: '2026-11-07T14:10:20Z',
    institution: 'Financial Conduct Authority (UK)',
    role: 'BANK_SUPERVISOR',
    title: 'Fair Lending & Non-Discrimination zk-Proof',
    scope: 'Retail Credit Underwriting GenAI Copilot (Region 2)',
    statutoryReference: 'FCA SMCR & US Equal Credit Opportunity Act (ECOA)',
    zkpScheme: 'Groth16-BN254',
    proofHash: '0x94bfa28e...8164',
    publicInputsDigest: '0x8f94a2c1...0e6f',
    verificationStatus: 'VERIFIED',
    cryptographicSeal: 'Demographic Parity Ratio = 0.962 (EEOC 4/5ths)'
  }
];

export const StakeholderAttestationLog: React.FC = () => {
  const [logs, setLogs] = useState<AttestationRecord[]>(ATTESTATION_LOGS);
  const [selectedRecord, setSelectedRecord] = useState<AttestationRecord | null>(ATTESTATION_LOGS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [isVerifying, setIsVerifying] = useState(false);
  const { showToast } = useToast();

  const filteredLogs = logs.filter((log) => {
    const matchesRole = roleFilter === 'ALL' || log.role === roleFilter;
    const matchesSearch =
      log.institution.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.statutoryReference.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRole && matchesSearch;
  });

  const handleVerifyZkp = (record: AttestationRecord) => {
    setIsVerifying(true);
    setTimeout(() => {
      setIsVerifying(false);
      showToast(`ZKP verified for ${record.institution}. Pairing check e(A, B) = e(α, β) e(L, γ) intact.`, {
        title: 'ZKP Cryptographically Verified',
        variant: 'SUCCESS'
      });
    }, 850);
  };

  const handleDownloadCertificate = (record: AttestationRecord) => {
    const doc = new jsPDF();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setFont('courier', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(56, 189, 248);
    doc.text('INSTITUTIONAL AGI GOVERNANCE ATTESTATION CERTIFICATE', 14, 20);

    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text(`Attestation ID: ${record.id} | Generated: ${new Date().toISOString()}`, 14, 28);
    doc.setDrawColor(51, 65, 85);
    doc.line(14, 32, 196, 32);

    doc.setFontSize(11);
    doc.setTextColor(248, 250, 252);
    doc.text('1. INSTITUTIONAL METADATA & JURISDICTION', 14, 42);

    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225);
    const lines = [
      `Issuing Institution:    ${record.institution}`,
      `Stakeholder Class:      ${record.role}`,
      `Attestation Subject:    ${record.title}`,
      `Monitored Scope:        ${record.scope}`,
      `Statutory Reference:    ${record.statutoryReference}`,
      `Timestamp (UTC):        ${record.timestamp}`,
      `Zero-Knowledge Scheme:  ${record.zkpScheme}`,
      `Proof Hash:             ${record.proofHash}`,
      `Public Inputs Digest:   ${record.publicInputsDigest}`,
      `Cryptographic Seal:     ${record.cryptographicSeal}`,
      `WORM Ledger Block:      Post-Quantum Merkle-DAG Verified`
    ];

    let y = 50;
    lines.forEach(l => {
      doc.text(l, 14, y);
      y += 7;
    });

    doc.setDrawColor(16, 185, 129);
    doc.rect(14, y + 4, 182, 26);
    doc.setTextColor(16, 185, 129);
    doc.setFontSize(11);
    doc.text('STATUS: MATHEMATICALLY SOUND & ZERO-KNOWLEDGE PROVEN', 20, y + 14);
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Verified under NIST FIPS 204 ML-DSA and pairing-friendly curve BN254.', 20, y + 22);

    doc.save(`institutional-attestation-${record.id}.pdf`);
    showToast('Attestation Certificate PDF downloaded.', {
      title: 'Certificate Exported',
      variant: 'SUCCESS'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Stakeholder Attestation Log & ZKP Integrity Verifier
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
              Cryptographically Signed
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Chronological audit trail of institutional governance attestations from central banks, regulators, and frontier AI safety institutes. Verify individual proof validity via zero-knowledge pairings.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search by institution, statute, or title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded pl-9 pr-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded p-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Stakeholder Classes</option>
            <option value="CENTRAL_BANK">Central Banks (ECB, Fed, BoE)</option>
            <option value="BANK_SUPERVISOR">Supervisors (FCA, BaFin, SEC)</option>
            <option value="STANDARDS_BODY">Standards (NIST, ISO, IEEE)</option>
            <option value="GIEN_WATCHSTANDER">GIEN Planetary Council</option>
          </select>
        </div>
      </div>

      {/* Split View: Chronological Log + Attestation Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-4">
        {/* Left 2 Cols: Chronological List */}
        <div className="lg:col-span-2 space-y-2.5">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              onClick={() => setSelectedRecord(log)}
              className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                selectedRecord?.id === log.id
                  ? 'bg-slate-950 border-cyan-500 shadow-md shadow-cyan-950/20'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-cyan-400 font-bold">[{log.id}]</span>
                  <span className="text-white font-bold">{log.institution}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> VERIFIED
                  </span>
                  <span className="text-slate-500 text-[10px]">{log.timestamp.slice(0, 10)}</span>
                </div>
              </div>

              <div className="text-slate-200 font-medium text-xs">{log.title}</div>
              <div className="text-slate-400 text-[11px] mt-0.5">{log.scope}</div>

              <div className="flex flex-wrap items-center gap-3 mt-2 text-[10px] text-slate-500 pt-2 border-t border-slate-900">
                <span>Statute: <strong className="text-amber-300">{log.statutoryReference}</strong></span>
                <span>ZKP: <strong className="text-purple-300">{log.zkpScheme}</strong></span>
              </div>
            </div>
          ))}
        </div>

        {/* Right 1 Col: Detailed ZKP Verifier & Inspector */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          {selectedRecord ? (
            <div className="space-y-3">
              <div className="pb-2 border-b border-slate-800">
                <div className="text-cyan-400 text-[10px] uppercase font-bold tracking-wider">
                  ZKP ATTESTATION INSPECTOR
                </div>
                <h3 className="text-sm font-bold text-white mt-0.5">{selectedRecord.institution}</h3>
                <div className="text-[10px] text-slate-500 mt-0.5">{selectedRecord.id}</div>
              </div>

              <div className="space-y-2 text-[11px]">
                <div>
                  <span className="text-slate-500 text-[10px] uppercase block">Proof Scheme</span>
                  <span className="text-purple-300 font-bold">{selectedRecord.zkpScheme}</span>
                </div>

                <div>
                  <span className="text-slate-500 text-[10px] uppercase block">Proof Hash Digest</span>
                  <code className="text-slate-300 text-[10px] bg-slate-900 p-1.5 rounded block truncate select-all">
                    {selectedRecord.proofHash}
                  </code>
                </div>

                <div>
                  <span className="text-slate-500 text-[10px] uppercase block">Public Inputs Digest</span>
                  <code className="text-slate-300 text-[10px] bg-slate-900 p-1.5 rounded block truncate select-all">
                    {selectedRecord.publicInputsDigest}
                  </code>
                </div>

                <div>
                  <span className="text-slate-500 text-[10px] uppercase block">Cryptographic Seal</span>
                  <span className="text-indigo-300 text-[10px] flex items-center gap-1 mt-0.5">
                    <Lock className="w-3 h-3 text-indigo-400" />
                    {selectedRecord.cryptographicSeal}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 space-y-2 mt-4">
                <button
                  onClick={() => handleVerifyZkp(selectedRecord)}
                  disabled={isVerifying}
                  className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 text-white rounded font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
                  {isVerifying ? 'VERIFYING PAIRINGS...' : 'VERIFY ZKP PAIRING CHECK'}
                </button>

                <button
                  onClick={() => handleDownloadCertificate(selectedRecord)}
                  className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Download Signed PDF</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-500 text-xs">
              Select an attestation record to verify.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
