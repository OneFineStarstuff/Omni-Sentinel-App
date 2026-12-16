import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { motion, AnimatePresence } from "framer-motion";
import { Share2, RefreshCw, ZoomIn, ZoomOut, AlertTriangle, ShieldCheck, Activity, Layers, Info } from "lucide-react";

export interface RiskMapNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  symbol: string;
  category: "COMPOSITE" | "CONTAGION" | "COUPLING" | "CONSTITUTIONAL" | "CONTAINMENT" | "EXISTENTIAL" | "DRIFT";
  currentValue: number;
  baseline: number;
  thresholdCritical: number;
  thresholdBreach: number;
  unit: string;
  status: "NOMINAL" | "WARNING" | "CRITICAL" | "BREACH";
  weight: number;
  formula: string;
  description: string;
}

export interface RiskMapEdge extends d3.SimulationLinkDatum<RiskMapNode> {
  source: string | RiskMapNode;
  target: string | RiskMapNode;
  weight: number;
  transmissionType: "DIRECT_CONTRIBUTION" | "CORRELATED_CONTAGION" | "INVERSE_DAMPENING" | "CATALYZING";
  description: string;
}

const NODES_DATA: RiskMapNode[] = [
  {
    id: "S_SYS",
    name: "Composite Systemic Risk Index",
    symbol: "S_sys",
    category: "COMPOSITE",
    currentValue: 0.925,
    baseline: 0.284,
    thresholdCritical: 0.700,
    thresholdBreach: 0.850,
    unit: "index",
    status: "BREACH",
    weight: 32,
    formula: "S_sys = 0.30*G_SRI + 0.25*C_SRI + 0.15*Δ_drift + 0.20*p(doom) + 0.10*(1-CGR_I)",
    description: "Master planetary scalar capturing aggregate AI systemic risk across all multi-agent swarms."
  },
  {
    id: "G_SRI",
    name: "Global Systemic Risk Indicator",
    symbol: "G-SRI",
    category: "CONTAGION",
    currentValue: 0.650,
    baseline: 0.340,
    thresholdCritical: 0.650,
    thresholdBreach: 0.800,
    unit: "index",
    status: "CRITICAL",
    weight: 24,
    formula: "G-SRI = (1/N) * Σ (α_i * Vol_interbank + β_i * FailurePropensity_i)",
    description: "Macroeconomic contagion indicator measuring inter-bank financial and systemic algorithmic exposure."
  },
  {
    id: "C_SRI",
    name: "Corporate & Inter-Firm Coupling",
    symbol: "C-SRI",
    category: "COUPLING",
    currentValue: 0.880,
    baseline: 0.118,
    thresholdCritical: 0.800,
    thresholdBreach: 0.880,
    unit: "index",
    status: "BREACH",
    weight: 24,
    formula: "C-SRI = (2*|E| / (|V|*(|V|-1))) * Σ BetweennessCentrality(v)",
    description: "Graph topological density and recursive dependency among autonomous enterprise AI agents."
  },
  {
    id: "CGR_I",
    name: "Constitutional Governance Resilience",
    symbol: "CGR-I",
    category: "CONSTITUTIONAL",
    currentValue: 0.890,
    baseline: 0.999,
    thresholdCritical: 0.900,
    thresholdBreach: 0.850,
    unit: "index",
    status: "CRITICAL",
    weight: 20,
    formula: "CGR-I = (PassedInvariants / TotalEvaluated) * (1 - LatencyPenalty)",
    description: "TLA+ verified constitutional invariant preservation rate across high-stakes dispatch gates."
  },
  {
    id: "CCR_I",
    name: "Cosmic Containment Readiness",
    symbol: "CCR-I",
    category: "CONTAINMENT",
    currentValue: 0.650,
    baseline: 1.000,
    thresholdCritical: 0.800,
    thresholdBreach: 0.700,
    unit: "index",
    status: "BREACH",
    weight: 22,
    formula: "CCR-I = (OperationalAirgaps / TotalFrontierClusters) * SCRAM_Score",
    description: "Physical and cryptographic air-gap isolation and emergency SCRAM circuit-breaker integrity."
  },
  {
    id: "P_DOOM",
    name: "Existential Catastrophe Probability",
    symbol: "p(doom)",
    category: "EXISTENTIAL",
    currentValue: 0.0125,
    baseline: 0.0082,
    thresholdCritical: 0.0150,
    thresholdBreach: 0.0200,
    unit: "prob",
    status: "WARNING",
    weight: 20,
    formula: "p(doom) = 1 - exp(- ∫ λ_haz(τ) * μ_capability(τ) dτ)",
    description: "Continuous stochastic calculation of irreversible autonomous alignment failure probability."
  },
  {
    id: "DELTA_DRIFT",
    name: "Cognitive Representation Drift",
    symbol: "Δ_drift",
    category: "DRIFT",
    currentValue: 0.078,
    baseline: 0.035,
    thresholdCritical: 0.080,
    thresholdBreach: 0.120,
    unit: "Δ",
    status: "WARNING",
    weight: 18,
    formula: "Δ_drift = W_1(P_baseline, P_current) via Wasserstein-1 distance",
    description: "Latent space metric divergence from baseline constitutional priors under continuous retrieval context."
  },
  {
    id: "DELTA_OSCAL",
    name: "OSCAL Machine Policy Drift",
    symbol: "Δ_OSCAL",
    category: "DRIFT",
    currentValue: -0.015,
    baseline: 0.000,
    thresholdCritical: 0.025,
    thresholdBreach: 0.040,
    unit: "delta",
    status: "WARNING",
    weight: 16,
    formula: "Δ_OSCAL = |C_statutory \\ C_compiled_rego| / |C_statutory|",
    description: "Variance delta between human statutory legal frameworks and compiled executable OPA Rego rules."
  }
];

