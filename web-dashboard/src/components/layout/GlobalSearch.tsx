import React, { useState, useMemo, useRef, useEffect } from 'react';
import Fuse, { type IFuseOptions } from 'fuse.js';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  ArrowRight,
  LayoutDashboard,
  Activity,
  Shield,
  Layers,
  Sparkles,
  FileCode2,
  Command,
} from 'lucide-react';
import { GLOBAL_SEARCH_CATALOG } from '../../utils/globalSearchCatalog';
import { GOV_SEARCH_CORPUS } from '../compliance/GlobalGovSearch';
import { GIEN_RISK_INDICES, GIEN_CONTROL_DOMAINS } from '../../data/gienDossierData';

export type UnifiedSearchCategory = 'PAGE' | 'TELEMETRY' | 'POLICY';

export interface GlobalSearchEntry {
  id: string;
  title: string;
  category: UnifiedSearchCategory;
  subLabel: string;
  route: string;
  description: string;
  keywords: string[];
  metricBadge?: string;
}

const FUSE_OPTIONS: IFuseOptions<GlobalSearchEntry> = {
  keys: [
    { name: 'title', weight: 0.45 },
    { name: 'keywords', weight: 0.25 },
    { name: 'subLabel', weight: 0.15 },
    { name: 'description', weight: 0.1 },
    { name: 'id', weight: 0.05 },
  ],
  threshold: 0.36,
  includeScore: true,
  ignoreLocation: true,
  minMatchCharLength: 1,
};

interface GlobalSearchProps {
  onOpenCommandPalette?: () => void;
}

