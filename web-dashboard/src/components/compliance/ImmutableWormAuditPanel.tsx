import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface WormAuditEntry {
  seq: number;
  batchId: string;
  timestampUtc: string;
  eventType: string;
  cluster: string;
  payload: string;
  s3LockMode: 'COMPLIANCE' | 'GOVERNANCE';
  retentionUntil: string;
  legalHold: boolean;
  pqcAlg: 'ML-DSA-87' | 'SLH-DSA-256s' | 'ML-DSA-65';
  prevHash: string;
  entryHash: string;
}

type VerifyState = 'IDLE' | 'VERIFIED' | 'TAMPERED';

async function sha384Hex(text: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-384', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest when SubtleCrypto is unavailable
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  ).repeat(6);
}

const RAW_SEED_ENTRIES: Array<Omit<WormAuditEntry, 'prevHash' | 'entryHash'>> = [
  {
    seq: 1,
    batchId: 'WORM-2026-1222-001',
    timestampUtc: '2026-12-22T01:00:00Z',
    eventType: 'SYSTEMIC_RISK_SNAPSHOT',
    cluster: 'GLOBAL-MESH',
    payload: 'S_sys=0.284;G_SRI=0.312;C_SRI=0.194;p_doom=0.0120%',
    s3LockMode: 'COMPLIANCE',
    retentionUntil: '2036-12-22',
    legalHold: true,
    pqcAlg: 'ML-DSA-87',
  },
  {
    seq: 2,
    batchId: 'WORM-2026-1222-002',
    timestampUtc: '2026-12-22T02:00:00Z',
    eventType: 'TEE_PCR_ATTESTATION',
    cluster: 'EU-FRA-01',
    payload: 'PCR_MATCH=TRUE;verified=7/7;mean_quote_ms=1.1',
    s3LockMode: 'COMPLIANCE',
    retentionUntil: '2036-12-22',
    legalHold: true,
    pqcAlg: 'ML-DSA-87',
  },
  {
    seq: 3,
    batchId: 'WORM-2026-1222-003',
    timestampUtc: '2026-12-22T03:00:00Z',
    eventType: 'EAIP_POLICY_PROMOTION',
    cluster: 'CH-GVA-04',
    payload: 'eaip_v2.4;max_delegation_depth=2;nonce_bloom=87%',
    s3LockMode: 'COMPLIANCE',
    retentionUntil: '2036-12-22',
    legalHold: true,
    pqcAlg: 'ML-DSA-65',
  },
  {
    seq: 4,
    batchId: 'WORM-2026-1222-004',
    timestampUtc: '2026-12-22T03:45:00Z',
    eventType: 'CIRCUIT_BREAKER_DRILL',
    cluster: 'US-GOV-02',
    payload: 'isolation_sla_ms=48;state=ARMED;quorum=2of3_FIDO2',
    s3LockMode: 'COMPLIANCE',
    retentionUntil: '2036-12-22',
    legalHold: true,
    pqcAlg: 'ML-DSA-87',
  },
  {
    seq: 5,
    batchId: 'WORM-2026-1222-005',
    timestampUtc: '2026-12-22T04:15:00Z',
    eventType: 'OSCAL_SSP_ANCHOR',
    cluster: 'S3-LOCK-EU',
    payload: 'oscal_v1.2.3;frameworks=21;delta_oscal=0.008',
    s3LockMode: 'COMPLIANCE',
    retentionUntil: '2036-12-22',
    legalHold: true,
    pqcAlg: 'SLH-DSA-256s',
  },
  {
    seq: 6,
    batchId: 'WORM-2026-1222-006',
    timestampUtc: '2026-12-22T04:45:00Z',
    eventType: 'ZKP_BATCH_SEAL',
    cluster: 'NO-OSL-06',
    payload: 'proof_sys=zk-STARK;batch_size=256;compression=48:1',
    s3LockMode: 'COMPLIANCE',
    retentionUntil: '2036-12-22',
    legalHold: true,
    pqcAlg: 'SLH-DSA-256s',
  },
];

function canonicalInput(entry: Omit<WormAuditEntry, 'entryHash'>): string {
  return `${entry.seq}|${entry.batchId}|${entry.timestampUtc}|${entry.eventType}|${entry.cluster}|${entry.payload}|${entry.pqcAlg}|${entry.prevHash}`;
}

