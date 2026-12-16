import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  Activity,
  Server,
  Zap,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HardDrive,
  RefreshCw,
  Download,
  Info,
  ShieldCheck,
  Cpu
} from 'lucide-react';

export interface NodeRetrievalMetric {
  nodeId: string;
  nodeName: string;
  region: string;
  enclaveType: 'AMD SEV-SNP' | 'Intel TDX' | 'AWS Nitro TEE' | 'Air-Gapped HSM';
  shardId: string;
  shardName: string;
  successRate: number;     // e.g. 99.98%
  latencyMs: number;       // Mean latency in ms
  p99LatencyMs: number;    // p99 latency in ms
  queriesPerSec: number;
  totalRequests: number;
  isSpike: boolean;        // Latency spike >= 45ms or SLA degraded
  cacheHitRatio: number;   // %
  lastAttestation: string;
}

const NODES = [
  { id: 'US-GOV-01', name: 'US-GovCloud-Alpha', region: 'us-gov-east-1', enclave: 'AWS Nitro TEE' as const },
  { id: 'US-GOV-02', name: 'US-GovCloud-Bravo', region: 'us-gov-east-1', enclave: 'AWS Nitro TEE' as const },
  { id: 'EU-FRA-01', name: 'EU-Frankfurt-Alpha', region: 'eu-central-1', enclave: 'AMD SEV-SNP' as const },
  { id: 'EU-FRA-02', name: 'EU-Frankfurt-Bravo', region: 'eu-central-1', enclave: 'AMD SEV-SNP' as const },
  { id: 'UK-SLO-01', name: 'UK-AISI-Slough', region: 'uk-south-1', enclave: 'Intel TDX' as const },
  { id: 'SG-VER-01', name: 'SG-Veritas-Tier4', region: 'ap-southeast-1', enclave: 'Intel TDX' as const },
  { id: 'JP-TYO-01', name: 'JP-Hiroshima-TY1', region: 'ap-northeast-1', enclave: 'AMD SEV-SNP' as const },
  { id: 'CH-GVA-01', name: 'CH-Geneva-UN-HSM', region: 'ch-sovereign-1', enclave: 'Air-Gapped HSM' as const },
];

const SHARDS = [
  { id: 'SH-HNSW-DENSE', name: 'HNSW Dense Shard 01' },
  { id: 'SH-BM25-SPARSE', name: 'BM25 Hybrid Sparse' },
  { id: 'SH-SCANN-QUANT', name: 'SCaNN IVF-PQ64' },
  { id: 'SH-KGRAPH-MESH', name: 'Knowledge Graph DAG' },
  { id: 'SH-TEE-VAULT', name: 'Encrypted TEE Cache' },
  { id: 'SH-PQC-ANCHOR', name: 'PQC Provenance Log' },
];

const generateMockHeatmapData = (): NodeRetrievalMetric[] => {
  const data: NodeRetrievalMetric[] = [];

  NODES.forEach((node, nIdx) => {
    SHARDS.forEach((shard, sIdx) => {
      // Deterministic base variation with subtle jitter
      const isEuNode = node.id.includes('EU-FRA');
      const isGovNode = node.id.includes('US-GOV');
      
      // Inject realistic latency spike at EU-FRA-02 + SH-BM25-SPARSE and SG-VER-01 + SH-SCANN-QUANT
      const isSpikeCell = (node.id === 'EU-FRA-02' && shard.id === 'SH-BM25-SPARSE') ||
                          (node.id === 'SG-VER-01' && shard.id === 'SH-SCANN-QUANT');

      const baseSuccess = isSpikeCell ? 98.24 : isGovNode ? 99.98 : 99.92;
      const successRate = +(baseSuccess + (Math.random() - 0.5) * 0.15).toFixed(2);

      const baseLatency = isSpikeCell ? 58.4 : (14 + nIdx * 1.8 + sIdx * 1.2);
      const latencyMs = +(baseLatency + (Math.random() - 0.5) * 3).toFixed(1);
      const p99LatencyMs = +(latencyMs * 1.7 + (isSpikeCell ? 24 : 0)).toFixed(1);

      const isSpike = latencyMs >= 45.0 || successRate < 99.0;
      const queriesPerSec = Math.floor(2400 + Math.random() * 1800);
      const totalRequests = Math.floor(180000 + Math.random() * 45000);
      const cacheHitRatio = +(95.2 + Math.random() * 3.5 - (isSpikeCell ? 8 : 0)).toFixed(1);

      data.push({
        nodeId: node.id,
        nodeName: node.name,
        region: node.region,
        enclaveType: node.enclave,
        shardId: shard.id,
        shardName: shard.name,
        successRate,
        latencyMs,
        p99LatencyMs,
        queriesPerSec,
        totalRequests,
        isSpike,
        cacheHitRatio,
        lastAttestation: 'FIPS-204 Valid (ML-DSA-87)'
      });
    });
  });

  return data;
};

