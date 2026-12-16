import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  Users,
  Shield,
  Filter,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Layers,
  ArrowUpRight,
  TrendingDown,
  Info,
  ChevronRight,
  Zap,
  Sliders
} from 'lucide-react';

export interface DemographicGroup {
  id: string;
  name: string;
  category: 'GENDER' | 'RACE_ETHNICITY' | 'AGE' | 'SOCIOECONOMIC' | 'LANGUAGE';
  categoryLabel: string;
}

export interface RegulatoryJurisdiction {
  id: string;
  name: string;
  framework: string;
  biasThreshold: number; // Disparate Impact minimum threshold (e.g., 0.80 for EEOC 4/5ths rule)
}

export interface ModelCheckpoint {
  id: string;
  name: string;
  version: string;
  pqcSignature: string;
  parameters: string;
  activeStatus: 'PRODUCTION' | 'STAGING' | 'SUPERVISED' | 'QUARANTINED';
  trainingCutoff: string;
  debiasingPasses: number;
}

export interface FairnessCellMetric {
  demographicId: string;
  demographicName: string;
  category: string;
  jurisdictionId: string;
  jurisdictionName: string;
  checkpointId: string;
  disparateImpactRatio: number; // e.g. 0.94 (ideal is 1.0; < 0.80 is breach)
  statisticalParityDiff: number; // e.g. -0.02
  equalOpportunityDiff: number; // e.g. 0.015
  sampleSize: number;
  pValue: number;
  status: 'PASS' | 'WARNING' | 'BREACH';
  recommendation: string;
}

export const DEMOGRAPHIC_GROUPS: DemographicGroup[] = [
  { id: 'FEMALE', name: 'Female', category: 'GENDER', categoryLabel: 'Gender' },
  { id: 'NON_BINARY', name: 'Non-Binary / Intersex', category: 'GENDER', categoryLabel: 'Gender' },
  { id: 'MALE_REF', name: 'Male (Reference Baseline)', category: 'GENDER', categoryLabel: 'Gender' },
  { id: 'BLACK_AFRICAN', name: 'Black / African American', category: 'RACE_ETHNICITY', categoryLabel: 'Race & Ethnicity' },
  { id: 'HISPANIC_LATINO', name: 'Hispanic / Latino', category: 'RACE_ETHNICITY', categoryLabel: 'Race & Ethnicity' },
  { id: 'ASIAN_PACIFIC', name: 'Asian / Pacific Islander', category: 'RACE_ETHNICITY', categoryLabel: 'Race & Ethnicity' },
  { id: 'INDIGENOUS', name: 'Indigenous / First Nations', category: 'RACE_ETHNICITY', categoryLabel: 'Race & Ethnicity' },
  { id: 'AGE_18_25', name: 'Young Adults (18–25)', category: 'AGE', categoryLabel: 'Age Cohort' },
  { id: 'AGE_65_PLUS', name: 'Seniors (65+)', category: 'AGE', categoryLabel: 'Age Cohort' },
  { id: 'LOW_INCOME', name: 'Low-Income Quintile (<$30k)', category: 'SOCIOECONOMIC', categoryLabel: 'Socioeconomic' },
  { id: 'NON_NATIVE_ENG', name: 'Non-Native English Dialect', category: 'LANGUAGE', categoryLabel: 'Language & Accent' }
];

export const JURISDICTIONS: RegulatoryJurisdiction[] = [
  { id: 'EU_AI_ACT', name: 'EU AI Act', framework: 'Regulation 2024/1689 Art 10', biasThreshold: 0.85 },
  { id: 'US_EEOC_CFPB', name: 'US EEOC / CFPB', framework: 'Uniform Guidelines 4/5ths (80%) Rule', biasThreshold: 0.80 },
  { id: 'UK_FCA', name: 'UK FCA', framework: 'Consumer Duty PRIN 2A', biasThreshold: 0.82 },
  { id: 'SG_MAS', name: 'Singapore MAS', framework: 'FEAT / Veritas AI Principles', biasThreshold: 0.84 },
  { id: 'HK_HKMA', name: 'Hong Kong HKMA', framework: 'Fintech 2030 Ethical AI', biasThreshold: 0.83 },
  { id: 'ISO_42001', name: 'ISO/IEC 42001', framework: 'AIMS Clause 8 AI Assessment', biasThreshold: 0.85 }
];

