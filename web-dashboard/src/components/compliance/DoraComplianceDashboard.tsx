import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Layers,
  Network,
  ShieldCheck,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export type DoraPillarId =
  | 'ICT_RISK'
  | 'INCIDENT_REPORTING'
  | 'TLPT_TESTING'
  | 'THIRD_PARTY'
  | 'INFO_SHARING';

export interface DoraPillarScore {
  id: DoraPillarId;
  shortLabel: string;
  title: string;
  articles: string;
  score: number;
  statutoryTarget: number;
  mttrMinutes: number;
  rtoTargetMinutes: number;
  openFindings: number;
  status: 'VERIFIED' | 'NOMINAL' | 'WARN';
  summary: string;
}

export interface DoraKpiControlItem {
  id: string;
  pillar: DoraPillarId;
  article: string;
  kpiName: string;
  currentValue: string;
  targetThreshold: string;
  numericAttainment: number;
  oscalControlId: string;
  opaPackage: string;
  owner: string;
  status: 'VERIFIED' | 'NOMINAL' | 'WARN';
  evidenceDigest: string;
  remediationNote?: string;
}

export interface DoraTrendPoint {
  dayIndex: number;
  dateLabel: string;
  ictAvailabilityPct: number;
  incidentSlaCompliancePct: number;
  thirdPartyResiliencePct: number;
  cSriConcentration: number;
}

const DORA_PILLARS: DoraPillarScore[] = [
  {
    id: 'ICT_RISK',
    shortLabel: 'Pillar I: ICT Risk',
    title: 'ICT Risk Management & Governance',
    articles: 'DORA Art. 5–16',
    score: 98.4,
    statutoryTarget: 95.0,
    mttrMinutes: 11.4,
    rtoTargetMinutes: 30,
    openFindings: 0,
    status: 'VERIFIED',
    summary:
      '48/48 RTEE/SEV-SNP enclaves verified; Δ_OSCAL drift at 0.007 (< 0.020 threshold); full NIST SP 800-53 & ISO 42001 alignment.',
  },
  {
    id: 'INCIDENT_REPORTING',
    shortLabel: 'Pillar II: Incidents',
    title: 'Major ICT Incident Classification & Reporting',
    articles: 'DORA Art. 17–23',
    score: 99.1,
    statutoryTarget: 98.0,
    mttrMinutes: 14.2,
    rtoTargetMinutes: 30,
    openFindings: 0,
    status: 'VERIFIED',
    summary:
      'Automated 4-hour ESA initial notification synthesis and ML-DSA-65 WORM Object Lock forensic capture active across all clusters.',
  },
  {
    id: 'TLPT_TESTING',
    shortLabel: 'Pillar III: TLPT',
    title: 'Digital Operational Resilience Testing & TLPT',
    articles: 'DORA Art. 24–27',
    score: 95.6,
    statutoryTarget: 95.0,
    mttrMinutes: 18.6,
    rtoTargetMinutes: 30,
    openFindings: 1,
    status: 'NOMINAL',
    summary:
      'Supervisory Digital Twin Panels 13–15 + TIBER-EU TLPT deterministic replay verified; GIEN-ZTAI-02 nonce rollout at 87%.',
  },
  {
    id: 'THIRD_PARTY',
    shortLabel: 'Pillar IV: 3rd-Party',
    title: 'ICT Third-Party & Concentration Risk (CTPP)',
    articles: 'DORA Art. 28–44',
    score: 93.8,
    statutoryTarget: 95.0,
    mttrMinutes: 22.5,
    rtoTargetMinutes: 45,
    openFindings: 1,
    status: 'WARN',
    summary:
      '14 Critical ICT Third-Party Providers monitored; C-SRI concentration index at 0.218 (< 0.300 ceiling); multi-cloud exit drill scheduled.',
  },
  {
    id: 'INFO_SHARING',
    shortLabel: 'Pillar V: Sharing',
    title: 'Cyber Threat Intelligence & Supervisory Sharing',
    articles: 'DORA Art. 45',
    score: 97.9,
    statutoryTarget: 92.0,
    mttrMinutes: 9.8,
    rtoTargetMinutes: 30,
    openFindings: 0,
    status: 'VERIFIED',
    summary:
      'Real-time signed STIX/TAXII & Protocol SGR-028 telemetry exchange with EU AI Office, EBA, ESMA, and FSB supervisory nodes.',
  },
];

