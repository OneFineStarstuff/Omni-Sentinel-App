import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Shield, Lock, Activity, Database, ArrowRight, Copy, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Fuse from 'fuse.js';
import { GLOBAL_SEARCH_CATALOG } from '../../utils/globalSearchCatalog';

interface SearchResult {
  id: string;
  type: 'WORM_ANCHOR' | 'PQC_ATTESTATION' | 'STRESS_EVENT' | 'COMPLIANCE_LOG' | 'POLICY_LOG';
  hash: string;
  timestamp: string;
  title: string;
  route: string;
  status: string;
  algo: string;
}

const mockSearchIndex: SearchResult[] = [
  {
    id: 'WORM-001',
    type: 'WORM_ANCHOR',
    hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    timestamp: '2026-09-02T09:00:00Z',
    title: 'WORM Batch Commitment (AWS S3 Object Lock Legal Hold)',
    route: '/pqc',
    status: 'COMMITTED',
    algo: 'ML-DSA-87 (FIPS 204)'
  },
  {
    id: 'WORM-002',
    type: 'WORM_ANCHOR',
    hash: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    timestamp: '2026-09-02T08:00:00Z',
    title: 'Constitutional Invariant Snapshot Anchor',
    route: '/pqc',
    status: 'COMMITTED',
    algo: 'ML-DSA-87 (FIPS 204)'
  },
  {
    id: 'WORM-003',
    type: 'WORM_ANCHOR',
    hash: '5d41402abc4b2a76b9719d911017c592b024479abec7f8f947ee19ae5d6b4999',
    timestamp: '2026-09-02T07:00:00Z',
    title: 'SLH-DSA Hash-Based Merkle Leaf Checkpoint',
    route: '/pqc',
    status: 'COMMITTED',
    algo: 'SLH-DSA-SHAKE-256s (FIPS 205)'
  },
  {
    id: 'ATTEST-384',
    type: 'PQC_ATTESTATION',
    hash: 'ecdsa_p384_7a2b9f3408c14a99bc32e9102431fa',
    timestamp: '2026-09-04T23:15:00Z',
    title: 'Zero-Trust Guardian Node Attestation',
    route: '/attestation',
    status: 'VERIFIED',
    algo: 'ECDSA_P384 + ML-KEM-1024'
  },
  {
    id: 'ATTEST-385',
    type: 'PQC_ATTESTATION',
    hash: 'ecdsa_p384_8c1a4e1259db81320cfab51934ba01',
    timestamp: '2026-09-03T23:15:00Z',
    title: 'Autonomous Agent Sub-Mesh Identity Checkpoint',
    route: '/attestation',
    status: 'VERIFIED',
    algo: 'ECDSA_P384 + ML-KEM-1024'
  },
  {
    id: 'STRESS-042',
    type: 'STRESS_EVENT',
    hash: '0x7c91a0ff882b414902cd93883a9104b281f6e1',
    timestamp: '2026-09-22T14:30:00Z',
    title: 'DRILL-042: Liquidity Shock Cascade Anomaly',
    route: '/sdt',
    status: 'CONTAINED',
    algo: 'zk-STARK'
  },
  {
    id: 'STRESS-047',
    type: 'STRESS_EVENT',
    hash: '0xfa9401bfd90183acbe1038472910aa6719b023',
    timestamp: '2026-09-25T03:12:00Z',
    title: 'DRILL-047: Civilizational Mesh Cascade Breach Telemetry',
    route: '/sdt',
    status: 'CONDITIONAL PASS',
    algo: 'zk-SNARK'
  },
  {
    id: 'PROMPT-001',
    type: 'POLICY_LOG',
    hash: '0x99a184bfde90214a7812bc8901aa7432f9104',
    timestamp: '2026-09-18T21:00:00Z',
    title: 'EAIP Supervisory PromptArchitect Template v2.4.1',
    route: '/prompt-architect',
    status: 'VERIFIED',
    algo: 'ML-DSA-87 (FIPS 204)'
  },
  {
    id: 'GSRI-MONITOR-001',
    type: 'STRESS_EVENT',
    hash: '0x5ec8ba11b004d31df89a1024bc99a182049182390abcef192834',
    timestamp: '2026-09-19T20:55:00Z',
    title: 'G-SRI & pqc_worm_logger AWS S3 Object Lock Real-Time Monitor',
    route: '/gsri-pqc-monitor',
    status: 'ACTIVE_SURVEILLANCE',
    algo: 'SHA3-384 + ML-DSA-87'
  },
  {
    id: 'FORECAST-001',
    type: 'POLICY_LOG',
    hash: '0x55f9810a992bc01874ea34102948bb019487c',
    timestamp: '2026-09-18T21:10:00Z',
    title: 'Monte Carlo 90-Day Systemic Risk Trajectory Forecast',
    route: '/forecaster',
    status: 'COMPUTED',
    algo: 'Monte Carlo N=10,000'
  },
  {
    id: 'COMP-091',
    type: 'COMPLIANCE_LOG',
    hash: 'sha384-991f8b3c48a72b9015c9ea34b0711902f5a8990c',
    timestamp: '2026-09-17T12:00:00Z',
    title: 'OSCAL Daily Automated Compliance Snapshot',
    route: '/compliance',
    status: 'COMPLIANT',
    algo: 'SHA-384 / ML-DSA'
  },
  {
    id: 'AAP-1-PROFILE',
    type: 'POLICY_LOG',
    hash: '0x39a1c02948bb019487c55f9810a992bc01874ea3410',
    timestamp: '2026-09-20T01:30:00Z',
    title: 'AGI Assurance Profile (AAP-1) & CI-0 to CI-5 Claims Registry',
    route: '/aap-assurance',
    status: 'VERIFIED',
    algo: 'zk-SNARK + ML-DSA-87'
  },
  {
    id: 'IASOS-GOV-001',
    type: 'POLICY_LOG',
    hash: '0x8819283401928374829102938475829102938475829',
    timestamp: '2026-09-20T01:35:00Z',
    title: 'Integrated AGI Supervisory OS (IASOS) & M0–M5 Material Change Engine',
    route: '/supervisory-governance',
    status: 'ACTIVE_SURVEILLANCE',
    algo: 'Multi-Sig Sovereign Quorum'
  },
  {
    id: 'DRILL-047-UNICORN',
    type: 'STRESS_EVENT',
    hash: '0x936d3d193da42adab1697b041167464457fe17bc42d7afa6d7a3a94e0e9adab2',
    timestamp: '2026-09-03T08:14:15Z',
    title: 'DRILL-047 Black-Unicorn-7 Civilizational Mesh Cascade Forensic Replay',
    route: '/sdt',
    status: 'CONTAINED',
    algo: 'SHA3-384 Merkle Root'
  },
  {
    id: 'CONSTITUTION-ETHICS',
    type: 'COMPLIANCE_LOG',
    hash: '0x7719283401928374829102938475829102938475829',
    timestamp: '2026-09-20T01:40:00Z',
    title: 'Human Meaning Constitution: 7 Foundational Invariants (Print / PDF)',
    route: '/compliance',
    status: 'COMPLIANT',
    algo: 'OPA/Rego + ML-DSA-87'
  }
];

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        // Toggle handled outside or toggles here
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const combinedIndex: SearchResult[] = useMemo(() => {
    const catalogMapped: SearchResult[] = GLOBAL_SEARCH_CATALOG.map((c) => ({
      id: c.id,
      type:
        c.category === 'DASHBOARD'
          ? 'POLICY_LOG'
          : c.category === 'GOVERNANCE_STACK'
          ? 'PQC_ATTESTATION'
          : 'STRESS_EVENT',
      hash: c.description,
      timestamp: c.category,
      title: c.name,
      route: c.route,
      status: c.badge || 'ACTIVE',
      algo: c.category.replace('_', ' '),
    }));
    return [...catalogMapped, ...mockSearchIndex];
  }, []);

  const fuse = useMemo(
    () =>
      new Fuse(combinedIndex, {
        keys: [
          { name: 'title', weight: 0.45 },
          { name: 'hash', weight: 0.25 },
          { name: 'id', weight: 0.15 },
          { name: 'algo', weight: 0.1 },
          { name: 'timestamp', weight: 0.05 },
        ],
        threshold: 0.38,
        ignoreLocation: true,
      }),
    [combinedIndex]
  );

  if (!isOpen) return null;

  const filtered =
    query.trim() === ''
      ? combinedIndex
      : fuse.search(query.trim()).map((r) => r.item);

  const copyToClipboard = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const handleSelect = (route: string) => {
    navigate(route);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-950/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-cyan-800/60 rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[80vh]">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-950/80">
          <Search className="w-5 h-5 text-cyan-400 shrink-0" />
          <input
            type="text"
            autoFocus
            placeholder="Search by Cryptographic Hash, Timestamp (UTC), Batch ID, or Algorithm..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent border-none text-slate-100 placeholder-slate-500 font-mono text-sm focus:outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-slate-500 hover:text-slate-300">
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block bg-slate-800 text-slate-400 px-2 py-0.5 rounded text-[10px] font-mono border border-slate-700">
            ESC
          </kbd>
        </div>

        {/* Search Results */}
        <div className="overflow-y-auto p-4 space-y-3 divide-y divide-slate-800/60">
          <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 pb-2">
            <span>SHOWING {filtered.length} CRYPTOGRAPHIC AUDIT RECORDS</span>
            <span>MATCHING: SHA-384 / ML-DSA / PQC / WORM</span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 text-center text-slate-500 font-mono text-sm">
              No cryptographic records matching "{query}".
            </div>
          ) : (
            filtered.map((item) => (
              <div 
                key={item.id}
                className="pt-3 first:pt-0 group flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 hover:bg-slate-800/40 p-2.5 rounded-lg transition-colors cursor-pointer"
                onClick={() => handleSelect(item.route)}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {item.type === 'WORM_ANCHOR' && <Lock className="w-3.5 h-3.5 text-cyan-400" />}
                    {item.type === 'PQC_ATTESTATION' && <Shield className="w-3.5 h-3.5 text-emerald-400" />}
                    {item.type === 'STRESS_EVENT' && <Activity className="w-3.5 h-3.5 text-amber-400" />}
                    {item.type === 'COMPLIANCE_LOG' && <Database className="w-3.5 h-3.5 text-blue-400" />}
                    <span className="text-xs font-mono font-bold text-slate-200 group-hover:text-cyan-400 transition-colors">
                      {item.title}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                      {item.algo}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                    <span className="text-slate-500">{item.timestamp}</span>
                    <span>•</span>
                    <span className="text-cyan-400/80 truncate max-w-xs sm:max-w-md" title={item.hash}>
                      {item.hash}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        copyToClipboard(item.hash);
                      }}
                      className="text-slate-500 hover:text-cyan-300 transition-colors"
                      title="Copy Full Hash"
                    >
                      {copiedHash === item.hash ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                    item.status === 'COMMITTED' || item.status === 'COMPLIANT' || item.status === 'VERIFIED'
                      ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                      : 'bg-amber-950/60 text-amber-400 border border-amber-800/40'
                  }`}>
                    {item.status}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-cyan-400 transition-colors" />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-950/90 border-t border-slate-800 flex justify-between items-center text-[10px] font-mono text-slate-500">
          <span>Omni-Sentinel High-Assurance Merkle Verification</span>
          <div className="flex items-center gap-3">
            <span>[Enter] Inspect Route</span>
            <span>[Esc] Close</span>
          </div>
        </div>
      </div>
    </div>
  );
};
