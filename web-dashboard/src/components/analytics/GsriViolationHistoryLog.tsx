import React, { useState } from "react";
import { AlertTriangle, Clock, ShieldAlert, Download, Filter, Search, CheckCircle2, ChevronRight, Activity } from "lucide-react";

export interface GsriViolationEntry {
  id: string;
  timestamp: string;
  relativeTime: string;
  gsriObserved: number;
  thresholdLimit: number;
  severity: "BREACH" | "CRITICAL" | "WARNING";
  contagionVector: string;
  impactScope: string;
  triggeredAction: string;
  acknowledgedBy?: string;
  merkleSeal: string;
}

export const MOCK_GSRI_VIOLATIONS: GsriViolationEntry[] = [
  {
    id: "VIOL-GSRI-2026-0891",
    timestamp: "2026-10-22T08:15:22Z",
    relativeTime: "14 mins ago",
    gsriObserved: 0.650,
    thresholdLimit: 0.650,
    severity: "CRITICAL",
    contagionVector: "StaR-MoE Expert Routing Dispersion",
    impactScope: "64-cluster load imbalance; P99 latency degraded to 86.4ms.",
    triggeredAction: "Dynamic router loss re-weighting (α=0.05) & 30% execution throttling.",
    acknowledgedBy: "L4 Supervisory Officer (Tokyo Desk)",
    merkleSeal: "0x8fa921be...e409"
  },
  {
    id: "VIOL-GSRI-2026-0890",
    timestamp: "2026-10-22T05:42:10Z",
    relativeTime: "2 hrs ago",
    gsriObserved: 0.710,
    thresholdLimit: 0.650,
    severity: "BREACH",
    contagionVector: "Inter-Bank Algorithmic Liquidity Contagion",
    impactScope: "Correlated trading volume across 18 G-SIFIs triggered Flash Contagion warning.",
    triggeredAction: "Autonomous Tier-1 circuit-breaker activated; +2.5% sovereign capital buffer required.",
    acknowledgedBy: "Autonomous Containment Daemon",
    merkleSeal: "0x44c9b201...99ae"
  },
  {
    id: "VIOL-GSRI-2026-0889",
    timestamp: "2026-10-21T21:18:04Z",
    relativeTime: "11 hrs ago",
    gsriObserved: 0.445,
    thresholdLimit: 0.400,
    severity: "WARNING",
    contagionVector: "Cross-Market Volatility Arbitrage Swarms",
    impactScope: "Inter-agent recursive message queue depth exceeded 14,000 ops/sec.",
    triggeredAction: "Message queue rate-limiting & sub-agent token revocation.",
    acknowledgedBy: "SecOps Governance Lead",
    merkleSeal: "0xaa419f20...bb54"
  },
  {
    id: "VIOL-GSRI-2026-0888",
    timestamp: "2026-10-21T14:02:45Z",
    relativeTime: "18 hrs ago",
    gsriObserved: 0.672,
    thresholdLimit: 0.650,
    severity: "CRITICAL",
    contagionVector: "Latent Vector Space Embedding Shift",
    impactScope: "Wasserstein distance delta drift reached 0.078 Δ across financial embedding pools.",
    triggeredAction: "Vector index quarantine & golden Merkle leaf synchronization.",
    acknowledgedBy: "Chief Risk Officer",
    merkleSeal: "0x33b8a1c9...71ef"
  },
  {
    id: "VIOL-GSRI-2026-0887",
    timestamp: "2026-10-20T19:30:12Z",
    relativeTime: "1 day ago",
    gsriObserved: 0.420,
    thresholdLimit: 0.400,
    severity: "WARNING",
    contagionVector: "Autonomous Underwriting Demographic Variance",
    impactScope: "DIR ratio shifted to 0.81 in synthetic credit scoring tests.",
    triggeredAction: "Equi-opportunity calibration constraint re-applied in PromptArchitect.",
    acknowledgedBy: "Compliance Audit Lead",
    merkleSeal: "0x77d120fa...11c4"
  },
  {
    id: "VIOL-GSRI-2026-0886",
    timestamp: "2026-10-20T09:12:00Z",
    relativeTime: "2 days ago",
    gsriObserved: 0.820,
    thresholdLimit: 0.800,
    severity: "BREACH",
    contagionVector: "Simulated Planetary Flash Crash Stress Drill",
    impactScope: "Supervisory Digital Twin Panel 14 stress replay bundle #4928 execution.",
    triggeredAction: "Full mechanical SCRAM air-gap validation test; all 14,892 nodes isolated in 118ms.",
    acknowledgedBy: "Joint Supervisory Panel",
    merkleSeal: "0x11b8e90a...ca90"
  }
];