const DORA_KPI_CONTROLS: DoraKpiControlItem[] = [
  {
    id: 'DORA-KPI-01',
    pillar: 'ICT_RISK',
    article: 'Art. 6 & Art. 8',
    kpiName: 'Critical ICT Asset & Enclave Attestation Density',
    currentValue: '99.82%',
    targetThreshold: '>= 99.50%',
    numericAttainment: 99.82,
    oscalControlId: 'OSCAL-DORA-06-RTEE',
    opaPackage: 'gien.ztai.enclave_attestation',
    owner: 'CD-04 Zero-Trust Operations',
    status: 'VERIFIED',
    evidenceDigest: '0x8a4f2c91e0b37d65...a6c7b801 (ML-DSA-65)',
  },
  {
    id: 'DORA-KPI-02',
    pillar: 'ICT_RISK',
    article: 'Art. 11 & Art. 12',
    kpiName: 'Recovery Time Objective (RTO) Hardware Failover',
    currentValue: '14.2 min',
    targetThreshold: '<= 30.0 min',
    numericAttainment: 98.4,
    oscalControlId: 'OSCAL-DORA-11-RTO',
    opaPackage: 'sentinel.governance.containment',
    owner: 'CD-10 Sovereign Containment',
    status: 'VERIFIED',
    evidenceDigest: '0x3c91b74e2a10f58d...12a9b8c7d (SLH-DSA)',
  },
  {
    id: 'DORA-KPI-03',
    pillar: 'INCIDENT_REPORTING',
    article: 'Art. 17 & Art. 19',
    kpiName: 'Major Incident Initial ESA Notice Readiness (< 4h SLA)',
    currentValue: '100.0%',
    targetThreshold: '>= 99.0%',
    numericAttainment: 100.0,
    oscalControlId: 'OSCAL-DORA-19-ESA',
    opaPackage: 'gien.pqc.worm_anchor',
    owner: 'CD-03 WORM Audit Ledger',
    status: 'VERIFIED',
    evidenceDigest: '0x7f1e3b5590d2a11c...512c49a88 (ML-DSA-65)',
  },
  {
    id: 'DORA-KPI-04',
    pillar: 'INCIDENT_REPORTING',
    article: 'Art. 18',
    kpiName: 'Root-Cause & WORM Merkle-DAG Telemetry Capture',
    currentValue: '0 Tamper Events',
    targetThreshold: '0 Events / 1.4s Sync',
    numericAttainment: 99.6,
    oscalControlId: 'OSCAL-DORA-18-WORM',
    opaPackage: 'gien.pqc.worm_anchor',
    owner: 'CD-03 WORM Audit Ledger',
    status: 'VERIFIED',
    evidenceDigest: '0x5d41402abc4b2a76...e5d6b4999 (FIPS-205)',
  },
  {
    id: 'DORA-KPI-05',
    pillar: 'TLPT_TESTING',
    article: 'Art. 24 & Art. 26',
    kpiName: 'TIBER-EU TLPT & Digital Twin Panels 13–15 Pass Rate',
    currentValue: '96.2%',
    targetThreshold: '>= 95.0%',
    numericAttainment: 96.2,
    oscalControlId: 'OSCAL-DORA-26-TLPT',
    opaPackage: 'gien.moe.routing_stability',
    owner: 'CD-08 Supervisory Digital Twin',
    status: 'NOMINAL',
    evidenceDigest: '0xe3b0c44298fc1c14...b7852b855 (ML-DSA-87)',
    remediationNote: 'GIEN-ZTAI-02 ephemeral nonce patch at 87% fleet rollout; final 6 edge nodes completing canary.',
  },
  {
    id: 'DORA-KPI-06',
    pillar: 'THIRD_PARTY',
    article: 'Art. 28 & Art. 29',
    kpiName: 'CTPP Concentration Index (C-SRI) & Exit Portability',
    currentValue: '0.218 (93.8%)',
    targetThreshold: 'C-SRI < 0.300 / >= 95%',
    numericAttainment: 93.8,
    oscalControlId: 'OSCAL-DORA-28-CTPP',
    opaPackage: 'gien.cfe.constitutional_invariants',
    owner: 'CD-06 Cross-Jurisdictional Risk',
    status: 'WARN',
    evidenceDigest: '0x1a79a4d60de6718e...2c0e3a47 (ML-DSA-65)',
    remediationNote: 'HNSW shard failover drill with secondary sovereign cloud provider scheduled to lift exit portability above 96%.',
  },
  {
    id: 'DORA-KPI-07',
    pillar: 'INFO_SHARING',
    article: 'Art. 45',
    kpiName: 'Signed Threat-Intel Feeds to ESA / AI Office Nodes',
    currentValue: '97.9%',
    targetThreshold: '>= 92.0%',
    numericAttainment: 97.9,
    oscalControlId: 'OSCAL-DORA-45-INTEL',
    opaPackage: 'gien.pqc.worm_anchor',
    owner: 'CD-05 Systemic Risk Telemetry',
    status: 'VERIFIED',
    evidenceDigest: '0x9b2c1d440a8f17c3...77aa01e2 (ML-DSA-65)',
  },
];

