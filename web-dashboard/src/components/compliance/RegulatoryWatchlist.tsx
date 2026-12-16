import React, { useState } from 'react';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Filter,
  ExternalLink,
  Shield,
  Layers,
  ArrowRight
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface WatchlistRegulation {
  id: string;
  name: string;
  authority: string;
  jurisdiction: string;
  deadlineDate: string;
  daysRemaining: number;
  priority: 'CRITICAL_URGENT' | 'HIGH' | 'MEDIUM';
  complianceAction: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'AUDIT_READY';
}

const REGULATORY_WATCHLIST_DATA: WatchlistRegulation[] = [
  {
    id: 'WL-01',
    name: 'EU AI Act Article 51 (Systemic Risk GPAI)',
    authority: 'EU AI Office',
    jurisdiction: 'European Union',
    deadlineDate: '2026-11-20',
    daysRemaining: 11,
    priority: 'CRITICAL_URGENT',
    complianceAction: 'Submit standardized Model Card, adversarial red-team dossier, and energy consumption profile.',
    status: 'IN_PROGRESS'
  },
  {
    id: 'WL-02',
    name: 'DORA Article 12 (ICT Third-Party Risk)',
    authority: 'European Banking Authority (EBA)',
    jurisdiction: 'European Union',
    deadlineDate: '2026-12-01',
    daysRemaining: 22,
    priority: 'HIGH',
    complianceAction: 'Attest 99.9% RTEE enclave density and deploy multi-cloud kill-switch fallback mechanism.',
    status: 'AUDIT_READY'
  },
  {
    id: 'WL-03',
    name: 'NIST AI 600-1 (Generative AI Profile)',
    authority: 'NIST AI Safety Institute',
    jurisdiction: 'United States',
    deadlineDate: '2026-12-15',
    daysRemaining: 36,
    priority: 'HIGH',
    complianceAction: 'Publish demographic disparate impact benchmarks and proof-of-grounding test harness.',
    status: 'IN_PROGRESS'
  },
  {
    id: 'WL-04',
    name: 'ISO/IEC 42001:2023 (Annex A Recertification)',
    authority: 'ISO / IEC Certification Body',
    jurisdiction: 'Global / Multi-National',
    deadlineDate: '2027-01-10',
    daysRemaining: 62,
    priority: 'MEDIUM',
    complianceAction: 'Complete annual surveillance audit across 10 GIEN Control Domains.',
    status: 'PENDING'
  },
  {
    id: 'WL-05',
    name: 'Protocol SGR-028 (Planetary Containment Review)',
    authority: 'GIEN Interstellar Supervisory Council',
    jurisdiction: 'GIEN Mesh',
    deadlineDate: '2026-11-30',
    daysRemaining: 21,
    priority: 'CRITICAL_URGENT',
    complianceAction: 'Formally verify 24 constitutional invariants via TLA+ and re-commit WORM Merkle root.',
    status: 'AUDIT_READY'
  }
];

export const RegulatoryWatchlist: React.FC = () => {
  const [watchlist, setWatchlist] = useState<WatchlistRegulation[]>(REGULATORY_WATCHLIST_DATA);
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const { showToast } = useToast();

  const filteredWatchlist = watchlist.filter(
    item => priorityFilter === 'ALL' || item.priority === priorityFilter
  );

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Regulatory Watchlist & Prioritised Statutory Deadlines
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Real-Time Feed Polling
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Prioritised chronological summary of upcoming statutory milestones and compliance filings across the 18 global and treaty-grade AI safety frameworks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Priorities</option>
            <option value="CRITICAL_URGENT">Critical Urgent (≤ 30 Days)</option>
            <option value="HIGH">High Priority</option>
            <option value="MEDIUM">Medium Priority</option>
          </select>
        </div>
      </div>

      {/* Deadlines Cards */}
      <div className="mt-4 space-y-3">
        {filteredWatchlist.map((item) => {
          const isUrgent = item.priority === 'CRITICAL_URGENT';

          return (
            <div
              key={item.id}
              className={`p-3.5 rounded-lg border transition-all ${
                isUrgent
                  ? 'bg-amber-950/20 border-amber-800/80'
                  : 'bg-slate-950 border-slate-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-2 border-b border-slate-800/60">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-cyan-300">
                    [{item.jurisdiction}]
                  </span>
                  <span className="font-bold text-white text-xs">{item.name}</span>
                  <span className="text-[10px] text-slate-500">({item.authority})</span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isUrgent
                        ? 'bg-red-950 text-red-300 border border-red-800 animate-pulse'
                        : 'bg-indigo-950 text-indigo-300 border border-indigo-800'
                    }`}
                  >
                    {item.daysRemaining} DAYS REMAINING ({item.deadlineDate})
                  </span>

                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {item.status.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="mt-2.5 flex justify-between items-center text-[11px]">
                <div className="text-slate-300">
                  <span className="text-slate-500 uppercase text-[10px] mr-1">Required Action:</span>
                  <span>{item.complianceAction}</span>
                </div>

                <button
                  onClick={() => {
                    showToast(`Dispatched compliance checklist for ${item.name}.`, {
                      title: 'Checklist Prepared',
                      variant: 'INFO'
                    });
                  }}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded text-[10px] font-bold transition-colors ml-4 shrink-0"
                >
                  Prepare Checklist
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