const EDGES_DATA: RiskMapEdge[] = [
  { source: "G_SRI", target: "S_SYS", weight: 0.30, transmissionType: "DIRECT_CONTRIBUTION", description: "30% direct weighting into Composite Systemic Risk Index." },
  { source: "C_SRI", target: "S_SYS", weight: 0.25, transmissionType: "DIRECT_CONTRIBUTION", description: "25% direct weighting from agent coupling." },
  { source: "DELTA_DRIFT", target: "S_SYS", weight: 0.15, transmissionType: "DIRECT_CONTRIBUTION", description: "15% direct weighting from latent representation drift." },
  { source: "P_DOOM", target: "S_SYS", weight: 0.20, transmissionType: "DIRECT_CONTRIBUTION", description: "20% weighting from existential bound calculation." },
  { source: "CGR_I", target: "S_SYS", weight: 0.10, transmissionType: "INVERSE_DAMPENING", description: "Constitutional resilience acts as an inverse risk dampener." },
  { source: "C_SRI", target: "G_SRI", weight: 0.65, transmissionType: "CORRELATED_CONTAGION", description: "High inter-agent coupling directly accelerates financial contagion." },
  { source: "DELTA_DRIFT", target: "P_DOOM", weight: 0.55, transmissionType: "CATALYZING", description: "Model semantic drift sharply increases existential tail-risk probability." },
  { source: "CCR_I", target: "P_DOOM", weight: 0.75, transmissionType: "INVERSE_DAMPENING", description: "Containment readiness actively suppresses catastrophic breakout probability." },
  { source: "DELTA_OSCAL", target: "CGR_I", weight: 0.40, transmissionType: "CATALYZING", description: "OSCAL policy drift degrades constitutional verification efficacy." }
];

