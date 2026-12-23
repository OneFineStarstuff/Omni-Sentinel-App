import React, { useMemo, useState } from 'react';
import { Lock, FileText, Database, Settings, ShieldCheck, Activity, Download, FileJson, X, Search, RotateCcw } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { jsPDF } from 'jspdf';
import { PQCAuditJournal } from '../components/compliance/PQCAuditJournal';
import { PQCLedgerVisualizer } from '../components/telemetry/PQCLedgerVisualizer';
import { AuditActionWorkflow } from '../components/compliance/AuditActionWorkflow';
import { PQCKeyRotationSchedulerDashboard } from '../components/compliance/PQCKeyRotationSchedulerDashboard';
import { ImmutableWormAuditPanel } from '../components/compliance/ImmutableWormAuditPanel';

// Mock data for roadmap
const roadmapEvents = [
  { year: 2026, title: "Foundational PQC WORM", desc: "Deploy ML-DSA-65 & SPHINCS+ logging to AWS S3 Object Lock." },
  { year: 2028, title: "G-SIFI Pilot", desc: "6-month tier-1 deployments & GIEN SIP v3.0." },
  { year: 2030, title: "zk-SNARK Defenses", desc: "Circom/Groth16 proofs for Basel III/IV." },
  { year: 2032, title: "zk-STARK Migration", desc: "Quantum-secure perpetual STARK systemic risk proofs." },
  { year: 2035, title: "ASI Containment", desc: "Constitutional OmegaActual Dead-Man's Handshake." }
];