export const D3NodeRetrievalHeatmap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [data, setData] = useState<NodeRetrievalMetric[]>([]);
  const [metricMode, setMetricMode] = useState<'SUCCESS_RATE' | 'LATENCY' | 'COMPOSITE'>('LATENCY');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [selectedCell, setSelectedCell] = useState<NodeRetrievalMetric | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Initialize data
  useEffect(() => {
    setData(generateMockHeatmapData());
  }, []);

  const refreshData = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setData(generateMockHeatmapData());
      setIsRefreshing(false);
    }, 450);
  };

  const filteredData = useMemo(() => {
    if (regionFilter === 'ALL') return data;
    return data.filter(d => d.region.toLowerCase().includes(regionFilter.toLowerCase()) || d.nodeId.toLowerCase().includes(regionFilter.toLowerCase()));
  }, [data, regionFilter]);

  // Aggregate stats
  const aggregateStats = useMemo(() => {
    if (filteredData.length === 0) return { avgSuccess: 99.9, avgLatency: 18.4, spikesCount: 0 };
    const avgSuccess = +(filteredData.reduce((acc, d) => acc + d.successRate, 0) / filteredData.length).toFixed(2);
    const avgLatency = +(filteredData.reduce((acc, d) => acc + d.latencyMs, 0) / filteredData.length).toFixed(1);
    const spikesCount = filteredData.filter(d => d.isSpike).length;
    return { avgSuccess, avgLatency, spikesCount };
  }, [filteredData]);

  // D3 Rendering
  useEffect(() => {
    if (!filteredData || filteredData.length === 0 || !svgRef.current || !containerRef.current) return;

    const container = containerRef.current;
    const { width: containerWidth } = container.getBoundingClientRect();
    const width = Math.max(containerWidth, 680);
    const height = 340;

    const margin = { top: 40, right: 35, bottom: 65, left: 165 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const g = svg
      .attr("width", width)
      .attr("height", height)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const nodeNames = Array.from(new Set(filteredData.map(d => d.nodeName)));
    const shardNames = Array.from(new Set(filteredData.map(d => d.shardName)));

    // X scale: Shard Categories
    const x = d3.scaleBand()
      .range([0, innerWidth])
      .domain(shardNames)
      .padding(0.08);

    // Y scale: Sovereign Compute Nodes
    const y = d3.scaleBand()
      .range([0, innerHeight])
      .domain(nodeNames)
      .padding(0.08);

    // Color Scales based on Metric Mode
    // 1. Success Rate: 98% (amber/red) to 100% (emerald/cyan)
    const colorSuccess = d3.scaleSequential()
      .domain([98.0, 100.0])
      .interpolator(d3.interpolateYlGn);

    // 2. Latency: 10ms (cyan/green) to 65ms (vivid red/crimson spike)
    const colorLatency = d3.scaleSequential()
      .domain([65.0, 10.0]) // Inverted so lower latency is green/cyan, higher is red/amber
      .interpolator(d3.interpolateSpectral);

    // 3. Composite score (0 to 100)
    const colorComposite = d3.scaleSequential()
      .domain([85, 100])
      .interpolator(d3.interpolateViridis);

    const getCellColor = (d: NodeRetrievalMetric) => {
      if (metricMode === 'SUCCESS_RATE') {
        return colorSuccess(d.successRate);
      }
      if (metricMode === 'LATENCY') {
        if (d.isSpike) return '#ef4444'; // Highlight spikes with vivid red
        return colorLatency(d.latencyMs);
      }
      // Composite Health
      const composite = (d.successRate * 0.6) + (Math.max(0, 100 - d.latencyMs) * 0.4);
      return colorComposite(composite);
    };

    // Axes
    const xAxis = g.append("g")
      .attr("transform", `translate(0, ${innerHeight})`)
      .call(d3.axisBottom(x).tickSize(0));

    xAxis.select(".domain").attr("stroke", "#334155");
    xAxis.selectAll("text")
      .attr("color", "#94a3b8")
      .attr("font-family", "monospace")
      .attr("font-size", "10px")
      .attr("transform", "rotate(-18)")
      .attr("text-anchor", "end")
      .attr("dx", "-0.4em")
      .attr("dy", "0.6em");

    const yAxis = g.append("g")
      .call(d3.axisLeft(y).tickSize(0));

    yAxis.select(".domain").attr("stroke", "#334155");
    yAxis.selectAll("text")
      .attr("color", "#cbd5e1")
      .attr("font-family", "monospace")
      .attr("font-size", "10px")
      .attr("font-weight", "500");

    // D3 Interactive Tooltip
    d3.select(container).selectAll(".d3-node-tooltip").remove();
    const tooltip = d3.select(container)
      .append("div")
      .attr("class", "d3-node-tooltip absolute bg-slate-950/95 border border-cyan-800 text-slate-200 text-xs font-mono p-3 rounded-lg shadow-2xl pointer-events-none backdrop-blur-md transition-opacity duration-150 z-30")
      .style("opacity", 0);

    // Render Heatmap Cells
    const cells = g.selectAll(".heatmap-cell")
      .data(filteredData, (d: any) => `${d.nodeId}:${d.shardId}`)
      .join("rect")
      .attr("class", "heatmap-cell cursor-pointer transition-all")
      .attr("x", d => x(d.shardName) as number)
      .attr("y", d => y(d.nodeName) as number)
      .attr("rx", 4)
      .attr("ry", 4)
      .attr("width", x.bandwidth())
      .attr("height", y.bandwidth())
      .style("fill", d => getCellColor(d))
      .style("stroke-width", d => (d.isSpike ? 2 : 1))
      .style("stroke", d => (d.isSpike ? "#f87171" : "#1e293b"))
      .style("opacity", 0.9);

    // Cell Hover and Click Interactions
    cells
      .on("mouseover", function(event, d) {
        d3.select(this)
          .style("stroke", "#22d3ee")
          .style("stroke-width", 2.5)
          .style("opacity", 1);

        tooltip.style("opacity", 1)
          .html(`
            <div class="space-y-1.5 min-w-[220px]">
              <div class="flex justify-between items-center border-b border-slate-800 pb-1">
                <span class="font-bold text-cyan-300">${d.nodeName}</span>
                <span class="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">${d.region}</span>
              </div>
              <div class="text-[11px] text-slate-300 font-semibold">${d.shardName}</div>
              <div class="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] pt-1">
                <span class="text-slate-400">Retrieval Success:</span>
                <span class="font-bold ${d.successRate >= 99.5 ? 'text-emerald-400' : 'text-amber-400'}">${d.successRate}%</span>
                
                <span class="text-slate-400">Mean Latency:</span>
                <span class="font-bold ${d.latencyMs < 30 ? 'text-cyan-300' : 'text-rose-400'}">${d.latencyMs} ms</span>
                
                <span class="text-slate-400">P99 Latency:</span>
                <span class="font-bold text-amber-300">${d.p99LatencyMs} ms</span>

                <span class="text-slate-400">Throughput:</span>
                <span class="text-slate-300">${d.queriesPerSec} QPS</span>

                <span class="text-slate-400">Enclave Type:</span>
                <span class="text-slate-300">${d.enclaveType}</span>
              </div>
              ${d.isSpike ? `
                <div class="mt-1 pt-1 border-t border-rose-900/60 text-rose-400 text-[10px] font-bold flex items-center gap-1">
                  <span>⚠ LATENCY SPIKE DETECTED (SLA BREACH &ge; 45ms)</span>
                </div>
              ` : ''}
              <div class="text-[9px] text-slate-500 pt-1 italic">Click cell to view hardware diagnostics</div>
            </div>
          `);
      })
      .on("mousemove", function(event) {
        const [mx, my] = d3.pointer(event, container);
        tooltip
          .style("left", `${mx + 18}px`)
          .style("top", `${Math.max(10, my - 20)}px`);
      })
      .on("mouseleave", function(event, d) {
        tooltip.style("opacity", 0);
        d3.select(this)
          .style("stroke", d.isSpike ? "#f87171" : "#1e293b")
          .style("stroke-width", d.isSpike ? 2 : 1)
          .style("opacity", 0.9);
      })
      .on("click", function(event, d) {
        setSelectedCell(d);
      });

    // Add pulse / marker indicator for spikes
    filteredData.filter(d => d.isSpike).forEach(spike => {
      const cx = (x(spike.shardName) as number) + x.bandwidth() - 6;
      const cy = (y(spike.nodeName) as number) + 6;
      
      g.append("circle")
        .attr("cx", cx)
        .attr("cy", cy)
        .attr("r", 3)
        .attr("fill", "#f43f5e")
        .attr("stroke", "#ffffff")
        .attr("stroke-width", 1)
        .attr("class", "animate-ping");
    });

  }, [filteredData, metricMode]);

  // Export CSV summary of heatmap
  const exportCSV = () => {
    const headers = ["Node ID", "Node Name", "Region", "Hardware Enclave", "Shard Name", "Success Rate (%)", "Latency (ms)", "P99 Latency (ms)", "QPS", "Latency Spike Alert"];
    const rows = filteredData.map(d => [
      d.nodeId,
      d.nodeName,
      d.region,
      d.enclaveType,
      d.shardName,
      d.successRate,
      d.latencyMs,
      d.p99LatencyMs,
      d.queriesPerSec,
      d.isSpike ? 'YES (ALERT)' : 'NO'
    ]);
    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RAG-Node-Retrieval-Heatmap-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
      {/* Component Header & Controls */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-800 text-cyan-400">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide flex items-center gap-2">
                D3 INTERACTIVE NODE RETRIEVAL HEATMAP: SUCCESS RATES & LATENCY SPIKES
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-800">
                  D3.js v7.9 ACCELERATED
                </span>
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Multi-dimensional visualization of document retrieval fidelity, query response times, and transient p99 latency spikes across sovereign vector nodes.
              </p>
            </div>
          </div>
        </div>

        {/* View Toggles & Actions */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {/* Metric Mode Toggle */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => setMetricMode('LATENCY')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricMode === 'LATENCY'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Latency (ms)
            </button>
            <button
              onClick={() => setMetricMode('SUCCESS_RATE')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricMode === 'SUCCESS_RATE'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Success Rate (%)
            </button>
            <button
              onClick={() => setMetricMode('COMPOSITE')}
              className={`px-2.5 py-1 rounded transition-colors ${
                metricMode === 'COMPOSITE'
                  ? 'bg-cyan-900 text-cyan-200 border border-cyan-700 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Composite Health
            </button>
          </div>

          {/* Region Filter */}
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 text-slate-300 px-2.5 py-1.5 rounded-lg text-xs focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Regions (8 Sovereign Enclaves)</option>
            <option value="us-gov">US GovCloud Enclaves</option>
            <option value="eu-central">EU Sovereign Mesh (Frankfurt)</option>
            <option value="uk-south">UK AISI Slough Enclave</option>
            <option value="ap-">Asia-Pacific (Tokyo & SG)</option>
            <option value="ch-sovereign">Switzerland UN Geneva HSM</option>
          </select>

          {/* Refresh Action */}
          <button
            onClick={refreshData}
            className="p-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-cyan-400 border border-slate-800 transition-colors"
            title="Poll Node Latencies"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>

          {/* Export CSV */}
          <button
            onClick={exportCSV}
            className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-cyan-400 border border-slate-800 transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV EXPORT</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs">
        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 flex items-center gap-1 mb-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            MEAN SUCCESS RATE
          </div>
          <div className="text-xl font-bold text-emerald-400">{aggregateStats.avgSuccess}%</div>
          <div className="text-[10px] text-slate-500 mt-0.5">SLA Floor: &ge; 99.50%</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 flex items-center gap-1 mb-1">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            AVERAGE RETRIEVAL LATENCY
          </div>
          <div className="text-xl font-bold text-cyan-300">{aggregateStats.avgLatency} ms</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Target &lt; 30 ms</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 flex items-center gap-1 mb-1">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            LATENCY SPIKES DETECTED
          </div>
          <div className="text-xl font-bold text-rose-400">
            {aggregateStats.spikesCount} Shards
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Auto-Fencing Active</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
          <div className="text-slate-500 flex items-center gap-1 mb-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            HARDWARE TEE ATTESTATION
          </div>
          <div className="text-xl font-bold text-slate-200">100% PQC Sealed</div>
          <div className="text-[10px] text-slate-500 mt-0.5">ML-DSA-87 / SHA3-384</div>
        </div>
      </div>

      {/* D3 Heatmap Canvas Container */}
      <div ref={containerRef} className="relative bg-slate-950 border border-slate-800 rounded-xl p-3 overflow-x-auto">
        <div className="flex justify-between items-center px-3 py-2 border-b border-slate-850 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded bg-cyan-400 inline-block"></span>
            <span>Vertical: Sovereign Compute Nodes</span>
            <span className="text-slate-600">|</span>
            <span className="w-2.5 h-2.5 rounded bg-emerald-400 inline-block"></span>
            <span>Horizontal: Vector Index Shard Partitions</span>
          </div>

          {/* Visual Legend */}
          <div className="flex items-center gap-2 text-[10px]">
            {metricMode === 'LATENCY' ? (
              <>
                <span className="text-emerald-400">&lt; 15ms (Optimal)</span>
                <span className="w-16 h-2 rounded-sm bg-gradient-to-r from-emerald-400 via-yellow-400 to-rose-500"></span>
                <span className="text-rose-400">&gt; 45ms (Spike Alert)</span>
              </>
            ) : metricMode === 'SUCCESS_RATE' ? (
              <>
                <span className="text-amber-400">98% (Degraded)</span>
                <span className="w-16 h-2 rounded-sm bg-gradient-to-r from-amber-400 to-emerald-400"></span>
                <span className="text-emerald-400">100% (Nominal)</span>
              </>
            ) : (
              <>
                <span className="text-purple-400">85 (Fair)</span>
                <span className="w-16 h-2 rounded-sm bg-gradient-to-r from-purple-600 to-emerald-400"></span>
                <span className="text-emerald-400">100 (Peak)</span>
              </>
            )}
          </div>
        </div>

        <svg ref={svgRef} className="w-full h-[340px]"></svg>
      </div>

      {/* Selected Cell Node Diagnostics Modal / Drawer */}
      {selectedCell && (
        <div className="bg-slate-950 border border-cyan-800/80 rounded-xl p-4 font-mono text-xs space-y-3">
          <div className="flex justify-between items-center border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-cyan-400" />
              <span className="font-bold text-slate-100">
                NODE DEEP DIAGNOSTICS: {selectedCell.nodeName} ({selectedCell.nodeId})
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                {selectedCell.region}
              </span>
            </div>
            <button
              onClick={() => setSelectedCell(null)}
              className="text-slate-400 hover:text-slate-200 text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-800"
            >
              ✕ Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-[11px]">
            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500">Shard Partition</div>
              <div className="font-bold text-cyan-300">{selectedCell.shardName}</div>
              <div className="text-[10px] text-slate-400">{selectedCell.shardId}</div>
            </div>

            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500">Retrieval Latency</div>
              <div className="font-bold text-slate-200">{selectedCell.latencyMs} ms (p99: {selectedCell.p99LatencyMs} ms)</div>
              <div className={`text-[10px] font-bold ${selectedCell.isSpike ? 'text-rose-400' : 'text-emerald-400'}`}>
                {selectedCell.isSpike ? '⚠ Latency Spike Active' : '✓ Normal Operating Bounds'}
              </div>
            </div>

            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500">Retrieval Success Rate</div>
              <div className="font-bold text-emerald-400">{selectedCell.successRate}%</div>
              <div className="text-[10px] text-slate-400">{selectedCell.queriesPerSec} QPS ({selectedCell.totalRequests.toLocaleString()} reqs)</div>
            </div>

            <div className="bg-slate-900 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500">Hardware TEE Quote</div>
              <div className="font-bold text-slate-200">{selectedCell.enclaveType}</div>
              <div className="text-[10px] text-emerald-400">{selectedCell.lastAttestation}</div>
            </div>
          </div>

          <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1">
            <span>Cache Hit Ratio: {selectedCell.cacheHitRatio}% • Zero-Trust Ephemeral Proxy Attached</span>
            <span className="text-cyan-400">Auto-rebalancing route engaged via StaR-MoE scheduler</span>
          </div>
        </div>
      )}
    </div>
  );
};
