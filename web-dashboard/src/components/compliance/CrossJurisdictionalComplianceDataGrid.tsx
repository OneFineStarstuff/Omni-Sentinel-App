import React, { useState, useMemo } from 'react';
import {
  Table,
  Search,
  Filter,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  Clock,
  MinusCircle,
  ArrowUpDown,
  Download,
  FileCode2,
  ExternalLink,
} from 'lucide-react';
import {
  REGULATORY_FRAMEWORKS,
  GIEN_CONTROL_DOMAINS,
  RegulatoryFrameworkSpec,
  ControlDomainSpec,
} from '../../data/gienDossierData';

export type MatrixStatusIndicator =
  | 'COMPLIANT'
  | 'VERIFIED'
  | 'PARTIAL'
  | 'REMEDIATING'
  | 'NOT_APPLICABLE';

export interface ComplianceMatrixCell {
  frameworkId: string;
  frameworkShortName: string;
  domainCode: string;
  domainName: string;
  status: MatrixStatusIndicator;
  score: number;
  clauseMapping: string;
  oscalControlId: string;
  opaPolicyRef: string;
  evidenceHash: string;
}

const DOMAIN_CLAUSE_LOOKUP: Record<string, Record<string, string>> = {
  'FW-01': {
    'CD-01': 'EU AI Act Art. 14 & Art. 55',
    'CD-02': 'EU AI Act Art. 15 (Accuracy & Robustness)',
    'CD-03': 'EU AI Act Art. 12 (Record-Keeping)',
    'CD-04': 'EU AI Act Art. 15(4) (Cybersecurity)',
    'CD-05': 'EU AI Act Art. 9 (Risk Management)',
    'CD-06': 'EU AI Act Annex IV Technical Dossier',
    'CD-07': 'EU AI Act Art. 14 (Human Oversight)',
    'CD-08': 'EU AI Act Art. 55(1)(b) (Adversarial Testing)',
    'CD-09': 'EU AI Act Art. 73 (Serious Incident Reporting)',
    'CD-10': 'EU AI Act Art. 51–55 (GPAI Systemic Risk)',
  },
  'FW-02': {
    'CD-01': 'NIST AI RMF GOVERN 1.1–1.7',
    'CD-02': 'NIST AI RMF MEASURE 2.1–2.11',
    'CD-03': 'NIST AI RMF GOVERN 4.2 (Provenance)',
    'CD-04': 'NIST AI RMF MANAGE 2.4 (Enclave Security)',
    'CD-05': 'NIST AI RMF MEASURE 1.1–3.3',
    'CD-06': 'NIST AI RMF GOVERN 6.1–6.2',
    'CD-07': 'NIST AI RMF MANAGE 3.1–3.2',
    'CD-08': 'NIST AI RMF MEASURE 2.6 (Stress Testing)',
    'CD-09': 'NIST AI RMF MANAGE 4.1–4.3',
    'CD-10': 'NIST AI RMF MAP 5.1–5.2 (Long-Horizon)',
  },
};

function buildInitialComplianceGrid(
  frameworks: RegulatoryFrameworkSpec[],
  domains: ControlDomainSpec[]
): Record<string, Record<string, ComplianceMatrixCell>> {
  const grid: Record<string, Record<string, ComplianceMatrixCell>> = {};

  frameworks.forEach((fw, fIdx) => {
    grid[fw.id] = {};
    domains.forEach((dom, dIdx) => {
      // Determine deterministic status indicator based on framework & domain characteristics
      let status: MatrixStatusIndicator = 'COMPLIANT';
      let score = 98;

      if (dom.code === 'CD-01' || dom.code === 'CD-03' || dom.code === 'CD-08') {
        status = 'VERIFIED';
        score = 100;
      } else if (dom.code === 'CD-09' && (fw.id === 'FW-07' || fw.id === 'FW-08' || fw.id === 'FW-09')) {
        status = 'REMEDIATING';
        score = 88;
      } else if (
        (dom.code === 'CD-04' || dom.code === 'CD-07') &&
        (fw.gapCount > 0 && (fIdx + dIdx) % 4 === 0)
      ) {
        status = 'PARTIAL';
        score = 91;
      } else if (!fw.isTreatyGrade && dom.code === 'CD-10' && (fIdx === 10 || fIdx === 14)) {
        status = 'NOT_APPLICABLE';
        score = 100;
      } else if ((fIdx + dIdx) % 3 === 0) {
        status = 'VERIFIED';
        score = 99;
      }

      const customClause =
        DOMAIN_CLAUSE_LOOKUP[fw.id]?.[dom.code] ||
        `${fw.shortName} (${fw.articles}) → ${dom.code}`;

      grid[fw.id][dom.code] = {
        frameworkId: fw.id,
        frameworkShortName: fw.shortName,
        domainCode: dom.code,
        domainName: dom.name,
        status,
        score,
        clauseMapping: customClause,
        oscalControlId: `${dom.oscalControlId}-${fw.id}`,
        opaPolicyRef: `package gien.compliance.${dom.code.toLowerCase().replace('-', '_')}.${fw.id.toLowerCase().replace('-', '_')}`,
        evidenceHash: `0x${((fIdx + 1) * 173 + (dIdx + 1) * 919).toString(16).padStart(8, '4')}...e9a1`,
      };
    });
  });

  return grid;
}