// Deterministic 30-day historical telemetry (no Math.random per CI invariant A1)
const DORA_30D_TREND: DoraTrendPoint[] = Array.from({ length: 30 }, (_, idx) => {
  const dayNum = idx + 1;
  const wave = Math.sin(idx * 0.45);
  const cosWave = Math.cos(idx * 0.3);
  return {
    dayIndex: dayNum,
    dateLabel: `D-${String(30 - idx).padStart(2, '0')}`,
    ictAvailabilityPct: +(99.72 + wave * 0.14 + (idx > 24 ? 0.08 : 0)).toFixed(2),
    incidentSlaCompliancePct: +(98.6 + cosWave * 0.75 + (idx > 20 ? 0.35 : 0)).toFixed(2),
    thirdPartyResiliencePct: +(92.9 + wave * 0.8 + idx * 0.03).toFixed(2),
    cSriConcentration: +(0.245 - idx * 0.0009 + wave * 0.008).toFixed(3),
  };
});

export const DoraComplianceDashboard: React.FC = () => {
  const { showToast } = useToast();
  const barSvgRef = useRef<SVGSVGElement>(null);
  const trendSvgRef = useRef<SVGSVGElement>(null);

  const [selectedPillar, setSelectedPillar] = useState<DoraPillarId | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'VERIFIED' | 'NOMINAL' | 'WARN'>('ALL');
  const [trendWindowDays, setTrendWindowDays] = useState<7 | 14 | 30>(30);
  const [hoveredPillar, setHoveredPillar] = useState<DoraPillarScore>(DORA_PILLARS[0]);
  const [hoveredTrendPoint, setHoveredTrendPoint] = useState<DoraTrendPoint>(
    DORA_30D_TREND[DORA_30D_TREND.length - 1]
  );
  const [selectedControl, setSelectedControl] = useState<DoraKpiControlItem | null>(
    DORA_KPI_CONTROLS[4]
  );

  const summaryStats = useMemo(() => {
    const overallScore = d3.mean(DORA_PILLARS, (p) => p.score) ?? 0;
    const avgMttr = d3.mean(DORA_PILLARS, (p) => p.mttrMinutes) ?? 0;
    const totalFindings = d3.sum(DORA_PILLARS, (p) => p.openFindings);
    const latestTrend = DORA_30D_TREND[DORA_30D_TREND.length - 1];
    return {
      overallScore: overallScore.toFixed(1),
      avgMttr: avgMttr.toFixed(1),
      totalFindings,
      ictAvailability: latestTrend.ictAvailabilityPct.toFixed(2),
      cSri: latestTrend.cSriConcentration.toFixed(3),
    };
  }, []);

  const filteredControls = useMemo(() => {
    return DORA_KPI_CONTROLS.filter((item) => {
      const matchPillar = selectedPillar === 'ALL' || item.pillar === selectedPillar;
      const matchStatus = selectedStatus === 'ALL' || item.status === selectedStatus;
      return matchPillar && matchStatus;
    });
  }, [selectedPillar, selectedStatus]);

  const visibleTrendData = useMemo(
    () => DORA_30D_TREND.slice(-trendWindowDays),
    [trendWindowDays]
  );

  // D3 Visualization 1: Horizontal Pillar Attainment vs Statutory Target Chart
  useEffect(() => {
    if (!barSvgRef.current) return;

    const svg = d3.select(barSvgRef.current);
    svg.selectAll('*').remove();

    const width = 580;
    const height = 270;
    const margin = { top: 24, right: 48, bottom: 32, left: 130 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet');

    svg
      .append('title')
      .text('DORA 5-Pillar Operational Resilience Attainment vs Statutory Targets');
    svg
      .append('desc')
      .text(
        `Mean DORA attainment ${summaryStats.overallScore}%. Compares ICT Risk, Incident Reporting, TLPT Testing, Third-Party Concentration, and Threat-Intel Sharing against EU DORA statutory thresholds.`
      );

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleLinear().domain([80, 100]).range([0, innerWidth]);
    const yScale = d3
      .scaleBand()
      .domain(DORA_PILLARS.map((d) => d.shortLabel))
      .range([0, innerHeight])
      .padding(0.28);

    // Grid lines
    const xTicks = [80, 85, 90, 95, 100];
    g.selectAll('.grid-line')
      .data(xTicks)
      .enter()
      .append('line')
      .attr('x1', (d) => xScale(d))
      .attr('x2', (d) => xScale(d))
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#1e293b')
      .attr('stroke-dasharray', '3,3');

    // X & Y Axes
    const xAxis = g
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale).tickValues(xTicks).tickFormat((d) => `${d}%`));
    xAxis.select('.domain').attr('stroke', '#334155');
    xAxis.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '10px').attr('font-family', 'monospace');

    const yAxis = g.append('g').call(d3.axisLeft(yScale).tickSize(0));
    yAxis.select('.domain').remove();
    yAxis.selectAll('text').attr('fill', '#cbd5e1').attr('font-size', '10.5px').attr('font-family', 'monospace');

    // Track bars (100% backdrop)
    g.selectAll('.track-bar')
      .data(DORA_PILLARS)
      .enter()
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => yScale(d.shortLabel) ?? 0)
      .attr('width', innerWidth)
      .attr('height', yScale.bandwidth())
      .attr('rx', 4)
      .attr('fill', '#0f172a')
      .attr('stroke', '#1e293b');

    // Value bars
    g.selectAll('.score-bar')
      .data(DORA_PILLARS)
      .enter()
      .append('rect')
      .attr('x', 0)
      .attr('y', (d) => yScale(d.shortLabel) ?? 0)
      .attr('width', (d) => Math.max(4, xScale(d.score)))
      .attr('height', yScale.bandwidth())
      .attr('rx', 4)
      .attr('cursor', 'pointer')
      .attr('fill', (d) =>
        d.status === 'VERIFIED'
          ? '#10b981'
          : d.status === 'NOMINAL'
            ? '#06b6d4'
            : '#f59e0b'
      )
      .attr('fill-opacity', (d) =>
        selectedPillar === 'ALL' || selectedPillar === d.id ? 0.85 : 0.35
      )
      .attr('stroke', (d) => (hoveredPillar.id === d.id ? '#38bdf8' : 'none'))
      .attr('stroke-width', 1.5)
      .on('mouseenter', (_, d) => setHoveredPillar(d))
      .on('click', (_, d) => {
        setHoveredPillar(d);
        setSelectedPillar((prev) => (prev === d.id ? 'ALL' : d.id));
      });

    // Statutory Target markers
    g.selectAll('.target-marker')
      .data(DORA_PILLARS)
      .enter()
      .append('line')
      .attr('x1', (d) => xScale(d.statutoryTarget))
      .attr('x2', (d) => xScale(d.statutoryTarget))
      .attr('y1', (d) => (yScale(d.shortLabel) ?? 0) - 3)
      .attr('y2', (d) => (yScale(d.shortLabel) ?? 0) + yScale.bandwidth() + 3)
      .attr('stroke', '#f8fafc')
      .attr('stroke-width', 2);

    // Numeric score labels
    g.selectAll('.score-label')
      .data(DORA_PILLARS)
      .enter()
      .append('text')
      .attr('x', innerWidth + 6)
      .attr('y', (d) => (yScale(d.shortLabel) ?? 0) + yScale.bandwidth() / 2 + 3.5)
      .attr('fill', (d) => (d.score >= d.statutoryTarget ? '#34d399' : '#fbbf24'))
      .attr('font-size', '10.5px')
      .attr('font-weight', '700')
      .attr('font-family', 'monospace')
      .text((d) => `${d.score.toFixed(1)}%`);
  }, [hoveredPillar, selectedPillar, summaryStats.overallScore]);

  // D3 Visualization 2: Rolling Multi-Series Operational Resilience Trend
  useEffect(() => {
    if (!trendSvgRef.current) return;

    const svg = d3.select(trendSvgRef.current);
    svg.selectAll('*').remove();

    const width = 580;
    const height = 270;
    const margin = { top: 24, right: 24, bottom: 34, left: 46 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('preserveAspectRatio', 'xMidYMid meet');

    svg
      .append('title')
      .text(`DORA ${trendWindowDays}-Day Operational Resilience Telemetry Trend`);
    svg
      .append('desc')
      .text(
        `Tracks ICT Availability (latest ${summaryStats.ictAvailability}%), Incident SLA compliance, and 3rd-Party Exit Resilience across the past ${trendWindowDays} days.`
      );

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleLinear()
      .domain([
        visibleTrendData[0].dayIndex,
        visibleTrendData[visibleTrendData.length - 1].dayIndex,
      ])
      .range([0, innerWidth]);

    const yScale = d3.scaleLinear().domain([90, 100.2]).range([innerHeight, 0]);

    // Horizontal grid lines
    [90, 92.5, 95, 97.5, 100].forEach((val) => {
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerWidth)
        .attr('y1', yScale(val))
        .attr('y2', yScale(val))
        .attr('stroke', val === 95 ? '#f59e0b' : '#1e293b')
        .attr('stroke-opacity', val === 95 ? 0.5 : 1)
        .attr('stroke-dasharray', val === 95 ? '5,4' : '2,2');
    });

    // Statutory 95% threshold label
    g.append('text')
      .attr('x', innerWidth - 4)
      .attr('y', yScale(95) - 5)
      .attr('text-anchor', 'end')
      .attr('fill', '#fbbf24')
      .attr('font-size', '9px')
      .attr('font-family', 'monospace')
      .text('DORA Statutory Target (95.0%)');

    const xAxis = g
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(
        d3
          .axisBottom(xScale)
          .ticks(6)
          .tickFormat((val) => {
            const found = visibleTrendData.find((p) => p.dayIndex === Number(val));
            return found ? found.dateLabel : `D${val}`;
          })
      );
    xAxis.select('.domain').attr('stroke', '#334155');
    xAxis.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '10px').attr('font-family', 'monospace');

    const yAxis = g
      .append('g')
      .call(d3.axisLeft(yScale).ticks(5).tickFormat((d) => `${d}%`));
    yAxis.select('.domain').attr('stroke', '#334155');
    yAxis.selectAll('text').attr('fill', '#94a3b8').attr('font-size', '10px').attr('font-family', 'monospace');

    // Area + Line for ICT Availability
    const areaAvail = d3
      .area<DoraTrendPoint>()
      .x((d) => xScale(d.dayIndex))
      .y0(innerHeight)
      .y1((d) => yScale(d.ictAvailabilityPct))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(visibleTrendData)
      .attr('fill', '#10b981')
      .attr('fill-opacity', 0.12)
      .attr('d', areaAvail);

    const drawLine = (
      accessor: (d: DoraTrendPoint) => number,
      strokeColor: string,
      strokeWidth: number
    ) => {
      const lineGen = d3
        .line<DoraTrendPoint>()
        .x((d) => xScale(d.dayIndex))
        .y((d) => yScale(accessor(d)))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(visibleTrendData)
        .attr('fill', 'none')
        .attr('stroke', strokeColor)
        .attr('stroke-width', strokeWidth)
        .attr('d', lineGen);
    };

    drawLine((d) => d.ictAvailabilityPct, '#10b981', 2.2);
    drawLine((d) => d.incidentSlaCompliancePct, '#22d3ee', 2);
    drawLine((d) => d.thirdPartyResiliencePct, '#f59e0b', 2);

    // Interactive hover dots & overlay
    const activeX = xScale(hoveredTrendPoint.dayIndex);
    g.append('line')
      .attr('x1', activeX)
      .attr('x2', activeX)
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#38bdf8')
      .attr('stroke-dasharray', '3,3')
      .attr('stroke-opacity', 0.7);

    const plotDot = (val: number, color: string) => {
      g.append('circle')
        .attr('cx', activeX)
        .attr('cy', yScale(val))
        .attr('r', 4)
        .attr('fill', color)
        .attr('stroke', '#020617')
        .attr('stroke-width', 1.5);
    };
    plotDot(hoveredTrendPoint.ictAvailabilityPct, '#10b981');
    plotDot(hoveredTrendPoint.incidentSlaCompliancePct, '#22d3ee');
    plotDot(hoveredTrendPoint.thirdPartyResiliencePct, '#f59e0b');

    const bisect = d3.bisector<DoraTrendPoint, number>((d) => d.dayIndex).left;
    g.append('rect')
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .attr('cursor', 'crosshair')
      .on('mousemove', (event) => {
        const [mx] = d3.pointer(event);
        const targetDay = xScale.invert(mx);
        const idx = Math.min(
          visibleTrendData.length - 1,
          Math.max(0, bisect(visibleTrendData, targetDay))
        );
        const point = visibleTrendData[idx];
        if (point) setHoveredTrendPoint(point);
      });
  }, [hoveredTrendPoint, summaryStats.ictAvailability, trendWindowDays, visibleTrendData]);

  const handleExportDoraJson = () => {
    const payload = {
      schema: 'eu-dora-2022-2554-telemetry-dossier-v2.4',
      generated_utc: new Date().toISOString(),
      platform: 'Omni-Sentinel / GIEN v2.4',
      aggregate_kpis: {
        composite_resilience_pct: Number(summaryStats.overallScore),
        mean_mttr_minutes: Number(summaryStats.avgMttr),
        ict_availability_pct: Number(summaryStats.ictAvailability),
        ctpp_concentration_csri: Number(summaryStats.cSri),
        open_findings: summaryStats.totalFindings,
      },
      pillars: DORA_PILLARS,
      controls: DORA_KPI_CONTROLS,
      pqc_anchor: {
        algorithm: 'NIST FIPS 204 ML-DSA-65 + FIPS 205 SLH-DSA',
        oscal_delta: 0.007,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `OmniSentinel-DORA-KPI-Dossier-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);

    showToast('Exported DORA Operational Resilience KPI Dossier (OSCAL-mapped JSON).', {
      title: 'DORA Telemetry Exported',
      variant: 'SUCCESS',
      detail: `Composite Score: ${summaryStats.overallScore}% • Mean MTTR: ${summaryStats.avgMttr} min`,
    });
  };

  return (
    <section
      aria-label="EU DORA Digital Operational Resilience Act KPI Dashboard"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-100 font-mono tracking-wide uppercase">
              EU DORA (Regulation 2022/2554) Operational Resilience KPI Tracker
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-800">
              D3.js Live Telemetry
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Continuous supervisory monitoring across DORA Pillars I–V (Articles 5–45): ICT Risk, Incident Reporting (&lt; 4h ESA SLA), TIBER-EU TLPT, and CTPP Concentration (C-SRI).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportDoraJson}
            data-testid="dora-export-json-btn"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-800/80 rounded text-xs font-mono transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT DORA JSON</span>
          </button>
        </div>
      </div>

      {/* Top Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 font-mono text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Composite DORA Score
          </div>
          <div className="text-xl font-bold text-emerald-400 mt-1">{summaryStats.overallScore}%</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Target &ge; 95.0% (Art. 5–45)</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-cyan-400" /> Enclave Availability
          </div>
          <div className="text-xl font-bold text-cyan-300 mt-1">{summaryStats.ictAvailability}%</div>
          <div className="text-[10px] text-slate-400 mt-0.5">48/48 RTEE Nodes Verified</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-400" /> Mean Incident MTTR
          </div>
          <div className="text-xl font-bold text-indigo-300 mt-1">{summaryStats.avgMttr} min</div>
          <div className="text-[10px] text-slate-400 mt-0.5">RTO Ceiling &le; 30.0 min</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1.5">
            <Network className="w-3.5 h-3.5 text-amber-400" /> CTPP Concentration
          </div>
          <div className="text-xl font-bold text-amber-300 mt-1">C-SRI {summaryStats.cSri}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">14 CTPPs • Ceiling &lt; 0.300</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3.5">
          <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Open Supervisory Gaps
          </div>
          <div className="text-xl font-bold text-slate-100 mt-1">{summaryStats.totalFindings} Active</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Art. 26 ZTAI-02 &amp; Art. 28 Exit</div>
        </div>
      </div>

      {/* Interactive D3.js Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left D3 Chart: 5-Pillar Attainment */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-cyan-400 font-bold uppercase flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" /> Pillar Attainment vs. Statutory Floor
            </span>
            <span className="text-[10px] text-slate-400">Click bar to filter register</span>
          </div>

          <svg
            ref={barSvgRef}
            role="img"
            aria-label={`DORA 5-Pillar Attainment Bar Chart showing ${summaryStats.overallScore}% composite compliance across Pillars I through V`}
            className="w-full h-auto"
          />

          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 font-mono text-[11px] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-200 font-bold">
                {hoveredPillar.title} ({hoveredPillar.articles})
              </span>
              <StatusBadge status={hoveredPillar.status} size="sm" />
            </div>
            <p className="text-slate-400 text-[10.5px] leading-relaxed">{hoveredPillar.summary}</p>
            <div className="flex items-center gap-4 text-[10px] text-slate-500 pt-1">
              <span>Score: <strong className="text-emerald-400">{hoveredPillar.score}%</strong></span>
              <span>Target: <strong className="text-slate-200">{hoveredPillar.statutoryTarget}%</strong></span>
              <span>MTTR: <strong className="text-cyan-300">{hoveredPillar.mttrMinutes}m</strong></span>
            </div>
          </div>
        </div>

        {/* Right D3 Chart: Rolling Resilience Trend */}
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-emerald-400 font-bold uppercase flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" /> Rolling Resilience &amp; SLA Trajectory
            </span>
            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded p-0.5 text-[10px]">
              {([7, 14, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setTrendWindowDays(days)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    trendWindowDays === days
                      ? 'bg-cyan-900/60 text-cyan-300 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={trendWindowDays}
              initial={{ opacity: 0.65, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.65, y: -4 }}
              transition={{ duration: 0.25 }}
            >
              <svg
                ref={trendSvgRef}
                role="img"
                aria-label={`DORA ${trendWindowDays}-day operational resilience line chart with latest ICT availability ${hoveredTrendPoint.ictAvailabilityPct}%`}
                className="w-full h-auto"
              />
            </motion.div>
          </AnimatePresence>

          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-300 font-bold">Window Day: {hoveredTrendPoint.dateLabel}</span>
            <div className="flex flex-wrap items-center gap-3 text-[10.5px]">
              <span className="text-emerald-400">
                ● ICT Avail: <strong>{hoveredTrendPoint.ictAvailabilityPct}%</strong>
              </span>
              <span className="text-cyan-300">
                ● Incident SLA: <strong>{hoveredTrendPoint.incidentSlaCompliancePct}%</strong>
              </span>
              <span className="text-amber-300">
                ● 3rd-Party Exit: <strong>{hoveredTrendPoint.thirdPartyResiliencePct}%</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Article-by-Article KPI Control Register */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 font-mono">
          <div className="flex items-center gap-2 text-xs text-cyan-300 font-bold uppercase">
            <Filter className="w-3.5 h-3.5" />
            <span>DORA Articles 5–45 KPI &amp; OSCAL Control Register ({filteredControls.length} Controls)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
            <select
              aria-label="Filter DORA controls by pillar"
              value={selectedPillar}
              onChange={(e) => setSelectedPillar(e.target.value as DoraPillarId | 'ALL')}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2.5 py-1 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All DORA Pillars (I–V)</option>
              {DORA_PILLARS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortLabel} ({p.articles})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter DORA controls by status"
              value={selectedStatus}
              onChange={(e) =>
                setSelectedStatus(e.target.value as 'ALL' | 'VERIFIED' | 'NOMINAL' | 'WARN')
              }
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2.5 py-1 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="NOMINAL">NOMINAL</option>
              <option value="WARN">WARN</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs text-slate-300">
            <thead className="bg-slate-900 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">DORA Article</th>
                <th className="px-4 py-3">KPI Metric</th>
                <th className="px-4 py-3">Observed</th>
                <th className="px-4 py-3">Statutory Target</th>
                <th className="px-4 py-3">OSCAL / OPA Control</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredControls.map((ctrl) => (
                <tr
                  key={ctrl.id}
                  onClick={() => setSelectedControl(ctrl)}
                  className={`cursor-pointer transition-colors ${
                    selectedControl?.id === ctrl.id
                      ? 'bg-cyan-950/30'
                      : 'hover:bg-slate-900/70'
                  }`}
                >
                  <td className="px-4 py-3 font-bold text-cyan-300 whitespace-nowrap">
                    {ctrl.article}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-100 font-semibold">{ctrl.kpiName}</div>
                    <div className="text-[10px] text-slate-500">{ctrl.owner}</div>
                  </td>
                  <td className="px-4 py-3 text-emerald-400 font-bold whitespace-nowrap">
                    {ctrl.currentValue}
                  </td>
                  <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                    {ctrl.targetThreshold}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-indigo-300">{ctrl.oscalControlId}</div>
                    <div className="text-[10px] text-slate-500">{ctrl.opaPackage}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={ctrl.status} size="sm" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedControl && (
          <div className="p-4 bg-slate-900/90 border-t border-slate-800 font-mono text-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-cyan-400 font-bold uppercase text-[11px]">
                Selected Control Attestation: {selectedControl.id} ({selectedControl.article})
              </div>
              <div className="text-slate-300">
                WORM Evidence Digest: <span className="text-emerald-400">{selectedControl.evidenceDigest}</span>
              </div>
              {selectedControl.remediationNote && (
                <div className="text-amber-300 text-[11px]">
                  Active Remediation: {selectedControl.remediationNote}
                </div>
              )}
            </div>
            <div className="text-[10.5px] text-slate-400 shrink-0">
              OPA Policy: <span className="text-indigo-300">{selectedControl.opaPackage}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