export const ImmutableWormAuditPanel: React.FC = () => {
  const [entries, setEntries] = useState<WormAuditEntry[]>([]);
  const [verificationMap, setVerificationMap] = useState<Record<string, VerifyState>>({});
  const [verifying, setVerifying] = useState(false);
  const [tamperedBatchId, setTamperedBatchId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [algFilter, setAlgFilter] = useState<'ALL' | WormAuditEntry['pqcAlg']>('ALL');
  const [lastVerifiedUtc, setLastVerifiedUtc] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<WormAuditEntry | null>(null);

  // Build cryptographically chained SHA-384 Merkle-DAG seed on mount
  useEffect(() => {
    let active = true;
    const buildChain = async () => {
      const built: WormAuditEntry[] = [];
      let prev = 'GENESIS_' + '0'.repeat(40);
      for (const seed of RAW_SEED_ENTRIES) {
        const partial = { ...seed, prevHash: prev };
        const hash = await sha384Hex(canonicalInput(partial));
        built.push({ ...partial, entryHash: hash });
        prev = hash;
      }
      if (active) {
        setEntries(built);
      }
    };
    void buildChain();
    return () => {
      active = false;
    };
  }, []);

  const verifyChainProofs = useCallback(
    async (list: WormAuditEntry[], tamperId: string | null) => {
      setVerifying(true);
      const nextMap: Record<string, VerifyState> = {};
      let expectedPrev = 'GENESIS_' + '0'.repeat(40);
      let chainBroken = false;

      for (const entry of list) {
        const payloadToCheck =
          tamperId === entry.batchId ? `${entry.payload} [ALTERED_BYTES]` : entry.payload;
        const recomputed = await sha384Hex(
          canonicalInput({
            ...entry,
            payload: payloadToCheck,
          })
        );
        const linkOk = entry.prevHash === expectedPrev;
        const hashOk = recomputed === entry.entryHash;
        if (!linkOk || !hashOk || chainBroken) {
          nextMap[entry.batchId] = 'TAMPERED';
          chainBroken = true;
        } else {
          nextMap[entry.batchId] = 'VERIFIED';
        }
        expectedPrev = entry.entryHash;
      }

      setVerificationMap(nextMap);
      setLastVerifiedUtc(new Date().toISOString());
      setVerifying(false);
    },
    []
  );

  // Run automated initial proof verification once chain loads
  useEffect(() => {
    if (entries.length > 0 && lastVerifiedUtc === null) {
      void verifyChainProofs(entries, tamperedBatchId);
    }
  }, [entries, lastVerifiedUtc, tamperedBatchId, verifyChainProofs]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (algFilter !== 'ALL' && e.pqcAlg !== algFilter) return false;
      if (
        q &&
        !`${e.batchId} ${e.eventType} ${e.cluster} ${e.payload} ${e.entryHash}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [entries, searchQuery, algFilter]);

  const tamperedCount = Object.values(verificationMap).filter((v) => v === 'TAMPERED').length;
  const verifiedCount = Object.values(verificationMap).filter((v) => v === 'VERIFIED').length;

  const toggleTamperSimulation = () => {
    const nextTamper = tamperedBatchId ? null : entries[2]?.batchId ?? null;
    setTamperedBatchId(nextTamper);
    void verifyChainProofs(entries, nextTamper);
  };

  return (
    <section
      data-testid="immutable-worm-audit-panel"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 font-mono text-xs space-y-4"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-100 uppercase tracking-wide">
              Immutable WORM Audit Log Inspector &amp; Automated Proof Verifier
            </h2>
            <StatusBadge
              status={tamperedCount > 0 ? 'CRITICAL' : verifiedCount === entries.length && entries.length > 0 ? 'VERIFIED' : 'WARNING'}
              text={
                tamperedCount > 0
                  ? `${tamperedCount} PROOF FAIL`
                  : `${verifiedCount}/${entries.length} SHA-384 INTACT`
              }
              size="sm"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Recomputes chained WebCrypto SHA-384 digests across AWS S3 Object Lock COMPLIANCE entries &amp; validates Merkle-DAG linkage (PQC sig tags [SIMULATED]).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="worm-verify-all-proofs-btn"
            disabled={verifying || entries.length === 0}
            onClick={() => void verifyChainProofs(entries, tamperedBatchId)}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 border border-emerald-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {verifying ? 'Verifying Chain...' : 'Verify Cryptographic Proofs'}
          </button>

          <button
            type="button"
            data-testid="worm-simulate-tamper-btn"
            onClick={toggleTamperSimulation}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 ${
              tamperedBatchId
                ? 'bg-rose-700 border-rose-400 text-white'
                : 'bg-slate-950 hover:bg-rose-950/60 border-rose-700/70 text-rose-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {tamperedBatchId ? 'Restore Tampered Batch' : 'Simulate Tamper Test'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search batch, cluster, hash..."
              className="bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 w-60"
            />
          </div>
          <select
            aria-label="Filter by PQC signature algorithm"
            value={algFilter}
            onChange={(e) => setAlgFilter(e.target.value as 'ALL' | WormAuditEntry['pqcAlg'])}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-200"
          >
            <option value="ALL">All Algorithms</option>
            <option value="ML-DSA-87">ML-DSA-87 (FIPS 204)</option>
            <option value="ML-DSA-65">ML-DSA-65 (FIPS 204)</option>
            <option value="SLH-DSA-256s">SLH-DSA-256s (FIPS 205)</option>
          </select>
        </div>
        <span className="text-[10px] text-slate-500">
          Last Proof Sweep: {lastVerifiedUtc ? `${lastVerifiedUtc.slice(11, 19)}Z` : 'Pending'}
        </span>
      </div>

      {/* Chain Integrity Alert Banner */}
      {tamperedCount > 0 && (
        <div className="bg-rose-950/35 border border-rose-600 rounded-xl p-3 text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            Merkle-DAG proof mismatch detected at <strong>{tamperedBatchId}</strong> — cascading chain invalidation flagged across {tamperedCount} downstream WORM record(s).
          </span>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto border border-slate-800 rounded-xl">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-950 text-[10px] text-slate-400 uppercase">
            <tr>
              <th className="px-3 py-2">Seq / Batch</th>
              <th className="px-3 py-2">Event / Cluster</th>
              <th className="px-3 py-2">S3 Object Lock</th>
              <th className="px-3 py-2">PQC Scheme</th>
              <th className="px-3 py-2">SHA-384 Hash</th>
              <th className="px-3 py-2">Proof Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-[11px]">
            {filtered.map((entry) => {
              const state = verificationMap[entry.batchId] ?? 'IDLE';
              return (
                <tr
                  key={entry.batchId}
                  onClick={() => setSelectedEntry(entry)}
                  className={`cursor-pointer transition-colors ${
                    state === 'TAMPERED'
                      ? 'bg-rose-950/20 hover:bg-rose-950/35'
                      : 'hover:bg-slate-800/50'
                  }`}
                >
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-bold text-slate-100">#{entry.seq} {entry.batchId}</div>
                    <div className="text-[10px] text-slate-500">{entry.timestampUtc.slice(11, 19)}Z</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="text-cyan-300 font-semibold">{entry.eventType}</div>
                    <div className="text-[10px] text-slate-400">{entry.cluster}</div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-emerald-300 text-[10px]">
                      <Lock className="w-3 h-3" /> {entry.s3LockMode} ({entry.retentionUntil})
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-indigo-300">{entry.pqcAlg}</td>
                  <td className="px-3 py-2.5 font-mono text-[10px] text-slate-400">
                    {entry.entryHash.slice(0, 18)}…
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {state === 'VERIFIED' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> VERIFIED
                      </span>
                    ) : state === 'TAMPERED' ? (
                      <span className="inline-flex items-center gap-1 text-rose-400 font-bold">
                        <XCircle className="w-3.5 h-3.5" /> INVALID
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5" /> PENDING
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Entry Proof Inspector */}
      {selectedEntry && (
        <div className="bg-slate-950 border border-cyan-800/70 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-cyan-300">
              Cryptographic Proof Record: {selectedEntry.batchId}
            </span>
            <button
              type="button"
              onClick={() => setSelectedEntry(null)}
              className="text-slate-400 hover:text-white text-[10px]"
            >
              Close
            </button>
          </div>
          <div className="text-[11px] text-slate-300">
            <strong>Payload:</strong> {selectedEntry.payload}
          </div>
          <div className="text-[10px] text-slate-400 break-all">
            <strong>prevHash:</strong> {selectedEntry.prevHash}
          </div>
          <div className="text-[10px] text-emerald-300 break-all">
            <strong>entryHash (SHA-384):</strong> {selectedEntry.entryHash}
          </div>
        </div>
      )}
    </section>
  );
};

export default ImmutableWormAuditPanel;
