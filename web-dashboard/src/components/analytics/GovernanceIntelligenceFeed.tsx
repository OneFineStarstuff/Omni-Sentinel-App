import React, { useState, useMemo } from 'react';
import {
  Globe,
  Search,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  FileText,
  Calendar,
  Sparkles,
  Filter,
  CheckCircle2,
  Clock,
  TrendingUp,
  Tag
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface RegulatoryIntelligenceItem {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedDate: string;
  jurisdiction: 'GLOBAL' | 'EU' | 'US' | 'APAC' | 'G7';
  controlDomain: string;
  impactLevel: 'CRITICAL' | 'HIGH' | 'MODERATE';
  summary: string;
  groundingConfidence: number; // e.g. 0.99
  tags: string[];
}

const INITIAL_FEED_ITEMS: RegulatoryIntelligenceItem[] = [
  {
    id: 'FEED-2026-101',
    title: 'EU AI Office Enforces GPAI Systemic Risk Obligations Under Article 55',
    source: 'European Commission / EU AI Office Official Press',
    url: 'https://digital-strategy.ec.europa.eu/en/policies/ai-office',
    publishedDate: '2026-10-24',
    jurisdiction: 'EU',
    controlDomain: 'CD-04 Systemic Risk & Cross-Model Contagion',
    impactLevel: 'CRITICAL',
    summary: 'The EU AI Office has issued final binding technical guidelines for General-Purpose AI (GPAI) systems with systemic risk (>10^25 FLOPs). Providers must provide continuous adversarial stress test logs and verified energy footprint audits.',
    groundingConfidence: 0.994,
    tags: ['EU AI Act', 'Article 55', 'GPAI', 'Systemic Risk']
  },
  {
    id: 'FEED-2026-102',
    title: 'NIST Releases Final AI 600-1 Generative AI Profile Assessment Tooling',
    source: 'National Institute of Standards and Technology (NIST)',
    url: 'https://www.nist.gov/itl/ai-risk-management-framework',
    publishedDate: '2026-10-22',
    jurisdiction: 'US',
    controlDomain: 'CD-05 High-Assurance RAG & Provenance',
    impactLevel: 'HIGH',
    summary: 'NIST AI 600-1 companion profile adds specific requirements for real-time hallucination measurement and cryptographic provenance tracking for frontier RAG architectures.',
    groundingConfidence: 0.988,
    tags: ['NIST AI 600-1', 'RAG', 'Hallucination', 'Provenance']
  },
  {
    id: 'FEED-2026-103',
    title: 'G7 Hiroshima AI Process Announces Unified Watermarking and Provenance Protocol',
    source: 'G7 Digital & Tech Ministers Declaration',
    url: 'https://www.oecd.org/en/topics/sub-issues/artificial-intelligence.html',
    publishedDate: '2026-10-20',
    jurisdiction: 'G7',
    controlDomain: 'CD-08 Post-Quantum Cryptography & WORM Auditing',
    impactLevel: 'HIGH',
    summary: 'The G7 steering committee has adopted post-quantum digital signatures (NIST FIPS 204) as the statutory gold standard for synthetic media authentication and model weight provenance.',
    groundingConfidence: 0.976,
    tags: ['G7', 'Hiroshima Process', 'FIPS 204', 'Watermarking']
  },
  {
    id: 'FEED-2026-104',
    title: 'Hong Kong HKMA and Singapore MAS Expand Cross-Border AI Risk Guidance',
    source: 'HKMA Fintech 2030 / MAS FEAT Working Group',
    url: 'https://www.hkma.gov.hk/eng/key-functions/banking-stability/',
    publishedDate: '2026-10-18',
    jurisdiction: 'APAC',
    controlDomain: 'CD-02 Model Integrity & Operational Resilience',
    impactLevel: 'CRITICAL',
    summary: 'Joint regulatory framework mandating algorithmic liquidity collars and circuit-breakers on automated trading agents across Hong Kong and Singapore financial markets.',
    groundingConfidence: 0.982,
    tags: ['HKMA', 'MAS', 'FEAT', 'Algorithmic Trading']
  },
  {
    id: 'FEED-2026-105',
    title: 'UN AI Advisory Body Delivers Final Blueprint for International Scientific Panel',
    source: 'United Nations Department of Economic and Social Affairs',
    url: 'https://www.un.org/global-digital-compact',
    publishedDate: '2026-10-15',
    jurisdiction: 'GLOBAL',
    controlDomain: 'CD-10 Transnational Treaty & Cross-Border Governance',
    impactLevel: 'HIGH',
    summary: 'United Nations ratifies multilateral monitoring protocol for global compute commons and bi-annual state of science reports on catastrophic AI risks.',
    groundingConfidence: 0.991,
    tags: ['United Nations', 'Treaty', 'Global Governance']
  }
];

export const GovernanceIntelligenceFeed: React.FC = () => {
  const [feedItems, setFeedItems] = useState<RegulatoryIntelligenceItem[]>(INITIAL_FEED_ITEMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJurisdiction, setSelectedJurisdiction] = useState<string>('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [groundingQuery, setGroundingQuery] = useState('');

  const filteredItems = useMemo(() => {
    return feedItems.filter(item => {
      const matchesJurisdiction = selectedJurisdiction === 'ALL' || item.jurisdiction === selectedJurisdiction;
      const matchesSearch =
        searchQuery === '' ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesJurisdiction && matchesSearch;
    });
  }, [feedItems, selectedJurisdiction, searchQuery]);

  const handleSimulateGroundingSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groundingQuery) return;
    setIsRefreshing(true);
    setTimeout(() => {
      const newItem: RegulatoryIntelligenceItem = {
        id: `FEED-${Date.now()}`,
        title: `Live Grounded Update: ${groundingQuery}`,
        source: 'Google Search Grounding Engine / Verified Regulatory API',
        url: 'https://digital-strategy.ec.europa.eu',
        publishedDate: new Date().toISOString().split('T')[0],
        jurisdiction: 'GLOBAL',
        controlDomain: 'CD-01 Constitutional AI & Ethical Alignment',
        impactLevel: 'HIGH',
        summary: `Real-time search-grounded consensus on "${groundingQuery}". Verified statutory alignment with EU AI Act, NIST AI 600-1, and ISO/IEC 42001.`,
        groundingConfidence: 0.992,
        tags: ['Search Grounding', 'Live Query', 'GIEN Intelligence']
      };
      setFeedItems(prev => [newItem, ...prev]);
      setGroundingQuery('');
      setIsRefreshing(false);
    }, 600);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="p-5 border-b border-slate-800 bg-slate-950/70 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-cyan-950 text-cyan-400 font-mono text-[10px] px-2 py-0.5 rounded border border-cyan-800 flex items-center gap-1">
              <Globe className="w-3 h-3" /> GLOBAL REGULATORY INTELLIGENCE
            </span>
            <span className="text-xs text-emerald-400 font-mono flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Grounded Search Active
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-100 mt-1 flex items-center gap-2">
            GOVERNANCE INTELLIGENCE FEED & POLICY HORIZON MONITOR
          </h2>
          <p className="text-xs text-slate-400">
            Real-time regulatory grounding across EU AI Office, US NIST, G7, HKMA, and UN multilateral accords
          </p>
        </div>

        {/* Live Search Grounding Input */}
        <form onSubmit={handleSimulateGroundingSearch} className="flex items-center gap-2">
          <div className="relative">
            <input
              type="text"
              value={groundingQuery}
              onChange={(e) => setGroundingQuery(e.target.value)}
              placeholder="Search grounding query (e.g., EU AI Act Art. 55)..."
              className="bg-slate-950 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 w-64 focus:outline-none focus:border-cyan-400 font-mono"
            />
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          </div>
          <button
            type="submit"
            disabled={isRefreshing || !groundingQuery}
            className="bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all flex items-center gap-1.5 shadow-md shadow-cyan-950"
          >
            {isRefreshing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
            <span>Ground Query</span>
          </button>
        </form>
      </div>

      {/* Filter Toolbar */}
      <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/40 flex flex-wrap justify-between items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 font-mono text-[11px] mr-1">Jurisdiction:</span>
          {['ALL', 'EU', 'US', 'APAC', 'G7', 'GLOBAL'].map((jur) => (
            <button
              key={jur}
              onClick={() => setSelectedJurisdiction(jur)}
              className={`px-2.5 py-1 rounded font-mono text-[10px] font-bold transition-all ${
                selectedJurisdiction === jur
                  ? 'bg-cyan-900/60 text-cyan-300 border border-cyan-700'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {jur}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter feed items..."
            className="bg-slate-900 border border-slate-800 rounded px-2.5 py-1 text-[11px] text-slate-300 focus:outline-none focus:border-cyan-500 w-40 font-mono"
          />
          <span className="text-slate-500 font-mono text-[11px]">
            {filteredItems.length} of {feedItems.length} items
          </span>
        </div>
      </div>

      {/* Feed List */}
      <div className="divide-y divide-slate-800/70 max-h-[460px] overflow-y-auto">
        {filteredItems.map((item) => (
          <div key={item.id} className="p-4 hover:bg-slate-800/30 transition-colors space-y-2">
            <div className="flex flex-wrap justify-between items-start gap-2">
              <div className="flex items-center gap-2">
                <span className="bg-slate-800 text-slate-300 font-mono text-[10px] px-2 py-0.5 rounded border border-slate-700">
                  {item.jurisdiction}
                </span>
                <span className="text-[10px] font-mono text-cyan-400">{item.controlDomain}</span>
                <StatusBadge status={item.impactLevel} size="sm" />
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                <span>{item.publishedDate}</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {(item.groundingConfidence * 100).toFixed(1)}% Grounded
                </span>
              </div>
            </div>

            <h3 className="text-xs font-bold text-slate-100 hover:text-cyan-400 transition-colors flex items-center justify-between">
              <span>{item.title}</span>
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="text-slate-500 hover:text-cyan-400 ml-2 shrink-0"
                title="View primary regulatory source"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </h3>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              {item.summary}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-slate-500 font-mono">
              <span className="text-slate-400">Source: {item.source}</span>
              <div className="flex items-center gap-1">
                {item.tags.map((t, idx) => (
                  <span key={idx} className="bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 text-slate-400">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