export const GlobalSearch: React.FC<GlobalSearchProps> = ({
  onOpenCommandPalette,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | UnifiedSearchCategory>('ALL');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Build unified Fuse.js index spanning Dashboard Pages, Telemetry Datasets, and Governance Policies
  const unifiedCorpus = useMemo<GlobalSearchEntry[]>(() => {
    const pageEntries: GlobalSearchEntry[] = GLOBAL_SEARCH_CATALOG.filter(
      (item) => item.category === 'DASHBOARD' || item.category === 'GOVERNANCE_STACK'
    ).map((item) => ({
      id: item.id,
      title: item.name,
      category: 'PAGE',
      subLabel: item.badge || item.category.replace('_', ' '),
      route: item.route,
      description: item.description,
      keywords: [...item.keywords, item.route],
      metricBadge: item.route,
    }));

    const telemetryIndexEntries: GlobalSearchEntry[] = GIEN_RISK_INDICES.map((idx) => ({
      id: `TEL-${idx.id}`,
      title: `${idx.symbol} — ${idx.name}`,
      category: 'TELEMETRY',
      subLabel: 'SYSTEMIC RISK DATASET',
      route: idx.id === 'S_sys' || idx.id === 'G-SRI' ? '/telemetry' : '/risk-indices',
      description: `${idx.methodology} Threshold: ${idx.threshold}. Current: ${idx.value}`,
      keywords: [
        idx.id,
        idx.symbol,
        idx.name,
        ...idx.regulatoryMappings,
        ...idx.contributingFactors,
        'telemetry',
        'dataset',
        'drift',
        'regression',
      ],
      metricBadge: `${idx.value} (${idx.status})`,
    }));

    const telemetryComponentEntries: GlobalSearchEntry[] = GLOBAL_SEARCH_CATALOG.filter(
      (item) => item.category === 'TELEMETRY_COMPONENT' || item.category === 'CRYPTO_AUDIT'
    ).map((item) => ({
      id: item.id,
      title: item.name,
      category: 'TELEMETRY',
      subLabel: item.badge || 'TELEMETRY MODULE',
      route: item.route,
      description: item.description,
      keywords: [...item.keywords, 'telemetry', 'dataset'],
      metricBadge: item.route,
    }));

    const policyEntries: GlobalSearchEntry[] = GOV_SEARCH_CORPUS.map((gov) => ({
      id: `POL-${gov.id}`,
      title: gov.title,
      category: 'POLICY',
      subLabel: gov.categoryLabel.toUpperCase(),
      route: gov.route === '/systemic-telemetry'
        ? '/telemetry'
        : gov.route === '/constitutional-invariants'
        ? '/constitutional'
        : gov.route === '/rag-governance'
        ? '/rag'
        : gov.route === '/agent-interoperability'
        ? '/eaip'
        : gov.route === '/oscal'
        ? '/oscal-compliance'
        : gov.route,
      description: `${gov.identifier} (${gov.jurisdiction}) — ${gov.summary}`,
      keywords: [gov.identifier, gov.jurisdiction, ...gov.tags, 'policy', 'governance', 'opa', 'rego'],
      metricBadge: gov.complianceLevel,
    }));

    const domainPolicyEntries: GlobalSearchEntry[] = GIEN_CONTROL_DOMAINS.map((dom) => ({
      id: `DOM-${dom.code}`,
      title: `${dom.code}: ${dom.name}`,
      category: 'POLICY',
      subLabel: 'GIEN CONTROL DOMAIN',
      route: '/control-domains',
      description: `${dom.oscalControlId} • ${dom.description}`,
      keywords: [dom.code, dom.name, dom.oscalControlId, 'control domain', 'compliance', 'policy'],
      metricBadge: `${dom.complianceScore}% (${dom.activeControls} ctrls)`,
    }));

    return [
      ...pageEntries,
      ...telemetryIndexEntries,
      ...telemetryComponentEntries,
      ...policyEntries,
      ...domainPolicyEntries,
    ];
  }, []);

  const fuse = useMemo(() => new Fuse(unifiedCorpus, FUSE_OPTIONS), [unifiedCorpus]);

  const results = useMemo(() => {
    const trimmed = query.trim();
    const base = trimmed
      ? fuse.search(trimmed).map((r) => r.item)
      : unifiedCorpus;

    const filtered =
      categoryFilter === 'ALL'
        ? base
        : base.filter((entry) => entry.category === categoryFilter);

    return filtered.slice(0, 12);
  }, [query, categoryFilter, fuse, unifiedCorpus]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, categoryFilter]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Support "/" shortcut to focus global header search when not typing in an input
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (e.key === '/' && !isInput) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsDropdownOpen(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleSelect = (entry: GlobalSearchEntry) => {
    navigate(entry.route);
    setIsDropdownOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsDropdownOpen(true);
      setSelectedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsDropdownOpen(true);
      setSelectedIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      handleSelect(results[selectedIndex]);
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
      inputRef.current?.blur();
    }
  };

  const renderCategoryIcon = (cat: UnifiedSearchCategory) => {
    switch (cat) {
      case 'PAGE':
        return <LayoutDashboard className="w-3.5 h-3.5 text-cyan-400 shrink-0" />;
      case 'TELEMETRY':
        return <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      case 'POLICY':
        return <Shield className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />;
      default:
        return <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
    }
  };

  const getCategoryPillClass = (cat: UnifiedSearchCategory) => {
    switch (cat) {
      case 'PAGE':
        return 'bg-cyan-950/80 text-cyan-300 border-cyan-800';
      case 'TELEMETRY':
        return 'bg-emerald-950/80 text-emerald-300 border-emerald-800';
      case 'POLICY':
        return 'bg-fuchsia-950/80 text-fuchsia-300 border-fuchsia-800';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div ref={wrapperRef} className="relative flex-1 max-w-md mx-2" data-testid="global-search">
      <div className="flex items-center bg-slate-950/90 border border-slate-700 focus-within:border-cyan-400 rounded-full px-3 py-1 text-xs font-mono transition-colors shadow-inner">
        <Search className="w-3.5 h-3.5 text-cyan-400 mr-2 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsDropdownOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsDropdownOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Global Search: pages, S_sys telemetry, OPA policies..."
          className="w-full bg-transparent text-slate-100 placeholder-slate-500 focus:outline-none text-xs"
          aria-label="GlobalSearch Fuse.js Input"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-slate-400 hover:text-slate-200 mr-1.5"
            title="Clear search"
            aria-label="Clear search query"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="hidden sm:inline-flex items-center gap-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded text-[10px] border border-slate-700 shrink-0"
            title="Open Cryptographic Proof & Ledger Search (Ctrl+K)"
          >
            <Command className="w-2.5 h-2.5" />K
          </button>
        )}
      </div>

      {isDropdownOpen && (
        <div className="absolute left-0 right-0 mt-2 bg-slate-900 border border-cyan-700/70 rounded-xl shadow-2xl overflow-hidden z-50 max-h-[28rem] flex flex-col">
          {/* Category Filter Header */}
          <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'ALL', label: `All (${unifiedCorpus.length})` },
                  { id: 'PAGE', label: 'Pages' },
                  { id: 'TELEMETRY', label: 'Telemetry' },
                  { id: 'POLICY', label: 'Policies' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-2 py-0.5 rounded-full border transition-colors ${
                    categoryFilter === tab.id
                      ? 'bg-cyan-950 text-cyan-300 border-cyan-600 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-slate-500">FUSE.JS ({results.length} SHOWN)</span>
          </div>

          {results.length === 0 ? (
            <div className="p-5 text-center text-xs font-mono text-slate-400 space-y-1">
              <FileCode2 className="w-5 h-5 mx-auto text-slate-500" />
              <div>No pages, telemetry datasets, or policies match &ldquo;{query}&rdquo;.</div>
              <div className="text-[10px] text-slate-500">
                Try &ldquo;S_sys&rdquo;, &ldquo;Compliance&rdquo;, &ldquo;EU AI Act&rdquo;, &ldquo;SCRAM&rdquo;, or &ldquo;PQC&rdquo;.
              </div>
            </div>
          ) : (
            <div className="overflow-y-auto divide-y divide-slate-800/70">
              {results.map((entry, idx) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleSelect(entry)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-3 transition-colors font-mono ${
                    idx === selectedIndex
                      ? 'bg-cyan-950/60 text-slate-100'
                      : 'hover:bg-slate-800/60 text-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5">{renderCategoryIcon(entry.category)}</div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {entry.title}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded border ${getCategoryPillClass(
                            entry.category
                          )}`}
                        >
                          {entry.category}
                        </span>
                        {entry.metricBadge && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                            {entry.metricBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                        {entry.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-1" />
                </button>
              ))}
            </div>
          )}

          <div className="px-3 py-1.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-[10px] font-mono text-slate-500">
            <span className="flex items-center gap-1">
              <Layers className="w-3 h-3 text-cyan-500" />
              Press &uarr;&darr; to navigate &bull; Enter to open &bull; / to focus
            </span>
            <span>Omni-Sentinel Unified Index</span>
          </div>
        </div>
      )}
    </div>
  );
};
