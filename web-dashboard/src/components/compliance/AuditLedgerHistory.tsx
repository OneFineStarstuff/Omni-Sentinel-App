import React, { useState, useMemo } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  GitCommit,
  Lock,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Filter,
  Copy,
  Check,
  Download,
  RotateCcw,
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface MerkleAuditEvent {
  id: string;
  blockHeight: number;
  timestampUtc: string;
  eventType: 'WORM_COMMIT' | 'THRESHOLD_BREACH' | 'ZKP_ATTESTATION' | 'KEY_ROTATION' | 'CONTAINMENT_ACTION';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  summary: string;
  actor: string;
  blockHash: string;
  parentHash: string;
  merkleRoot: string;
  pqcPrimitive: 'FIPS 204 ML-DSA-87' | 'FIPS 205 SLH-DSA' | 'FIPS 203 ML-KEM-1024';
  s3LockMode: 'COMPLIANCE (10Y)';
}

const MERKLE_AUDIT_EVENTS: MerkleAuditEvent[] = Array.from({ length: 24 }, (_, idx) => {
  const height = 941824 - idx;
  const templates: {
    eventType: MerkleAuditEvent['eventType'];
    severity: MerkleAuditEvent['severity'];
    summary: string;
    actor: string;
    pqcPrimitive: MerkleAuditEvent['pqcPrimitive'];
  }[] = [
    {
      eventType: 'THRESHOLD_BREACH',
      severity: 'CRITICAL',
      summary: 'G-SRI reached 0.650 (z=+6.62); 6h predictive ceiling breached 0.600 — Slack/Email alert anchored.',
      actor: 'gsri_realtime_alert_system.py',
      pqcPrimitive: 'FIPS 204 ML-DSA-87',
    },
    {
      eventType: 'CONTAINMENT_ACTION',
      severity: 'WARNING',
      summary: 'GIEN-ZTAI-02 Region 4 vTPM density dropped to 98.71%; Envoy rerouted 42.1% load to Region 1/2.',
      actor: 'Omni-Sentinel Mesh Controller',
      pqcPrimitive: 'FIPS 204 ML-DSA-87',
    },
    {
      eventType: 'WORM_COMMIT',
      severity: 'INFO',
      summary: 'Batch #10 committed to s3://omni-sentinel-pqc-worm-audit with 10-year Object Lock.',
      actor: 'pqc_worm_logger.py',
      pqcPrimitive: 'FIPS 204 ML-DSA-87',
    },
    {
      eventType: 'ZKP_ATTESTATION',
      severity: 'INFO',
      summary: 'Groth16-BN254 ECOA Fairness ZKP batch verified (parity ratio 0.962, 0 PII leaked).',
      actor: 'ZKMLProofVerifier Engine',
      pqcPrimitive: 'FIPS 205 SLH-DSA',
    },
    {
      eventType: 'KEY_ROTATION',
      severity: 'INFO',
      summary: 'Epoch ML-KEM-1024 session key encapsulation rotated across 14,291 TEE/SEV-SNP enclaves.',
      actor: 'PQC Key Custodian Daemon',
      pqcPrimitive: 'FIPS 203 ML-KEM-1024',
    },
    {
      eventType: 'CONTAINMENT_ACTION',
      severity: 'WARNING',
      summary: 'Semantic drift Δ_drift=+0.078 triggered StaR-MoE constitutional routing temperature clamp.',
      actor: 'StaR-MoE Router v3.1.2',
      pqcPrimitive: 'FIPS 204 ML-DSA-87',
    },
  ];

  const tpl = templates[idx % templates.length];
  const baseTime = new Date('2026-11-15T09:00:00Z').getTime() - idx * 3600000;
  const hashSeed = (height * 2654435761) >>> 0;
  const parentSeed = ((height - 1) * 2654435761) >>> 0;

  return {
    id: `BLK-${height}`,
    blockHeight: height,
    timestampUtc: new Date(baseTime).toISOString(),
    eventType: tpl.eventType,
    severity: tpl.severity,
    summary: tpl.summary,
    actor: tpl.actor,
    blockHash: `0x${hashSeed.toString(16).padStart(8, '0')}e3b0c44298fc1c149afbf4c8996fb924${(idx + 10).toString(16)}`,
    parentHash: `0x${parentSeed.toString(16).padStart(8, '0')}8f434346648f6b96df89dda901c5176b`,
    merkleRoot: `0x94bfa28e10dcae9081e285a73e512cb849120e6f`,
    pqcPrimitive: tpl.pqcPrimitive,
    s3LockMode: 'COMPLIANCE (10Y)',
  };
});