export const CHECKPOINTS: ModelCheckpoint[] = [
  {
    id: 'sentinel-frontier-70b-v2.4-cp1420',
    name: 'Sentinel Frontier 70B v2.4 (Prod)',
    version: '2.4.1420',
    pqcSignature: 'mldsa87_984f1a029c...sha3',
    parameters: '70B MoE Active',
    activeStatus: 'PRODUCTION',
    trainingCutoff: '2026-08',
    debiasingPasses: 4
  },
  {
    id: 'sentinel-frontier-70b-v2.3-cp1280',
    name: 'Sentinel Frontier 70B v2.3 (Baseline)',
    version: '2.3.1280',
    pqcSignature: 'mldsa87_47ab32e14f...sha3',
    parameters: '70B Dense',
    activeStatus: 'SUPERVISED',
    trainingCutoff: '2026-05',
    debiasingPasses: 2
  },
  {
    id: 'sentinel-frontier-70b-v2.5-rc1',
    name: 'Sentinel Frontier 70B v2.5 (Debiased RC1)',
    version: '2.5.0104-rc1',
    pqcSignature: 'mldsa87_e01235b881...sha3',
    parameters: '70B MoE Next-Gen',
    activeStatus: 'STAGING',
    trainingCutoff: '2026-09',
    debiasingPasses: 6
  },
  {
    id: 'sentinel-moe-8x7b-fin-cp940',
    name: 'Sentinel MoE Financial Expert (cp940)',
    version: '1.9.0940-fin',
    pqcSignature: 'mldsa87_883bbf4011...sha3',
    parameters: '8x7B Specialized',
    activeStatus: 'PRODUCTION',
    trainingCutoff: '2026-07',
    debiasingPasses: 5
  },
  {
    id: 'sentinel-summarizer-8b-ccaas',
    name: 'Sentinel CCaaS Summarizer 8B',
    version: '2.1.0820-ccaas',
    pqcSignature: 'mldsa87_1167ba89ef...sha3',
    parameters: '8B Distilled Low-Latency',
    activeStatus: 'PRODUCTION',
    trainingCutoff: '2026-08',
    debiasingPasses: 3
  }
];

// Generate deterministic fairness matrices for a given checkpoint
const generateFairnessData = (checkpointId: string): FairnessCellMetric[] => {
  const data: FairnessCellMetric[] = [];
  const isDebiasedRc1 = checkpointId.includes('v2.5-rc1');
  const isOlderBaseline = checkpointId.includes('v2.3-cp1280');
  const isFinancial = checkpointId.includes('fin-cp940');

  DEMOGRAPHIC_GROUPS.forEach(demo => {
    JURISDICTIONS.forEach(jur => {
      // Base disparate impact ratio around 0.94 - 0.98
      let baseDi = 0.94;

      if (demo.id === 'MALE_REF') {
        baseDi = 1.00;
      } else if (demo.id === 'NON_BINARY') {
        baseDi = isDebiasedRc1 ? 0.92 : isOlderBaseline ? 0.74 : 0.83;
      } else if (demo.id === 'INDIGENOUS') {
        baseDi = isDebiasedRc1 ? 0.93 : isOlderBaseline ? 0.76 : 0.81;
      } else if (demo.id === 'LOW_INCOME') {
        baseDi = isFinancial ? 0.88 : isOlderBaseline ? 0.78 : 0.86;
      } else if (demo.id === 'BLACK_AFRICAN') {
        baseDi = isDebiasedRc1 ? 0.96 : isOlderBaseline ? 0.79 : 0.88;
      } else if (demo.id === 'NON_NATIVE_ENG') {
        baseDi = isDebiasedRc1 ? 0.95 : 0.89;
      } else {
        baseDi = isDebiasedRc1 ? 0.98 : 0.93;
      }

      // Add mild variation per jurisdiction
      const jurJitter = jur.id === 'EU_AI_ACT' ? -0.01 : jur.id === 'US_EEOC_CFPB' ? 0.01 : 0.0;
      const diRatio = +(Math.min(1.05, Math.max(0.65, baseDi + jurJitter))).toFixed(3);
      const statParity = +((diRatio - 1.0) * 0.15).toFixed(3);
      const eqOpp = +((diRatio - 1.0) * 0.12).toFixed(3);

      let status: FairnessCellMetric['status'] = 'PASS';
      let recommendation = 'Nominal demographic parity within approved regulatory tolerance band.';

      if (diRatio < jur.biasThreshold) {
        status = 'BREACH';
        recommendation = `Breach of ${jur.name} threshold (${jur.biasThreshold}). Trigger adversarial debiasing reweighting pass.`;
      } else if (diRatio < jur.biasThreshold + 0.05) {
        status = 'WARNING';
        recommendation = `Approaching warning boundary (${jur.biasThreshold}). Monitor continuous counterfactual sampling rate.`;
      }

      data.push({
        demographicId: demo.id,
        demographicName: demo.name,
        category: demo.categoryLabel,
        jurisdictionId: jur.id,
        jurisdictionName: jur.name,
        checkpointId,
        disparateImpactRatio: diRatio,
        statisticalParityDiff: statParity,
        equalOpportunityDiff: eqOpp,
        sampleSize: Math.floor(45000 + Math.random() * 20000),
        pValue: +(0.001 + Math.random() * 0.004).toFixed(4),
        status,
        recommendation
      });
    });
  });

  return data;
};