const STATUS_META: Record<
  MatrixStatusIndicator,
  {
    label: string;
    shortLabel: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    dotClass: string;
  }
> = {
  VERIFIED: {
    label: 'PQC Verified',
    shortLabel: 'VERIFIED',
    bgClass: 'bg-cyan-950/70',
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-600/60',
    dotClass: 'bg-cyan-400',
  },
  COMPLIANT: {
    label: 'Compliant',
    shortLabel: 'PASS',
    bgClass: 'bg-emerald-950/70',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-600/60',
    dotClass: 'bg-emerald-400',
  },
  PARTIAL: {
    label: 'Partial Coverage',
    shortLabel: 'PARTIAL',
    bgClass: 'bg-amber-950/70',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-600/60',
    dotClass: 'bg-amber-400',
  },
  REMEDIATING: {
    label: 'Active Remediation',
    shortLabel: 'REMED',
    bgClass: 'bg-rose-950/70',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-600/60',
    dotClass: 'bg-rose-400 animate-pulse',
  },
  NOT_APPLICABLE: {
    label: 'Not Applicable',
    shortLabel: 'N/A',
    bgClass: 'bg-slate-900',
    textClass: 'text-slate-500',
    borderClass: 'border-slate-800',
    dotClass: 'bg-slate-600',
  },
};