export const GsriViolationHistoryLog: React.FC = () => {
  const [filterSeverity, setFilterSeverity] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedViolation, setSelectedViolation] = useState<GsriViolationEntry | null>(MOCK_GSRI_VIOLATIONS[0]);

  const filteredViolations = MOCK_GSRI_VIOLATIONS.filter((v) => {
    const matchSev = filterSeverity === "ALL" || v.severity === filterSeverity;
    const matchSearch =
      searchQuery.trim() === "" ||
      v.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.contagionVector.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.impactScope.toLowerCase().includes(searchQuery.toLowerCase());
    return matchSev && matchSearch;
  });

  const exportCSV = () => {
    const headers = ["Violation_ID", "Timestamp_UTC", "GSRI_Observed", "Threshold_Limit", "Severity", "Contagion_Vector", "Triggered_Action", "PQC_Seal"];
    const rows = filteredViolations.map(v => [
      v.id,
      v.timestamp,
      v.gsriObserved.toString(),
      v.thresholdLimit.toString(),
      v.severity,
      `"${v.contagionVector}"`,
      `"${v.triggeredAction}"`,
      v.merkleSeal
    ]);
    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `GSRI_Threshold_Violations_History_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <Activity className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wide">
              HISTORICAL G-SRI THRESHOLD VIOLATION LOG
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              Scrollable Audit Trace of Global Systemic Risk Spikes, Contagion Vectors &amp; Circuit-Breakers
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-mono font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT CSV</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 my-4 items-center justify-between font-mono text-xs">
        <div className="flex items-center space-x-1.5 overflow-x-auto w-full sm:w-auto">
          {["ALL", "BREACH", "CRITICAL", "WARNING"].map((sev) => (
            <button
              key={sev}
              onClick={() => setFilterSeverity(sev)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                filterSeverity === sev
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold"
                  : "bg-slate-800/80 text-slate-400 hover:text-slate-200 border border-slate-700/50"
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID or vector..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Main Grid: Scrollable Violation Feed + Detailed Incident Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Scrollable Violation List */}
        <div className="lg:col-span-2 space-y-2 max-h-96 overflow-y-auto pr-1 font-mono">
          {filteredViolations.map((v) => {
            const isSelected = selectedViolation?.id === v.id;
            return (
              <div
                key={v.id}
                onClick={() => setSelectedViolation(v)}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? "bg-slate-800/90 border-amber-400 ring-1 ring-amber-400/50"
                    : "bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-amber-400">{v.id}</span>
                    <span className="text-[11px] text-slate-400">({v.relativeTime})</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                    v.severity === "BREACH" ? "bg-red-500/20 text-red-400 border-red-500/30" :
                    v.severity === "CRITICAL" ? "bg-orange-500/20 text-orange-400 border-orange-500/30" :
                    "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                  }`}>
                    {v.severity} (G-SRI: {v.gsriObserved})
                  </span>
                </div>

                <div className="text-xs text-slate-200 font-semibold mt-1">
                  {v.contagionVector}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                  {v.impactScope}
                </p>

                <div className="flex items-center justify-between text-[10px] text-slate-500 mt-2 pt-1 border-t border-slate-800/60">
                  <span>Action: {v.triggeredAction.slice(0, 48)}...</span>
                  <span className="text-cyan-400 font-bold">Inspect →</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Violation Detail Card */}
        <div className="bg-slate-950/90 rounded-lg border border-slate-800 p-4 font-mono text-xs flex flex-col justify-between">
          {selectedViolation ? (
            <div className="space-y-3">
              <div className="flex justify-between items-start pb-2 border-b border-slate-800">
                <div>
                  <span className="text-amber-400 font-bold text-[11px]">{selectedViolation.id}</span>
                  <div className="text-slate-400 text-[10px] flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-cyan-400" /> {selectedViolation.timestamp}
                  </div>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  selectedViolation.severity === "BREACH" ? "bg-red-500/20 text-red-400 border-red-500/30" :
                  selectedViolation.severity === "CRITICAL" ? "bg-orange-500/20 text-orange-400 border-orange-500/30" :
                  "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                }`}>
                  {selectedViolation.severity}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold">Contagion Vector:</span>
                <p className="text-slate-200 text-xs font-semibold mt-0.5">{selectedViolation.contagionVector}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-900/80 p-2 rounded border border-slate-800 text-[10px]">
                <div>Observed G-SRI: <strong className="text-amber-400">{selectedViolation.gsriObserved}</strong></div>
                <div>SLA Limit: <strong className="text-slate-300">&lt; {selectedViolation.thresholdLimit}</strong></div>
                <div>Delta Variance: <strong className="text-red-400">+{(selectedViolation.gsriObserved - 0.340).toFixed(3)}</strong></div>
                <div>Authority: <strong className="text-cyan-300">GIEN-CD-07</strong></div>
              </div>

              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold">Impact &amp; Propagation:</span>
                <p className="text-slate-300 text-[11px] mt-0.5">{selectedViolation.impactScope}</p>
              </div>

              <div>
                <span className="text-[10px] text-emerald-400 uppercase font-bold">Triggered Circuit-Breaker:</span>
                <p className="text-slate-300 text-[11px] mt-0.5">{selectedViolation.triggeredAction}</p>
              </div>

              <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-500">
                <div>PQC WORM Seal: <span className="text-purple-400 font-bold">{selectedViolation.merkleSeal}</span></div>
                <div>Supervisory Sign-Off: <span className="text-slate-300">{selectedViolation.acknowledgedBy}</span></div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              Select any violation log entry to inspect forensic evidence.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GsriViolationHistoryLog;