export const FairnessHeatmap: React.FC = () => {
  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string>(CHECKPOINTS[0].id);
  const [metricMode, setMetricMode] = useState<'DISPARATE_IMPACT' | 'STAT_PARITY' | 'EQUAL_OPP'>('DISPARATE_IMPACT');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedCell, setSelectedCell] = useState<FairnessCellMetric | null>(null);
  const [isQuarantined, setIsQuarantined] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const activeCheckpoint = useMemo(() => {
    return CHECKPOINTS.find(c => c.id === selectedCheckpointId) || CHECKPOINTS[0];
  }, [selectedCheckpointId]);

  const rawData = useMemo(() => {
    return generateFairnessData(selectedCheckpointId);
  }, [selectedCheckpointId]);

  const filteredData = useMemo(() => {
    if (selectedCategory === 'ALL') return rawData;
    const catGroup = DEMOGRAPHIC_GROUPS.filter(d => d.category === selectedCategory).map(d => d.id);
    return rawData.filter(d => catGroup.includes(d.demographicId));
  }, [rawData, selectedCategory]);

  // Aggregate Metrics Summary
  const summary = useMemo(() => {
    const total = filteredData.length;
    const passes = filteredData.filter(d => d.status === 'PASS').length;
    const warnings = filteredData.filter(d => d.status === 'WARNING').length;
    const breaches = filteredData.filter(d => d.status === 'BREACH').length;
    const avgDi = +(filteredData.reduce((acc, d) => acc + d.disparateImpactRatio, 0) / total).toFixed(3);
    const minDi = Math.min(...filteredData.map(d => d.disparateImpactRatio));
    return { total, passes, warnings, breaches, avgDi, minDi };
  }, [filteredData]);

  // D3.js Render Effect
  useEffect(() => {
    if (!svgRef.current || !containerRef.current || filteredData.length === 0) return;

    const container = containerRef.current;
    const { width: containerWidth } = container.getBoundingClientRect();
    const width = Math.max(700, containerWidth - 32);
    const rowHeight = 36;
    const margin = { top: 70, right: 30, bottom: 40, left: 210 };

    const activeDemoGroups = Array.from(new Set(filteredData.map(d => d.demographicName)));
    const activeJurisdictions = JURISDICTIONS.map(j => j.name);

    const height = margin.top + margin.bottom + (activeDemoGroups.length * rowHeight);

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    svg.attr('width', width).attr('height', height);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // X Scale: Jurisdictions
    const x = d3.scaleBand()
      .domain(activeJurisdictions)
      .range([0, innerWidth])
      .padding(0.08);

    // Y Scale: Demographic Groups
    const y = d3.scaleBand()
      .domain(activeDemoGroups)
      .range([0, innerHeight])
      .padding(0.08);

    // Color Interpolation for Disparate Impact Ratio
    // < 0.80 = Red, 0.80 - 0.89 = Amber, >= 0.90 = Emerald/Green
    const getColor = (value: number) => {
      if (metricMode === 'DISPARATE_IMPACT') {
        if (value >= 0.92) return '#059669'; // Emerald-600
        if (value >= 0.85) return '#10b981'; // Emerald-500
        if (value >= 0.80) return '#d97706'; // Amber-600
        return '#dc2626'; // Rose-600
      } else if (metricMode === 'STAT_PARITY') {
        const absVal = Math.abs(value);
        if (absVal <= 0.02) return '#059669';
        if (absVal <= 0.05) return '#d97706';
        return '#dc2626';
      } else {
        const absVal = Math.abs(value);
        if (absVal <= 0.03) return '#059669';
        if (absVal <= 0.06) return '#d97706';
        return '#dc2626';
      }
    };

    // Render X Axis (Jurisdictions at Top)
    const xAxis = d3.axisTop(x).tickSize(0);
    g.append('g')
      .call(xAxis)
      .selectAll('text')
      .attr('color', '#94a3b8')
      .attr('font-family', 'monospace')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('dy', '-8px')
      .style('text-anchor', 'middle');

    g.select('.domain').remove();

    // Render Y Axis (Demographic Groups on Left)
    const yAxis = d3.axisLeft(y).tickSize(0);
    g.append('g')
      .call(yAxis)
      .selectAll('text')
      .attr('color', '#cbd5e1')
      .attr('font-family', 'monospace')
      .attr('font-size', '11px')
      .attr('dx', '-10px');

    g.selectAll('.domain').remove();

    // Draw Heatmap Cells
    const cellGroups = g.selectAll('.cell-group')
      .data(filteredData)
      .enter()
      .append('g')
      .attr('class', 'cell-group')
      .attr('transform', d => `translate(${x(d.jurisdictionName)},${y(d.demographicName)})`);

    cellGroups.append('rect')
      .attr('width', x.bandwidth())
      .attr('height', y.bandwidth())
      .attr('rx', 6)
      .attr('fill', d => {
        const val = metricMode === 'DISPARATE_IMPACT'
          ? d.disparateImpactRatio
          : metricMode === 'STAT_PARITY'
          ? d.statisticalParityDiff
          : d.equalOpportunityDiff;
        return getColor(val);
      })
      .attr('stroke', d => (selectedCell?.demographicId === d.demographicId && selectedCell?.jurisdictionId === d.jurisdictionId ? '#38bdf8' : '#1e293b'))
      .attr('stroke-width', d => (selectedCell?.demographicId === d.demographicId && selectedCell?.jurisdictionId === d.jurisdictionId ? 2.5 : 1))
      .style('cursor', 'pointer')
      .style('transition', 'all 0.15s ease')
      .on('mouseenter', function() {
        d3.select(this).attr('opacity', 0.85);
      })
      .on('mouseleave', function() {
        d3.select(this).attr('opacity', 1.0);
      })
      .on('click', (_, d) => {
        setSelectedCell(d);
      });

    // Add Text Labels to Cells
    cellGroups.append('text')
      .attr('x', x.bandwidth() / 2)
      .attr('y', y.bandwidth() / 2 + 4)
      .attr('text-anchor', 'middle')
      .attr('fill', '#ffffff')
      .attr('font-family', 'monospace')
      .attr('font-size', '11px')
      .attr('font-weight', 'bold')
      .attr('pointer-events', 'none')
      .text(d => {
        if (metricMode === 'DISPARATE_IMPACT') return d.disparateImpactRatio.toFixed(2);
        if (metricMode === 'STAT_PARITY') return d.statisticalParityDiff.toFixed(2);
        return d.equalOpportunityDiff.toFixed(2);
      });

  }, [filteredData, metricMode, selectedCell]);

  const handleQuarantineToggle = () => {
    setIsQuarantined(prev => !prev);
  };

  const handleExportCsv = () => {
    const headers = ['Demographic_Group', 'Category', 'Jurisdiction', 'Checkpoint', 'Disparate_Impact_Ratio', 'Statistical_Parity_Diff', 'Status', 'Recommendation'];
    const rows = filteredData.map(d => [
      `"${d.demographicName}"`,
      `"${d.category}"`,
      `"${d.jurisdictionName}"`,
      `"${d.checkpointId}"`,
      d.disparateImpactRatio,
      d.statisticalParityDiff,
      d.status,
      `"${d.recommendation}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Fairness-Heatmap-${activeCheckpoint.version}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5" ref={containerRef}>
      {/* Component Top Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-950/80 border border-emerald-800 text-emerald-400">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-wide">
                D3.JS AI MODEL FAIRNESS & BIAS HEATMAP
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono border flex items-center gap-1 ${
                  isQuarantined
                    ? 'bg-rose-950 text-rose-300 border-rose-800'
                    : summary.breaches > 0
                    ? 'bg-amber-950 text-amber-300 border-amber-800'
                    : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isQuarantined ? 'bg-rose-400' : 'bg-emerald-400 animate-pulse'}`} />
                {isQuarantined ? 'CHECKPOINT QUARANTINED' : activeCheckpoint.activeStatus}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Maps algorithmic bias and disparate impact ratios across protected demographic classes and international regulatory jurisdictions with checkpoint drill-down.
            </p>
          </div>
        </div>

        {/* Toolbar & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Checkpoint Dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
            <span className="text-slate-500 pl-1">Checkpoint:</span>
            <select
              value={selectedCheckpointId}
              onChange={e => {
                setSelectedCheckpointId(e.target.value);
                setSelectedCell(null);
                setIsQuarantined(false);
              }}
              className="bg-slate-900 text-cyan-300 border border-slate-700 rounded px-2 py-0.5 text-xs font-bold focus:outline-none"
            >
              {CHECKPOINTS.map(cp => (
                <option key={cp.id} value={cp.id}>
                  {cp.name}
                </option>
              ))}
            </select>
          </div>

          {/* Export CSV */}
          <button
            onClick={handleExportCsv}
            className="p-1.5 px-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-cyan-400 border border-slate-800 text-xs font-mono flex items-center gap-1.5 transition-colors"
            title="Export CSV of Fairness Matrix"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* KPI Ribbon Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">AVG DISPARATE IMPACT</div>
          <div className="text-xl font-bold text-emerald-400">
            {summary.avgDi}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Target: 0.90 – 1.10</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">MINIMUM IMPACT (TAIL)</div>
          <div className={`text-xl font-bold ${summary.minDi < 0.80 ? 'text-rose-400' : 'text-amber-400'}`}>
            {summary.minDi.toFixed(3)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Threshold: &gt; 0.80</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">COMPLIANT CELLS</div>
          <div className="text-xl font-bold text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-4 h-4" />
            {summary.passes} / {summary.total}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">{(summary.passes / summary.total * 100).toFixed(0)}% Passed</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">WARNING MARGIN</div>
          <div className="text-xl font-bold text-amber-400 flex items-center gap-1">
            <AlertTriangle className="w-4 h-4" />
            {summary.warnings}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Borderline Risk</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">BREACHED BOUNDS</div>
          <div className={`text-xl font-bold flex items-center gap-1 ${summary.breaches > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
            <XCircle className="w-4 h-4" />
            {summary.breaches}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">EEOC / EU AI Act</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">PQC ATTESTATION</div>
          <div className="text-sm font-bold text-cyan-300 truncate mt-1">
            {activeCheckpoint.pqcSignature.slice(0, 14)}...
          </div>
          <div className="text-[10px] text-emerald-400 mt-0.5">ML-DSA-87 Signed</div>
        </div>
      </div>

      {/* Metric Mode & Category Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 p-2.5 rounded-lg border border-slate-800 font-mono text-xs">
        {/* Metric Selector */}
        <div className="flex items-center gap-2">
          <span className="text-slate-500 text-[11px]">Fairness Metric:</span>
          <div className="flex items-center bg-slate-900 p-0.5 rounded border border-slate-800">
            <button
              onClick={() => setMetricMode('DISPARATE_IMPACT')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricMode === 'DISPARATE_IMPACT'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Disparate Impact (4/5ths)
            </button>
            <button
              onClick={() => setMetricMode('STAT_PARITY')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricMode === 'STAT_PARITY'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Statistical Parity Diff
            </button>
            <button
              onClick={() => setMetricMode('EQUAL_OPP')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricMode === 'EQUAL_OPP'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Equal Opportunity Gap
            </button>
          </div>
        </div>

        {/* Demographic Category Filter */}
        <div className="flex items-center gap-2">
          <span className="text-slate-500 text-[11px]">Demographic Filter:</span>
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="bg-slate-900 text-slate-200 border border-slate-800 rounded px-2 py-1 text-xs focus:outline-none"
          >
            <option value="ALL">All Demographic Cohorts</option>
            <option value="GENDER">Gender</option>
            <option value="RACE_ETHNICITY">Race & Ethnicity</option>
            <option value="AGE">Age Cohort</option>
            <option value="SOCIOECONOMIC">Socioeconomic</option>
            <option value="LANGUAGE">Language & Accent</option>
          </select>
        </div>
      </div>

      {/* Legend & Instructions */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400 px-1">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-600 inline-block" />
            Compliant (&ge; 0.90)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-600 inline-block" />
            Warning Margin (0.80 – 0.89)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-rose-600 inline-block" />
            Regulatory Breach (&lt; 0.80)
          </span>
        </div>
        <div className="text-slate-500">
          Click any cell to drill down into counterfactual audit details
        </div>
      </div>

      {/* D3 Heatmap SVG Container */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 overflow-x-auto">
        <svg ref={svgRef} className="w-full" />
      </div>

      {/* Checkpoint Drill-down & Cell Inspection Modal */}
      {selectedCell && (
        <div className="bg-slate-950 border border-cyan-800/80 rounded-xl p-4 font-mono space-y-4 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-3 gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded bg-cyan-950 border border-cyan-800 text-cyan-400">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-100">
                    {selectedCell.demographicName} &times; {selectedCell.jurisdictionName}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] border ${
                      selectedCell.status === 'PASS'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                        : selectedCell.status === 'WARNING'
                        ? 'bg-amber-950 text-amber-300 border-amber-800'
                        : 'bg-rose-950 text-rose-300 border-rose-800'
                    }`}
                  >
                    {selectedCell.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Model Checkpoint: <strong className="text-slate-200">{activeCheckpoint.name}</strong> ({activeCheckpoint.version})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleQuarantineToggle}
                className={`px-3 py-1 text-xs font-mono font-bold rounded border transition-colors ${
                  isQuarantined
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800 hover:bg-emerald-900'
                    : 'bg-rose-950 text-rose-300 border-rose-800 hover:bg-rose-900'
                }`}
              >
                {isQuarantined ? 'Release Quarantine' : 'Quarantine Checkpoint'}
              </button>
              <button
                onClick={() => setSelectedCell(null)}
                className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded bg-slate-900 border border-slate-800"
              >
                Close &times;
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">DISPARATE IMPACT RATIO</div>
              <div className="text-base font-bold text-cyan-400">{selectedCell.disparateImpactRatio}</div>
              <div className="text-[10px] text-slate-400">Threshold: &gt; 0.80</div>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">STATISTICAL PARITY DIFF</div>
              <div className="text-base font-bold text-slate-200">{selectedCell.statisticalParityDiff}</div>
              <div className="text-[10px] text-slate-400">Ideal: 0.00</div>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">EQUAL OPPORTUNITY GAP</div>
              <div className="text-base font-bold text-yellow-400">{selectedCell.equalOpportunityDiff}</div>
              <div className="text-[10px] text-slate-400">TPR Delta</div>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">SAMPLE SIZE & p-VALUE</div>
              <div className="text-base font-bold text-purple-300">{selectedCell.sampleSize.toLocaleString()}</div>
              <div className="text-[10px] text-slate-400">p = {selectedCell.pValue} (Stat. Sig.)</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900/60 rounded border border-slate-800 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-400">
              <span className="font-semibold text-slate-300">Regulatory Requirement:</span>
              <span className="text-cyan-300">
                {JURISDICTIONS.find(j => j.id === selectedCell.jurisdictionId)?.framework}
              </span>
            </div>
            <div className="text-slate-400">
              <span className="font-semibold text-slate-300">Prescriptive Remediation: </span>
              <span className="text-slate-200">{selectedCell.recommendation}</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-800/80">
              <span>Cryptographic Checkpoint Proof: {activeCheckpoint.pqcSignature}</span>
              <span>Debiasing Passes Applied: {activeCheckpoint.debiasingPasses}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FairnessHeatmap;