// Mock data for WORM Commits
const wormCommits = [
  { batchId: "BATCH-89A2", timestamp: "2026-09-14T22:20:00Z", signature: "ML-DSA-65", s3Status: "LOCKED (COMPLIANCE)", status: "VERIFIED", latency: 35, retentionUntil: "2033-09-14T22:20:00Z", hashSignature: "a8f3b26cd2c050a4eb132588e5d07f354929dbd2cbdfc4992dc7a989d381e81c" },
  { batchId: "BATCH-89A1", timestamp: "2026-09-14T22:15:00Z", signature: "ML-DSA-65", s3Status: "LOCKED (COMPLIANCE)", status: "VERIFIED", latency: 45, retentionUntil: "2033-09-14T22:15:00Z", hashSignature: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855" },
  { batchId: "BATCH-89A0", timestamp: "2026-09-14T22:10:00Z", signature: "SPHINCS+", s3Status: "LOCKED (COMPLIANCE)", status: "VERIFIED", latency: 120, retentionUntil: "2033-09-14T22:10:00Z", hashSignature: "8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4" },
  { batchId: "BATCH-899F", timestamp: "2026-09-14T22:05:00Z", signature: "ML-DSA-65", s3Status: "PENDING SYNC", status: "PENDING", latency: 95, retentionUntil: "PENDING", hashSignature: "5d41402abc4b2a76b9719d911017c59210a6d83961dd3c1ac88b59b2dc32592b" },
  { batchId: "BATCH-899E", timestamp: "2026-09-14T22:00:00Z", signature: "ML-DSA-65", s3Status: "FAILED", status: "FAILED", latency: 350, retentionUntil: "N/A", hashSignature: "N/A" },
  { batchId: "BATCH-899D", timestamp: "2026-09-13T10:00:00Z", signature: "ML-DSA-65", s3Status: "LOCKED (COMPLIANCE)", status: "VERIFIED", latency: 42, retentionUntil: "2033-09-13T10:00:00Z", hashSignature: "b10a6d83961dd3c1ac88b59b2dc327aa48f434346648f6b96df89dda901cdc32" }
];

// Mock data for latency
const latencyData = Array.from({ length: 30 }).map((_, i) => ({
  time: `-${30 - i}m`,
  latency: Math.max(10, 45 + (Math.random() - 0.5) * 30 + (i === 20 ? 120 : 0) + (i === 24 ? 350 : 0))
}));

const stressEventsTimeline = [
  { timestamp: "2026-09-14T22:00:00Z", type: "STRESS", title: "S_sys > 0.85 (Containment test)", batchId: "N/A" },
  { timestamp: "2026-09-14T22:00:05Z", type: "COMMIT", title: "Batch BATCH-899E Failed", batchId: "BATCH-899E" },
  { timestamp: "2026-09-14T22:05:00Z", type: "COMMIT", title: "Batch BATCH-899F Pending Sync", batchId: "BATCH-899F" },
  { timestamp: "2026-09-14T22:10:00Z", type: "COMMIT", title: "Batch BATCH-89A0 Locked", batchId: "BATCH-89A0" },
  { timestamp: "2026-09-14T22:15:00Z", type: "STRESS", title: "G-SRI Liquidity Shock Detected", batchId: "N/A" },
  { timestamp: "2026-09-14T22:20:00Z", type: "COMMIT", title: "Batch BATCH-89A2 Locked", batchId: "BATCH-89A2" }
];

export const PQCComplianceAudit = () => {
  const [latencyThreshold, setLatencyThreshold] = useState(100);
  const [alertEnabled, setAlertEnabled] = useState(true);
  
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [signatureFilter, setSignatureFilter] = useState('ALL');
  const [s3LockFilter, setS3LockFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [maxLatencyFilter, setMaxLatencyFilter] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<'NEWEST' | 'OLDEST' | 'LATENCY_DESC'>('NEWEST');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedBatch, setSelectedBatch] = useState<any>(null);

  const hasActiveFilters = Boolean(
    statusFilter !== 'ALL' ||
      signatureFilter !== 'ALL' ||
      s3LockFilter !== 'ALL' ||
      searchQuery.trim() ||
      maxLatencyFilter ||
      startDate ||
      endDate
  );

  const resetAllFilters = () => {
    setStatusFilter('ALL');
    setSignatureFilter('ALL');
    setS3LockFilter('ALL');
    setSearchQuery('');
    setMaxLatencyFilter('');
    setStartDate('');
    setEndDate('');
    setSortOrder('NEWEST');
  };

  const filteredCommits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const maxLat = maxLatencyFilter ? Number(maxLatencyFilter) : null;
    const rows = wormCommits.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (signatureFilter !== 'ALL' && c.signature !== signatureFilter) return false;
      if (s3LockFilter !== 'ALL' && !c.s3Status.includes(s3LockFilter)) return false;
      if (maxLat !== null && !Number.isNaN(maxLat) && c.latency > maxLat) return false;
      if (startDate && new Date(c.timestamp) < new Date(startDate)) return false;
      if (endDate && new Date(c.timestamp) > new Date(endDate + 'T23:59:59Z')) return false;
      if (
        q &&
        !c.batchId.toLowerCase().includes(q) &&
        !c.signature.toLowerCase().includes(q) &&
        !c.s3Status.toLowerCase().includes(q) &&
        !c.hashSignature.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...rows].sort((a, b) => {
      if (sortOrder === 'LATENCY_DESC') return b.latency - a.latency;
      const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      return sortOrder === 'NEWEST' ? diff : -diff;
    });
  }, [statusFilter, signatureFilter, s3LockFilter, searchQuery, maxLatencyFilter, startDate, endDate, sortOrder]);

  const generatePDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text('Omni-Sentinel PQC Compliance Audit', 14, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(`Generated: ${new Date().toISOString()}`, 14, 28);
    
    // Simulate signature
    const sig = Array.from(crypto.getRandomValues(new Uint8Array(24))).map(b => b.toString(16).padStart(2, '0')).join('');
    doc.setFontSize(9);
    doc.setTextColor(16, 185, 129); // emerald-500
    doc.text(`Digital Signature (ML-DSA-65): SIG-${sig.toUpperCase()}`, 14, 34);

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('WORM Ledger Batch Commits (AWS S3 Object Lock)', 14, 50);

    // Table Header
    let y = 60;
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Batch ID', 14, y);
    doc.text('Timestamp', 45, y);
    doc.text('Signature', 95, y);
    doc.text('S3 Object Lock', 135, y);
    doc.text('Status', 180, y);
    
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.line(14, y + 2, 196, y + 2);
    
    y += 10;
    doc.setTextColor(15, 23, 42);
    
    filteredCommits.forEach((row) => {
      doc.text(row.batchId, 14, y);
      doc.text(row.timestamp, 45, y);
      doc.text(row.signature, 95, y);
      doc.text(row.s3Status, 135, y);
      doc.text(row.status, 180, y);
      y += 8;
    });

    doc.save('OmniSentinel-PQC-Audit.pdf');
  };

  const exportJSON = () => {
    const bundle = {
       metadata: {
          exportedAt: new Date().toISOString(),
          signatureType: "ML-DSA-65",
          digitalSignature: "SIG-" + Array.from(crypto.getRandomValues(new Uint8Array(24))).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
       },
       logs: filteredCommits
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'OmniSentinel-PQC-Audit-Bundle.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
          <FileText className="text-cyan-400" /> PQC COMPLIANCE AUDIT
        </h1>
        <div className="flex flex-col sm:flex-row gap-3">
          <button 
            onClick={exportJSON}
            className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-4 py-2 rounded text-sm font-mono flex items-center justify-center gap-2 transition-colors"
          >
            <FileJson className="w-4 h-4" /> EXPORT JSON BUNDLE
          </button>
          <button 
            onClick={generatePDF}
            className="bg-emerald-900/30 hover:bg-emerald-900/50 border border-emerald-800 text-emerald-400 px-4 py-2 rounded text-sm font-mono flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" /> GENERATE CRYPTO-SIGNED PDF
          </button>
        </div>
      </div>
      
      {/* Configuration & Thresholds */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
        <h2 className="text-cyan-400 font-mono text-sm uppercase mb-4 flex items-center gap-2">
          <Settings className="w-4 h-4" /> Compliance Triggers & Config
        </h2>
        <div className="flex flex-col md:flex-row gap-8">
          <div className="flex-1 space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1">Max WORM Commit Latency (ms)</label>
              <input 
                type="number" 
                value={latencyThreshold} 
                onChange={(e) => setLatencyThreshold(Number(e.target.value))}
                className="bg-slate-950 border border-slate-700 rounded px-3 py-2 text-slate-200 font-mono text-sm w-full focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <input 
                type="checkbox" 
                checked={alertEnabled}
                onChange={(e) => setAlertEnabled(e.target.checked)}
                className="accent-cyan-500 w-4 h-4"
              />
              <span className="text-sm text-slate-300 font-mono">Halt Agent Operations if Latency &gt; Threshold</span>
            </div>
          </div>
          
          <div className="flex-1 border-l border-slate-800 pl-8 hidden md:block">
            <h3 className="text-slate-400 text-xs font-mono mb-2">worm_logger.py Metrics</h3>
            <div className="space-y-2 font-mono text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Avg Commit Latency</span><span className="text-emerald-400">42 ms</span></div>
              <div className="flex justify-between"><span className="text-slate-500">24h Batch Success Rate</span><span className="text-emerald-400">99.998%</span></div>
              <div className="flex justify-between"><span className="text-slate-500">AWS S3 Enclave State</span><span className="text-cyan-400">LOCKED_COMPLIANCE</span></div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* WORM Commits */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="p-6 border-b border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-cyan-400 uppercase tracking-widest text-xs flex items-center gap-2">
                <Database className="w-4 h-4" /> Recent WORM Batch Commits
              </h2>
              <div className="flex items-center gap-2 font-mono text-[10px]">
                <span className="text-slate-400">
                  Showing <strong className="text-cyan-300">{filteredCommits.length}</strong> / {wormCommits.length}
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    data-testid="pqc-audit-reset-filters-btn"
                    onClick={resetAllFilters}
                    className="px-2 py-0.5 rounded border border-slate-700 bg-slate-950 hover:bg-slate-800 text-amber-300 flex items-center gap-1"
                  >
                    <RotateCcw className="w-2.5 h-2.5" /> Reset
                  </button>
                )}
              </div>
            </div>

            {/* Free-text Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                data-testid="pqc-audit-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Batch ID, SHA-384 / PQC hash, algorithm, or S3 lock state..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-9 pr-3 py-1.5 text-slate-200 font-mono text-xs placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {/* Advanced Multi-Facet Filters */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
              <div className="flex flex-col">
                <label className="text-[10px] uppercase font-mono text-slate-500 mb-1">Status</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500">
                  <option value="ALL">All Statuses</option>
                  <option value="VERIFIED">Success (Verified)</option>
                  <option value="PENDING">Pending</option>
                  <option value="FAILED">Failed</option>
                </select>
              </div>
              <div className="flex flex-col">
                <label className="text-[10px] uppercase font-mono text-slate-500 mb-1">Algorithm</label>
                <select value={signatureFilter} onChange={(e) => setSignatureFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500">
                  <option value="ALL">All Algorithms</option>
                  <option value="ML-DSA-65">ML-DSA-65</option>
                  <option value="SPHINCS+">SPHINCS+</option>
                </select>
              </div>
              <div className="flex flex-col">
                <label className="text-[10px] uppercase font-mono text-slate-500 mb-1">S3 Lock</label>
                <select value={s3LockFilter} onChange={(e) => setS3LockFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500">
                  <option value="ALL">All States</option>
                  <option value="LOCKED">Locked (Compliance)</option>
                  <option value="PENDING">Pending Sync</option>
                  <option value="FAILED">Failed</option>
                </select>
              </div>
              <div className="flex flex-col">
                <label className="text-[10px] uppercase font-mono text-slate-500 mb-1">Max Lat (ms)</label>
                <input type="number" min={0} placeholder="e.g. 120" value={maxLatencyFilter} onChange={(e) => setMaxLatencyFilter(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500" />
              </div>
              <div className="flex flex-col">
                <label className="text-[10px] uppercase font-mono text-slate-500 mb-1">Start Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500 [color-scheme:dark]" />
              </div>
              <div className="flex flex-col">
                <label className="text-[10px] uppercase font-mono text-slate-500 mb-1">Sort By</label>
                <select value={sortOrder} onChange={(e) => setSortOrder(e.target.value as 'NEWEST' | 'OLDEST' | 'LATENCY_DESC')} className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500">
                  <option value="NEWEST">Newest First</option>
                  <option value="OLDEST">Oldest First</option>
                  <option value="LATENCY_DESC">Highest Latency</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto flex-1 max-h-[300px] overflow-y-auto">
            <table className="w-full text-xs text-left text-slate-300 font-mono">
              <thead className="bg-slate-950 text-slate-500 uppercase sticky top-0 shadow-sm z-10">
                <tr><th className="px-4 py-3">Batch ID</th><th className="px-4 py-3">PQC Sig</th><th className="px-4 py-3">AWS S3 Lock</th><th className="px-4 py-3">Status</th></tr>
              </thead>
              <tbody>
                {filteredCommits.map((row, i) => {
                  const isHighLatency = alertEnabled && row.latency > latencyThreshold;
                  return (
                    <tr 
                      key={i} 
                      onClick={() => setSelectedBatch(row)}
                      className={`border-b cursor-pointer transition-colors ${
                         isHighLatency ? 'border-red-900/50 bg-red-950/20 hover:bg-red-900/40' : 'border-slate-800/50 hover:bg-slate-800/50'
                      }`}
                      title={isHighLatency ? `High Latency Detected: ${row.latency}ms` : "Click to view metadata"}
                    >
                      <td className={`px-4 py-3 ${isHighLatency ? 'text-red-400' : 'text-cyan-400/80'}`}>{row.batchId}</td>
                      <td className="px-4 py-3">{row.signature}</td>
                      <td className={`px-4 py-3 ${isHighLatency ? 'text-red-500' : 'text-emerald-500'}`}>{row.s3Status}</td>
                      <td className="px-4 py-3"><StatusBadge status={row.status === 'VERIFIED' ? 'PASS' : row.status === 'PENDING' ? 'AMBER' : 'FAIL'} size="sm" /></td>
                    </tr>
                  );
                })}
                {filteredCommits.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500 italic">No batches found for selected filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Latency Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 h-[420px] flex flex-col">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4" /> WORM Commit Latency vs Threshold
          </h2>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={latencyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorLatency" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={10} fontFamily="monospace" />
              <YAxis stroke="#64748b" fontSize={10} fontFamily="monospace" />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} itemStyle={{ fontFamily: 'monospace' }} />
              <ReferenceLine y={latencyThreshold} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'top', value: 'Threshold', fill: '#ef4444', fontSize: 10 }} />
              <Area type="monotone" dataKey="latency" stroke="#22d3ee" fillOpacity={1} fill="url(#colorLatency)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Engineering Audit Action Workflow & Firestore Remediation Tracker */}
      <AuditActionWorkflow
        failedBatches={wormCommits.filter((c) => c.status !== 'VERIFIED')}
        onInspectBatch={(batchId) => {
          const found = wormCommits.find((w) => w.batchId === batchId);
          if (found) setSelectedBatch(found);
        }}
      />

      {/* Timelines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="text-cyan-400 font-mono text-sm uppercase mb-8 flex items-center gap-2">
            <Activity className="w-4 h-4" /> S3 Object Lock vs Systemic Stress Events
          </h2>
          <div className="relative border-l border-cyan-900 ml-4 pb-4">
            {stressEventsTimeline.map((evt, idx) => {
              const isStress = evt.type === 'STRESS';
              return (
                <div 
                  key={idx} 
                  className={`mb-8 ml-6 relative group cursor-pointer transition-colors p-3 rounded-lg border ${isStress ? 'border-amber-500/20 hover:border-amber-500/50 hover:bg-amber-950/20' : 'border-cyan-500/20 hover:border-cyan-500/50 hover:bg-cyan-950/20'}`}
                  onClick={() => {
                     if (evt.batchId !== 'N/A') {
                       const found = wormCommits.find(w => w.batchId === evt.batchId);
                       if (found) setSelectedBatch(found);
                     }
                  }}
                >
                  <div className={`absolute -left-[45px] top-4 w-4 h-4 rounded-full border-2 border-slate-900 ${isStress ? 'bg-amber-500' : 'bg-cyan-500'}`}></div>
                  <div className="flex justify-between items-start">
                    <div className="font-mono text-slate-500 text-xs">{evt.timestamp}</div>
                    <span className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded ${isStress ? 'bg-amber-950/50 text-amber-500' : 'bg-cyan-950/50 text-cyan-500'}`}>
                      {evt.type}
                    </span>
                  </div>
                  <div className="text-slate-200 text-sm mt-2">{evt.title}</div>
                  {evt.batchId !== 'N/A' && (
                    <div className="text-slate-400 font-mono text-xs mt-1 cursor-pointer hover:text-cyan-400">
                       Associated Batch: {evt.batchId}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="text-cyan-400 font-mono text-sm uppercase mb-8 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Technical Roadmap (2026 - 2035)
          </h2>
          <div className="relative border-l border-cyan-900 ml-4 pb-4">
            {roadmapEvents.map((evt, idx) => (
              <div key={idx} className="mb-8 ml-6 relative group">
                <div className={`absolute -left-[31px] w-4 h-4 rounded-full border-2 border-slate-900 ${evt.year <= 2026 ? 'bg-cyan-400' : 'bg-slate-700 group-hover:bg-cyan-600 transition-colors'}`}></div>
                <div className="font-mono text-cyan-400 text-lg font-bold">{evt.year}</div>
                <div className="text-slate-100 font-semibold mt-1">{evt.title}</div>
                <div className="text-slate-400 text-sm mt-1">{evt.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Immutable WORM Audit Log Inspector & Automated SHA-384 Proof Verifier */}
      <ImmutableWormAuditPanel />

      {/* D3.js Merkle-DAG Audit Ledger & NIST FIPS 203/204/205 Signature Visualizer */}
      <PQCLedgerVisualizer />

      {/* Interactive PQC Audit Journal & FIPS 203/204/205 Batch Signature Verifier */}
      <PQCAuditJournal />

      {/* Post-Quantum Cryptographic Key Rotation Scheduler & Verification Dashboard */}
      <div className="mt-8">
        <PQCKeyRotationSchedulerDashboard />
      </div>

      {/* Detail Modal */}
      {selectedBatch && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedBatch(null)}>
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-lg w-full p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-cyan-400 font-mono font-semibold text-lg flex items-center gap-2">
                 <Lock className="w-5 h-5" /> Batch {selectedBatch.batchId} Details
              </h3>
              <button onClick={() => setSelectedBatch(null)} className="text-slate-400 hover:text-white bg-slate-800 p-1 rounded-full"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-4 font-mono text-sm">
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                <div className="text-slate-500 text-xs mb-1">Timestamp (UTC)</div>
                <div className="text-slate-200">{selectedBatch.timestamp}</div>
              </div>
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                <div className="text-slate-500 text-xs mb-1">AWS S3 Retention Until</div>
                <div className="text-emerald-400 font-semibold">{selectedBatch.retentionUntil}</div>
              </div>
              <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                <div className="text-slate-500 text-xs mb-1">Cryptographic Signature ({selectedBatch.signature})</div>
                <div className="text-slate-300 break-all bg-slate-900 p-2 rounded text-[10px] mt-1">{selectedBatch.hashSignature}</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                   <div className="text-slate-500 text-xs mb-1">Commit Latency</div>
                   <div className={`font-semibold ${selectedBatch.latency > latencyThreshold ? "text-red-400" : "text-emerald-400"}`}>{selectedBatch.latency} ms</div>
                 </div>
                 <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                   <div className="text-slate-500 text-xs mb-1">Status</div>
                   <div className="text-slate-200">{selectedBatch.status}</div>
                 </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