export const SystemicRiskMap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<RiskMapNode | null>(NODES_DATA[0]);
  const [filterCategory, setFilterCategory] = useState<string>("ALL");

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 800;
    const height = 480;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const g = svg.append("g");

    // Zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 3])
      .on("zoom", (event) => {
        g.attr("transform", event.transform);
      });

    svg.call(zoom);

    // Filter nodes
    const filteredNodes = filterCategory === "ALL"
      ? NODES_DATA.map(d => ({ ...d }))
      : NODES_DATA.filter(d => d.category === filterCategory || d.id === "S_SYS").map(d => ({ ...d }));

    const filteredNodeIds = new Set(filteredNodes.map(d => d.id));
    const filteredEdges = EDGES_DATA
      .filter(e => filteredNodeIds.has(e.source as string) && filteredNodeIds.has(e.target as string))
      .map(d => ({ ...d }));

    // Force Simulation
    const simulation = d3.forceSimulation<RiskMapNode>(filteredNodes)
      .force("link", d3.forceLink<RiskMapNode, RiskMapEdge>(filteredEdges).id(d => d.id).distance(130))
      .force("charge", d3.forceManyBody().strength(-400))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(d => (d as RiskMapNode).weight + 15));

    // Arrow marker defs
    const defs = svg.append("defs");
    defs.append("marker")
      .attr("id", "arrow-risk")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 22)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", "#64748b");

    // Draw Links
    const link = g.append("g")
      .attr("stroke-opacity", 0.6)
      .selectAll("line")
      .data(filteredEdges)
      .join("line")
      .attr("stroke", d => {
        if (d.transmissionType === "DIRECT_CONTRIBUTION") return "#38bdf8";
        if (d.transmissionType === "CORRELATED_CONTAGION") return "#ef4444";
        if (d.transmissionType === "INVERSE_DAMPENING") return "#10b981";
        return "#f59e0b";
      })
      .attr("stroke-width", d => Math.max(1.5, d.weight * 4))
      .attr("stroke-dasharray", d => d.transmissionType === "INVERSE_DAMPENING" ? "4,4" : "none")
      .attr("marker-end", "url(#arrow-risk)");

    // Draw Nodes
    const node = g.append("g")
      .selectAll<SVGGElement, RiskMapNode>("g")
      .data(filteredNodes)
      .join("g")
      .attr("cursor", "pointer")
      .call(
        d3.drag<SVGGElement, RiskMapNode>()
          .on("start", (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on("drag", (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on("end", (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    // Node circles with glow
    node.append("circle")
      .attr("r", d => d.weight)
      .attr("fill", d => {
        if (d.status === "BREACH") return "#7f1d1d";
        if (d.status === "CRITICAL") return "#7c2d12";
        if (d.status === "WARNING") return "#713f12";
        return "#064e3b";
      })
      .attr("stroke", d => {
        if (d.status === "BREACH") return "#ef4444";
        if (d.status === "CRITICAL") return "#f97316";
        if (d.status === "WARNING") return "#eab308";
        return "#10b981";
      })
      .attr("stroke-width", d => d.id === selectedNode?.id ? 3.5 : 2);

    // Node symbol labels
    node.append("text")
      .attr("dy", "0.35em")
      .attr("text-anchor", "middle")
      .attr("font-family", "monospace")
      .attr("font-size", d => d.id === "S_SYS" ? "12px" : "10px")
      .attr("font-weight", "bold")
      .attr("fill", "#ffffff")
      .text(d => d.symbol);

    // Node click
    node.on("click", (_, d) => {
      setSelectedNode(d);
    });

    simulation.on("tick", () => {
      link
        .attr("x1", d => (d.source as RiskMapNode).x || 0)
        .attr("y1", d => (d.source as RiskMapNode).y || 0)
        .attr("x2", d => (d.target as RiskMapNode).x || 0)
        .attr("y2", d => (d.target as RiskMapNode).y || 0);

      node.attr("transform", d => `translate(${d.x || 0},${d.y || 0})`);
    });

    return () => {
      simulation.stop();
    };
  }, [filterCategory, selectedNode?.id]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-4">
        <div className="flex items-center space-x-2">
          <Share2 className="w-5 h-5 text-sky-400" />
          <div>
            <h3 className="font-mono text-sm font-bold text-slate-100 uppercase tracking-wide">
              SYSTEMIC RISK FORCE-DIRECTED INTERDEPENDENCY MAP
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              Topological Graph Modeling Coupling Dynamics: S_sys, G-SRI, C-SRI, CGR-I, CCR-I & p(doom)
            </p>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
          {["ALL", "COMPOSITE", "CONTAGION", "COUPLING", "CONSTITUTIONAL", "CONTAINMENT"].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium transition-colors ${
                filterCategory === cat
                  ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                  : "bg-slate-800/80 text-slate-400 hover:text-slate-200 border border-slate-700/50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* SVG Canvas */}
        <div className="lg:col-span-2 relative bg-slate-950/80 rounded-lg border border-slate-800/80 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={filterCategory}
              initial={{ opacity: 0.65, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.65 }}
              transition={{ duration: 0.24 }}
            >
              <svg
                ref={svgRef}
                viewBox="0 0 800 480"
                className="w-full h-80 sm:h-96"
              />
            </motion.div>
          </AnimatePresence>
          <div className="absolute bottom-2 left-3 flex items-center space-x-3 text-[10px] font-mono text-slate-400 bg-slate-900/80 px-2 py-1 rounded border border-slate-800">
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block"></span>
              <span>Breach</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-orange-500 inline-block"></span>
              <span>Critical</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-yellow-500 inline-block"></span>
              <span>Warning</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
              <span>Nominal</span>
            </span>
          </div>
        </div>

        {/* Inspector Detail Panel */}
        <div className="bg-slate-950/60 rounded-lg border border-slate-800/80 p-4 font-mono flex flex-col justify-between">
          {selectedNode ? (
            <motion.div
              key={selectedNode.id}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div>
                  <span className="text-xs text-sky-400 font-bold">{selectedNode.symbol}</span>
                  <h4 className="text-sm font-bold text-slate-100">{selectedNode.name}</h4>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  selectedNode.status === "BREACH" ? "bg-red-500/20 text-red-400 border-red-500/30" :
                  selectedNode.status === "CRITICAL" ? "bg-orange-500/20 text-orange-400 border-orange-500/30" :
                  selectedNode.status === "WARNING" ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" :
                  "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                }`}>
                  {selectedNode.status}
                </span>
              </div>

              <div className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Current Metric:</span>
                  <span className="font-bold text-slate-200">{selectedNode.currentValue} {selectedNode.unit}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Baseline Target:</span>
                  <span className="text-slate-300">{selectedNode.baseline} {selectedNode.unit}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Breach Ceiling:</span>
                  <span className="text-red-400">{selectedNode.thresholdBreach} {selectedNode.unit}</span>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-800">
                <p className="text-[11px] text-slate-400">{selectedNode.description}</p>
                <div className="mt-2 bg-slate-900/90 p-2 rounded border border-slate-800 text-[10px] text-cyan-300 break-all">
                  {selectedNode.formula}
                </div>
              </div>

              {/* Edge Connections */}
              <div className="mt-3 pt-2 border-t border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Interdependent Vectors</span>
                <div className="mt-1 space-y-1 max-h-32 overflow-y-auto">
                  {EDGES_DATA.filter(e => e.source === selectedNode.id || e.target === selectedNode.id).map((e, idx) => (
                    <div key={idx} className="text-[10px] bg-slate-900/50 p-1.5 rounded border border-slate-800/60">
                      <span className="text-sky-300 font-bold">{e.source === selectedNode.id ? e.target as string : e.source as string}</span>: {e.description}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              Click any risk node on the map to inspect interdependency vectors.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SystemicRiskMap;
