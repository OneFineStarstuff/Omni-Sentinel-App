import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { DataSourceBadge } from './DataSourceBadge';
import { EMERGING_CONTAINMENT_RISKS } from './types';

export const EmergingContainmentRisksPanel: React.FC = () => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-4">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-sm font-mono font-bold text-cyan-400 uppercase flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            ENHANCED EMERGING AGI/ASI CONTAINMENT RISK SUMMARIZER
          </h2>
          <DataSourceBadge source="STATIC_REFERENCE" compact />
        </div>
        <p className="text-xs font-mono text-slate-400 mt-1">
          Tri-part forensic decomposition: Observed Telemetry Indicators, Challenged Policy Invariants, and Emergent AGI/ASI Factors.
        </p>
      </div>
      <span className="text-[10px] font-mono bg-cyan-950/60 border border-cyan-800 text-cyan-300 px-2.5 py-1 rounded">
        {EMERGING_CONTAINMENT_RISKS.length} ACTIVE RISK VECTORS ANALYZED
      </span>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {EMERGING_CONTAINMENT_RISKS.map((risk) => (
        <div
          key={risk.id}
          className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs space-y-3"
        >
          <div className="flex justify-between items-start gap-2 border-b border-slate-800 pb-2.5">
            <div>
              <span className="text-[10px] text-cyan-400 font-bold block">
                {risk.id} — {risk.domain}
              </span>
              <h3 className="text-slate-100 font-bold text-sm mt-0.5">{risk.title}</h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                risk.severity === 'CRITICAL'
                  ? 'bg-red-950 text-red-400 border border-red-800'
                  : 'bg-amber-950 text-amber-400 border border-amber-800'
              }`}
            >
              {risk.severity}
            </span>
          </div>

          <div className="space-y-2 text-[11px] leading-relaxed">
            <div className="p-2.5 rounded bg-slate-900/90 border-l-2 border-cyan-500">
              <span className="text-cyan-400 font-bold uppercase block text-[10px] mb-0.5">
                1. Observed Indicators &amp; Anomalies
              </span>
              <p className="text-slate-300">{risk.observedIndicators}</p>
            </div>
            <div className="p-2.5 rounded bg-slate-900/90 border-l-2 border-amber-500">
              <span className="text-amber-400 font-bold uppercase block text-[10px] mb-0.5">
                2. Challenged Containment Policy or Threshold Invariant
              </span>
              <p className="text-slate-300">{risk.challengedPolicyOrThreshold}</p>
            </div>
            <div className="p-2.5 rounded bg-slate-900/90 border-l-2 border-purple-500">
              <span className="text-purple-400 font-bold uppercase block text-[10px] mb-0.5">
                3. Contributing Factors &amp; Emergent Behaviors
              </span>
              <p className="text-slate-300">{risk.contributingFactorsAndBehaviors}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);