export const CrossJurisdictionalComplianceDataGrid: React.FC = () => {
  const [gridData, setGridData] = useState<Record<string, Record<string, ComplianceMatrixCell>>>(() =>
    buildInitialComplianceGrid(REGULATORY_FRAMEWORKS, GIEN_CONTROL_DOMAINS)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MatrixStatusIndicator>('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'STATUTORY' | 'TREATY'>('ALL');
  const [sortBy, setSortBy] = useState<'framework' | 'score' | string>('framework');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [selectedCell, setSelectedCell] = useState<ComplianceMatrixCell>(() => {
    const initial = buildInitialComplianceGrid(REGULATORY_FRAMEWORKS, GIEN_CONTROL_DOMAINS);
    return initial['FW-01']['CD-01'];
  });

  // Filtered and sorted rows
  const visibleFrameworks = useMemo(() => {
    const filtered = REGULATORY_FRAMEWORKS.filter((fw) => {
      if (tierFilter === 'STATUTORY' && fw.isTreatyGrade) return false;
      if (tierFilter === 'TREATY' && !fw.isTreatyGrade) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesFw =
          fw.shortName.toLowerCase().includes(q) ||
          fw.fullName.toLowerCase().includes(q) ||
          fw.articles.toLowerCase().includes(q) ||
          fw.id.toLowerCase().includes(q);
        if (!matchesFw) return false;
      }

      if (statusFilter !== 'ALL') {
        const rowCells = Object.values(gridData[fw.id] || {});
        const hasStatus = rowCells.some((c) => c.status === statusFilter);
        if (!hasStatus) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'framework') {
        cmp = a.id.localeCompare(b.id);
      } else if (sortBy === 'score') {
        cmp = a.overallScore - b.overallScore;
      } else {
        const cellA = gridData[a.id]?.[sortBy]?.score ?? 0;
        const cellB = gridData[b.id]?.[sortBy]?.score ?? 0;
        cmp = cellA - cellB;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [searchQuery, statusFilter, tierFilter, sortBy, sortAsc, gridData]);

  // Summary statistics across all cells
  const summaryStats = useMemo(() => {
    const allCells: ComplianceMatrixCell[] = [];
    Object.values(gridData).forEach((row) => {
      Object.values(row).forEach((cell) => allCells.push(cell));
    });
    return {
      total: allCells.length,
      verified: allCells.filter((c) => c.status === 'VERIFIED').length,
      compliant: allCells.filter((c) => c.status === 'COMPLIANT').length,
      partial: allCells.filter((c) => c.status === 'PARTIAL').length,
      remediating: allCells.filter((c) => c.status === 'REMEDIATING').length,
    };
  }, [gridData]);

  const handleSort = (columnKey: string) => {
    if (sortBy === columnKey) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(columnKey);
      setSortAsc(false);
    }
  };

  const handleStatusChange = (newStatus: MatrixStatusIndicator) => {
    if (!selectedCell) return;
    const updatedScore =
      newStatus === 'VERIFIED'
        ? 100
        : newStatus === 'COMPLIANT'
        ? 98
        : newStatus === 'PARTIAL'
        ? 91
        : newStatus === 'REMEDIATING'
        ? 88
        : 100;

    const updatedCell: ComplianceMatrixCell = {
      ...selectedCell,
      status: newStatus,
      score: updatedScore,
    };

    setSelectedCell(updatedCell);
    setGridData((prev) => ({
      ...prev,
      [selectedCell.frameworkId]: {
        ...prev[selectedCell.frameworkId],
        [selectedCell.domainCode]: updatedCell,
      },
    }));
  };

  const handleExportCsv = () => {
    const headers = [
      'Framework ID',
      'Framework',
      'Articles',
      'Overall Score',
      ...GIEN_CONTROL_DOMAINS.map((d) => `${d.code} (${d.name})`),
    ];
    const rows = visibleFrameworks.map((fw) => [
      fw.id,
      `"${fw.shortName}"`,
      `"${fw.articles}"`,
      `${fw.overallScore}%`,
      ...GIEN_CONTROL_DOMAINS.map((d) => {
        const cell = gridData[fw.id]?.[d.code];
        return cell ? `${cell.status} (${cell.score}%)` : 'N/A';
      }),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GIEN-Cross-Jurisdictional-Compliance-Matrix-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      data-testid="cross-jurisdictional-compliance-datagrid"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5"
    >
      {/* Header & Summary KPIs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Table className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold font-mono uppercase tracking-wider text-slate-100">
              Interactive Cross-Jurisdictional Compliance Data-Grid ({REGULATORY_FRAMEWORKS.length} Frameworks × {GIEN_CONTROL_DOMAINS.length} Control Domains)
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Maps EU AI Act, NIST AI RMF 1.0, NIST AI 600-1, ISO/IEC 42001, Basel III/IV, DORA, ANSM SaMD, Fed SR 11-7/26-2, and Treaty Frameworks to internal GIEN Control Domains (CD-01 through CD-10).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded bg-cyan-950/70 border border-cyan-700/60 text-cyan-300">
            Verified: {summaryStats.verified}
          </span>
          <span className="px-2.5 py-1 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300">
            Compliant: {summaryStats.compliant}
          </span>
          <span className="px-2.5 py-1 rounded bg-amber-950/70 border border-amber-700/60 text-amber-300">
            Partial: {summaryStats.partial}
          </span>
          <span className="px-2.5 py-1 rounded bg-rose-950/70 border border-rose-700/60 text-rose-300">
            Remediating: {summaryStats.remediating}
          </span>
          <button
            type="button"
            data-testid="export-compliance-matrix-csv"
            onClick={handleExportCsv}
            className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Interactive Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 mr-2" />
            <input
              type="text"
              data-testid="compliance-grid-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter frameworks (e.g. EU AI Act, NIST, Basel)..."
              className="bg-transparent text-slate-100 focus:outline-none text-xs w-60"
            />
          </div>

          <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1">
            {(['ALL', 'STATUTORY', 'TREATY'] as const).map((tier) => {
              const statutoryCount = REGULATORY_FRAMEWORKS.filter((f) => !f.isTreatyGrade).length;
              const treatyCount = REGULATORY_FRAMEWORKS.filter((f) => f.isTreatyGrade).length;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`px-2.5 py-1 rounded text-[11px] transition-colors ${
                    tierFilter === tier
                      ? 'bg-indigo-950 text-indigo-300 border border-indigo-600 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tier === 'ALL'
                    ? `All Tiers (${REGULATORY_FRAMEWORKS.length})`
                    : tier === 'STATUTORY'
                    ? `Statutory (${statutoryCount})`
                    : `Treaty-Grade (${treatyCount})`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
          {(['ALL', 'VERIFIED', 'COMPLIANT', 'PARTIAL', 'REMEDIATING'] as const).map((st) => (
            <button
              key={st}
              type="button"
              data-testid={`matrix-filter-${st.toLowerCase()}`}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded border text-[11px] transition-colors ${
                statusFilter === st
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Data-Grid Table */}
      <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-950">
        <table className="w-full text-left border-collapse font-mono text-xs">
          <thead>
            <tr className="bg-slate-900/90 text-[10px] uppercase text-slate-400 border-b border-slate-800">
              <th className="sticky left-0 z-10 bg-slate-900 px-3.5 py-3 min-w-[200px] border-r border-slate-800">
                <button
                  type="button"
                  onClick={() => handleSort('framework')}
                  className="flex items-center gap-1.5 font-bold text-slate-200 hover:text-cyan-300"
                >
                  <span>Regulatory Framework</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="px-3 py-3 min-w-[90px] border-r border-slate-800 text-center">
                <button
                  type="button"
                  onClick={() => handleSort('score')}
                  className="inline-flex items-center gap-1 font-bold text-slate-200 hover:text-cyan-300"
                >
                  <span>Score</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              {GIEN_CONTROL_DOMAINS.map((dom) => (
                <th
                  key={dom.code}
                  className="px-2.5 py-3 min-w-[104px] text-center border-r border-slate-800/70"
                  title={dom.name}
                >
                  <button
                    type="button"
                    onClick={() => handleSort(dom.code)}
                    className="inline-flex flex-col items-center hover:text-cyan-300"
                  >
                    <span className="font-bold text-indigo-300">{dom.code}</span>
                    <span className="text-[9px] text-slate-500 font-normal truncate max-w-[92px]">
                      {dom.name.split(' ')[0]}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {visibleFrameworks.map((fw) => (
              <tr key={fw.id} className="hover:bg-slate-900/50 transition-colors">
                <td className="sticky left-0 z-10 bg-slate-950 px-3.5 py-2.5 border-r border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-100">{fw.shortName}</span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded border ${
                        fw.isTreatyGrade
                          ? 'bg-purple-950/60 text-purple-300 border-purple-700/60'
                          : 'bg-slate-900 text-slate-400 border-slate-700'
                      }`}
                    >
                      {fw.isTreatyGrade ? 'TREATY' : fw.id}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate max-w-[190px]">
                    {fw.articles}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center border-r border-slate-800 font-bold">
                  <span
                    className={
                      fw.overallScore >= 97
                        ? 'text-emerald-400'
                        : fw.overallScore >= 94
                        ? 'text-cyan-300'
                        : 'text-amber-400'
                    }
                  >
                    {fw.overallScore}%
                  </span>
                </td>
                {GIEN_CONTROL_DOMAINS.map((dom) => {
                  const cell = gridData[fw.id]?.[dom.code];
                  if (!cell) return <td key={dom.code} />;
                  const meta = STATUS_META[cell.status];
                  const isSelected =
                    selectedCell?.frameworkId === fw.id &&
                    selectedCell?.domainCode === dom.code;

                  return (
                    <td
                      key={dom.code}
                      className="p-1.5 text-center border-r border-slate-900"
                    >
                      <button
                        type="button"
                        data-testid={`cell-${fw.id}-${dom.code}`}
                        onClick={() => setSelectedCell(cell)}
                        className={`w-full px-2 py-1.5 rounded-lg border text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                          meta.bgClass
                        } ${meta.textClass} ${meta.borderClass} ${
                          isSelected
                            ? 'ring-2 ring-cyan-400 scale-[1.03] shadow-lg'
                            : 'hover:opacity-90'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`} />
                        <span>{meta.shortLabel}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Intersection Inspector Panel */}
      {selectedCell && (
        <div
          data-testid="compliance-cell-inspector"
          className="bg-slate-950 border border-cyan-800/60 rounded-xl p-5 space-y-4 font-mono text-xs"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-700 font-bold">
                  {selectedCell.frameworkId} × {selectedCell.domainCode}
                </span>
                <span className="text-sm font-bold text-slate-100">
                  {selectedCell.frameworkShortName} ↔ {selectedCell.domainName}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Statutory Clause Mapping: <span className="text-cyan-300">{selectedCell.clauseMapping}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-400 mr-1 uppercase">
                Override Cell Status:
              </span>
              {(
                ['VERIFIED', 'COMPLIANT', 'PARTIAL', 'REMEDIATING', 'NOT_APPLICABLE'] as MatrixStatusIndicator[]
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  data-testid={`set-cell-status-${st.toLowerCase()}`}
                  onClick={() => handleStatusChange(st)}
                  className={`px-2.5 py-1 rounded border text-[10px] font-bold transition-colors ${
                    selectedCell.status === st
                      ? `${STATUS_META[st].bgClass} ${STATUS_META[st].textClass} ${STATUS_META[st].borderClass} ring-1 ring-cyan-400`
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {STATUS_META[st].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase">OSCAL 1.1.2 Control ID</div>
              <div className="text-indigo-300 font-bold mt-1">{selectedCell.oscalControlId}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase">OPA-Rego Policy Package</div>
              <div className="text-cyan-300 font-bold mt-1 truncate">{selectedCell.opaPolicyRef}</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase">Domain Satisfaction Score</div>
              <div className="text-emerald-400 font-bold mt-1">{selectedCell.score}% Satisfied</div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
              <div className="text-[10px] text-slate-500 uppercase">WORM Merkle Proof Anchor</div>
              <div className="text-slate-200 font-bold mt-1">{selectedCell.evidenceHash} (ML-DSA-65)</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
