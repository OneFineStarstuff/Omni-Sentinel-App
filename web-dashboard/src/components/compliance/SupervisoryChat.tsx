import React, { useMemo, useState } from 'react';
import {
  MessageSquare,
  Send,
  Pin,
  Search,
  BookOpen,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import { REGULATORY_FRAMEWORKS } from '../../data/gienDossierData';
import { OPA_FRAMEWORK_MAPPINGS } from './ComplianceMatrix';

export interface SupervisoryAnnotation {
  id: string;
  author: string;
  role: 'REGULATOR' | 'GOVERNANCE_ENGINEER' | 'CHIEF_RISK_OFFICER' | 'LEAD_WATCHSTANDER';
  timestamp: string;
  targetMetric: string;
  comment: string;
  isPinned: boolean;
  classification: 'OFFICIAL_AUDIT_NOTE' | 'OBSERVATION' | 'INCIDENT_TRIAGE';
}

const INITIAL_ANNOTATIONS: SupervisoryAnnotation[] = [
  {
    id: 'NOTE-2026-11-11-01',
    author: 'Dr. H. Lindqvist (EU AI Office Inspector)',
    role: 'REGULATOR',
    timestamp: '2026-11-11T01:15:20Z',
    targetMetric: 'S_sys (Composite Systemic Risk)',
    comment: 'Observed S_sys spike to 0.320 during 14:00 UTC stress window. Remained below 0.350 statutory ceiling. Annex IV technical file verified.',
    isPinned: true,
    classification: 'OFFICIAL_AUDIT_NOTE'
  },
  {
    id: 'NOTE-2026-11-10-88',
    author: 'K. Vance (Principal DevSecOps Engineer)',
    role: 'GOVERNANCE_ENGINEER',
    timestamp: '2026-11-10T20:45:00Z',
    targetMetric: 'C-SRI (Contagion)',
    comment: 'C-SRI exceeded 0.400 threshold due to multi-agent synchronization. Circuit breaker ACT-UC-01 successfully throttled cross-replication rate by 75%.',
    isPinned: true,
    classification: 'INCIDENT_TRIAGE'
  },
  {
    id: 'NOTE-2026-11-10-52',
    author: 'M. Chen (GIEN Planetary Watchstander)',
    role: 'LEAD_WATCHSTANDER',
    timestamp: '2026-11-10T15:30:10Z',
    targetMetric: 'p(doom)_kernel',
    comment: 'Kernel containment rupture probability steady at 0.0015%. All 24 constitutional invariants formally verified by TLC/Apalache model checker.',
    isPinned: false,
    classification: 'OBSERVATION'
  }
];

export const SupervisoryChat: React.FC = () => {
  const [annotations, setAnnotations] = useState<SupervisoryAnnotation[]>(INITIAL_ANNOTATIONS);
  const [newComment, setNewComment] = useState('');
  const [targetMetric, setTargetMetric] = useState('S_sys (Composite Systemic Risk)');
  const [classification, setClassification] = useState<SupervisoryAnnotation['classification']>('OBSERVATION');
  const [isExpanded, setIsExpanded] = useState(true);
  const [lookupQuery, setLookupQuery] = useState('');
  const { showToast } = useToast();

  const lookupResults = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    const fwMatches = REGULATORY_FRAMEWORKS.filter(
      (f) =>
        !q ||
        f.shortName.toLowerCase().includes(q) ||
        f.fullName.toLowerCase().includes(q) ||
        f.articles.toLowerCase().includes(q)
    ).slice(0, 3);
    const opaMatches = OPA_FRAMEWORK_MAPPINGS.filter(
      (p) =>
        !q ||
        p.policyName.toLowerCase().includes(q) ||
        p.frameworkName.toLowerCase().includes(q) ||
        p.statutoryArticle.toLowerCase().includes(q)
    ).slice(0, 3);
    return { fwMatches, opaMatches };
  }, [lookupQuery]);

  const handleCiteClause = (citationText: string) => {
    setNewComment((prev) =>
      prev.trim() ? `${prev.trim()} | Ref: ${citationText}` : `Ref: ${citationText}`
    );
    setClassification('OFFICIAL_AUDIT_NOTE');
  };

  const handleAddAnnotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const newEntry: SupervisoryAnnotation = {
      id: `NOTE-${Date.now().toString().slice(-6)}`,
      author: 'Current Operator (Governance Console)',
      role: 'GOVERNANCE_ENGINEER',
      timestamp: new Date().toISOString(),
      targetMetric,
      comment: newComment.trim(),
      isPinned: false,
      classification
    };

    setAnnotations([newEntry, ...annotations]);
    setNewComment('');
    showToast('Supervisory observation logged and anchored to executive telemetry.', {
      title: 'Annotation Added',
      variant: 'SUCCESS'
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex justify-between items-center pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-cyan-400" />
          <h2 className="text-sm font-bold uppercase text-white tracking-wider">
            Supervisory Chat &amp; Collaborative Telemetry Annotations
          </h2>
          <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
            Regulator &amp; Engineer Collab
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-slate-400 hover:text-white p-1 rounded"
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-4 space-y-4">
          {/* Grounded Local Regulatory Clause & OPA Policy Lookup Helper */}
          <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[10px] text-cyan-400 font-bold uppercase flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Regulatory Clause &amp; OPA Control Lookup
              </span>
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="Search EU AI Act, DORA, NIST, WORM..."
                  className="w-full bg-slate-900 border border-slate-800 rounded pl-8 pr-2.5 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
              {lookupResults.fwMatches.map((fw) => (
                <div
                  key={fw.id}
                  className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-200 truncate">
                      {fw.shortName} ({fw.articles})
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      Coverage: {fw.overallScore}% • Gaps: {fw.gapCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCiteClause(`${fw.shortName} [${fw.articles}] (${fw.overallScore}%)`)}
                    className="px-2 py-1 rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 text-[10px] shrink-0"
                  >
                    Cite
                  </button>
                </div>
              ))}
              {lookupResults.opaMatches.map((op) => (
                <div
                  key={op.policyId}
                  className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-indigo-300 truncate">
                      {op.policyId}: {op.policyName}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {op.frameworkName} — {op.statutoryArticle} ({op.status})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCiteClause(`${op.policyId} (${op.statutoryArticle}, Status=${op.status})`)}
                    className="px-2 py-1 rounded bg-indigo-950 hover:bg-indigo-900 text-indigo-300 border border-indigo-800 text-[10px] shrink-0"
                  >
                    Cite
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Annotation Creation Form */}
          <form onSubmit={handleAddAnnotation} className="bg-slate-950 border border-slate-800 p-3.5 rounded-lg space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-slate-500 uppercase block mb-1">Target Telemetry Metric:</label>
                <select
                  value={targetMetric}
                  onChange={(e) => setTargetMetric(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded p-1.5 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
                >
                  <option value="S_sys (Composite Systemic Risk)">S_sys (Composite Systemic Risk)</option>
                  <option value="G-SRI (Global Systemic Risk)">G-SRI (Global Systemic Risk)</option>
                  <option value="C-SRI (Contagion)">C-SRI (Contagion)</option>
                  <option value="p(doom)_kernel">p(doom)_kernel (Containment)</option>
                  <option value="Δ_drift (Semantic)">Δ_drift (Semantic Representation Drift)</option>
                  <option value="RTEE Enclave Density">RTEE Enclave Attestation Density</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-500 uppercase block mb-1">Annotation Classification:</label>
                <select
                  value={classification}
                  onChange={(e) => setClassification(e.target.value as SupervisoryAnnotation['classification'])}
                  className="w-full bg-slate-900 border border-slate-800 rounded p-1.5 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
                >
                  <option value="OBSERVATION">Observation (General Note)</option>
                  <option value="OFFICIAL_AUDIT_NOTE">Official Audit Note (Regulator)</option>
                  <option value="INCIDENT_TRIAGE">Incident Triage (DevSecOps)</option>
                </select>
              </div>
            </div>

            <div>
              <textarea
                rows={2}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Enter context-aware supervisory observation or regulatory finding..."
                className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-200 text-xs focus:outline-none focus:border-cyan-500 resize-none font-mono"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>POST ANNOTATION</span>
              </button>
            </div>
          </form>

          {/* Annotations List */}
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {annotations.map((note) => (
              <div
                key={note.id}
                className={`p-3 rounded-lg border ${
                  note.classification === 'OFFICIAL_AUDIT_NOTE'
                    ? 'bg-cyan-950/20 border-cyan-800/80'
                    : note.classification === 'INCIDENT_TRIAGE'
                    ? 'bg-amber-950/20 border-amber-800/80'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1 pb-1.5 border-b border-slate-800/60">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-xs">{note.author}</span>
                    <span className="text-[10px] text-cyan-400">[{note.role}]</span>
                    {note.isPinned && (
                      <span className="text-amber-400 text-[10px] flex items-center gap-0.5">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500">
                    <span>Target: <strong className="text-indigo-300">{note.targetMetric}</strong></span>
                    <span>• {note.timestamp.slice(11, 19)} UTC</span>
                  </div>
                </div>

                <p className="mt-2 text-slate-300 text-xs leading-relaxed">
                  {note.comment}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