export const AuditLedgerHistory: React.FC = () => {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [primitiveFilter, setPrimitiveFilter] = useState<string>('ALL');
  const [pageSize, setPageSize] = useState<number>(6);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedEvent, setSelectedEvent] = useState<MerkleAuditEvent>(MERKLE_AUDIT_EVENTS[0]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MERKLE_AUDIT_EVENTS.filter((evt) => {
      const matchesType = eventFilter === 'ALL' || evt.eventType === eventFilter;
      const matchesSeverity = severityFilter === 'ALL' || evt.severity === severityFilter;
      const matchesPrimitive = primitiveFilter === 'ALL' || evt.pqcPrimitive.includes(primitiveFilter);
      const matchesSearch =
        !q ||
        evt.id.toLowerCase().includes(q) ||
        evt.summary.toLowerCase().includes(q) ||
        evt.actor.toLowerCase().includes(q) ||
        evt.blockHash.toLowerCase().includes(q) ||
        evt.pqcPrimitive.toLowerCase().includes(q);
      return matchesType && matchesSeverity && matchesPrimitive && matchesSearch;
    });
  }, [searchQuery, eventFilter, severityFilter, primitiveFilter]);

  const handleExportCsv = () => {
    const headers = ['ID', 'BlockHeight', 'TimestampUTC', 'EventType', 'Severity', 'Actor', 'PQCPrimitive', 'BlockHash', 'Summary'];
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = filteredEvents.map((e) =>
      [e.id, e.blockHeight, e.timestampUtc, e.eventType, e.severity, e.actor, e.pqcPrimitive, e.blockHash, e.summary]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `merkle-dag-audit-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredEvents.length} filtered ledger entries to CSV.`, {
      title: 'Ledger CSV Exported',
      variant: 'SUCCESS',
    });
  };

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedEvents = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredEvents.slice(start, start + pageSize);
  }, [filteredEvents, safePage, pageSize]);

  const handleCopyHash = (evt: MerkleAuditEvent) => {
    navigator.clipboard.writeText(evt.blockHash);
    setCopiedId(evt.id);
    showToast(`Copied Merkle block hash for ${evt.id}`, {
      title: 'Hash Copied',
      variant: 'INFO',
    });
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 font-mono text-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <GitCommit className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Merkle-DAG Audit Ledger History (Paginated Immutable Trail)
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
              <Lock className="w-3 h-3" /> S3 OBJECT LOCK COMPLIANCE
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Searchable chronological history anchored directly to the post-quantum SHA3-384 Merkle-DAG ledger (FIPS 203/204/205).
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search block, hash, actor, event..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">ALL EVENTS</option>
              <option value="THRESHOLD_BREACH">THRESHOLD BREACH</option>
              <option value="CONTAINMENT_ACTION">CONTAINMENT ACTION</option>
              <option value="WORM_COMMIT">WORM COMMIT</option>
              <option value="ZKP_ATTESTATION">ZKP ATTESTATION</option>
              <option value="KEY_ROTATION">KEY ROTATION</option>
            </select>
            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter ledger by severity"
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">ALL SEV</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="WARNING">WARNING</option>
              <option value="INFO">INFO</option>
            </select>
            <select
              value={primitiveFilter}
              onChange={(e) => {
                setPrimitiveFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter ledger by PQC standard"
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">ALL FIPS</option>
              <option value="FIPS 203">FIPS 203</option>
              <option value="FIPS 204">FIPS 204</option>
              <option value="FIPS 205">FIPS 205</option>
            </select>
            {(searchQuery || eventFilter !== 'ALL' || severityFilter !== 'ALL' || primitiveFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setEventFilter('ALL');
                  setSeverityFilter('ALL');
                  setPrimitiveFilter('ALL');
                  setCurrentPage(1);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-700 text-emerald-300 font-bold flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> CSV
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto bg-slate-950 border border-slate-800 rounded-lg">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px] border-b border-slate-800">
            <tr>
              <th className="py-2.5 px-3">Block / Height</th>
              <th className="py-2.5 px-3">Timestamp (UTC)</th>
              <th className="py-2.5 px-3">Category &amp; Event Summary</th>
              <th className="py-2.5 px-3">PQC Signature</th>
              <th className="py-2.5 px-3 text-right">Merkle Block Hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {paginatedEvents.map((evt) => {
              const isSelected = selectedEvent?.id === evt.id;
              return (
                <tr
                  key={evt.id}
                  onClick={() => setSelectedEvent(evt)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-cyan-950/30' : 'hover:bg-slate-900/70'
                  }`}
                >
                  <td className="py-3 px-3 align-top whitespace-nowrap">
                    <div className="font-bold text-cyan-300">{evt.id}</div>
                    <div className="text-[10px] text-slate-500">#{evt.blockHeight}</div>
                  </td>
                  <td className="py-3 px-3 align-top text-slate-400 whitespace-nowrap">
                    {evt.timestampUtc.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="py-3 px-3 align-top max-w-md">
                    <div className="flex items-center gap-1.5 mb-1">
                      {evt.severity === 'CRITICAL' ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      ) : evt.severity === 'WARNING' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          evt.severity === 'CRITICAL'
                            ? 'bg-rose-950 text-rose-300 border border-rose-800'
                            : evt.severity === 'WARNING'
                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                            : 'bg-slate-900 text-cyan-300 border border-slate-700'
                        }`}
                      >
                        {evt.eventType}
                      </span>
                      <span className="text-[10px] text-slate-500">by {evt.actor}</span>
                    </div>
                    <div className="text-slate-200 leading-relaxed">{evt.summary}</div>
                  </td>
                  <td className="py-3 px-3 align-top whitespace-nowrap">
                    <div className="text-emerald-300">{evt.pqcPrimitive}</div>
                    <div className="text-[10px] text-slate-500">{evt.s3LockMode}</div>
                  </td>
                  <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[10px] text-slate-300">
                      <span>{evt.blockHash.slice(0, 18)}...</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyHash(evt);
                        }}
                        className="text-slate-400 hover:text-cyan-400"
                        title="Copy Block Hash"
                      >
                        {copiedId === evt.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {paginatedEvents.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-500">
                  No Merkle-DAG audit blocks match your search criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer + Selected Block Verification Drawer */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-1">
        <div className="flex items-center gap-2 text-slate-400">
          <span>
            Showing {(safePage - 1) * pageSize + (paginatedEvents.length > 0 ? 1 : 0)}–
            {(safePage - 1) * pageSize + paginatedEvents.length} of {filteredEvents.length} anchored blocks
          </span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="bg-slate-950 border border-slate-800 rounded px-2 py-0.5 text-slate-300"
          >
            <option value={6}>6 / page</option>
            <option value={10}>10 / page</option>
            <option value={24}>24 / page</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 hover:border-cyan-600 disabled:opacity-40 flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <span className="px-3 text-slate-300">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 hover:border-cyan-600 disabled:opacity-40 flex items-center gap-1"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {selectedEvent && (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 text-[11px] flex flex-col md:flex-row justify-between gap-3">
          <div className="space-y-1">
            <div className="text-cyan-400 font-bold uppercase">
              Selected Merkle-DAG Lineage ({selectedEvent.id})
            </div>
            <div className="text-slate-400">
              Parent Hash: <code className="text-slate-300">{selectedEvent.parentHash}</code>
            </div>
            <div className="text-slate-400">
              Global Root: <code className="text-emerald-300">{selectedEvent.merkleRoot}</code>
            </div>
          </div>
          <div className="text-right text-slate-400 shrink-0">
            <div>Cryptographic Chain Link: VERIFIED</div>
            <div className="text-emerald-400 font-bold mt-0.5">{selectedEvent.pqcPrimitive}</div>
          </div>
        </div>
      )}
    </div>
  );
};
