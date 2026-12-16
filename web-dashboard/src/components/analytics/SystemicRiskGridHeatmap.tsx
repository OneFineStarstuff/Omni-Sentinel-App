import React, { useState, useMemo } from 'react';
import {
  Grid,
  ShieldAlert,
  ShieldCheck,
  Activity,
  AlertTriangle,
  Server,
  Layers,
  Filter,
  RefreshCw,
  Search,
  ExternalLink,
  Cpu,
  Lock,
  Zap,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  TrendingUp,
  FileCode2
} from 'lucide-react';

export interface SystemicNode {
  id: string;
  name: string;
  category: 'COMPUTE_TEE' | 'INFERENCE_MOE' | 'VECTOR_RAG' | 'PQC_WORM' | 'OPA_POLICY' | 'AGENT_EAIP' | 'SCRAM_CIRCUIT';
  categoryLabel: string;
  region: string;
  complianceScore: number;   // 0.0 to 100.0% (higher is more compliant)
  complianceRisk: number;    // 0.0 to 1.0 (100 - complianceScore)/100
  securityRiskScore: number; // 0.0 to 1.0 (higher is riskier)
  compositeRisk: number;     // 0.0 to 1.0
  pcrAttestation: boolean;
  tpmQuote: string;
  activeInvariants: string;
  lastAuditTimestamp: string;
  qpsLoad: number;
  status: 'NOMINAL' | 'ELEVATED' | 'HIGH_RISK' | 'CRITICAL';
}

const CATEGORIES = [
  { id: 'ALL', label: 'All Subsystems' },
  { id: 'COMPUTE_TEE', label: 'Confidential TEE Enclaves' },
  { id: 'INFERENCE_MOE', label: 'StaR-MoE Inference Pods' },
  { id: 'VECTOR_RAG', label: 'Sovereign Vector DB Nodes' },
  { id: 'PQC_WORM', label: 'PQC WORM Audit Nodes' },
  { id: 'OPA_POLICY', label: 'OPA Policy Gateways' },
  { id: 'AGENT_EAIP', label: 'Autonomous Agent Swarms' },
  { id: 'SCRAM_CIRCUIT', label: 'SCRAM Circuit Breakers' },
];

const REGIONS = ['ALL', 'us-gov-east-1', 'eu-central-1', 'ap-southeast-1', 'ch-geneva-01', 'interstellar-mesh-01'];

// Generate 48 realistic sovereign nodes
const generateInitialNodes = (): SystemicNode[] => {
  const categories: SystemicNode['category'][] = [
    'COMPUTE_TEE', 'COMPUTE_TEE', 'INFERENCE_MOE', 'INFERENCE_MOE',
    'VECTOR_RAG', 'VECTOR_RAG', 'PQC_WORM', 'OPA_POLICY',
    'AGENT_EAIP', 'SCRAM_CIRCUIT', 'COMPUTE_TEE', 'INFERENCE_MOE'
  ];

  const catLabels: Record<SystemicNode['category'], string> = {
    COMPUTE_TEE: 'Confidential TEE Enclave',
    INFERENCE_MOE: 'StaR-MoE Inference Pod',
    VECTOR_RAG: 'Sovereign Vector DB Node',
    PQC_WORM: 'PQC WORM Audit Ledger',
    OPA_POLICY: 'OPA Semantic Firewall',
    AGENT_EAIP: 'Autonomous EAIP Agent Swarm',
    SCRAM_CIRCUIT: 'SCRAM Interlock Circuit'
  };

  const regions = ['us-gov-east-1', 'eu-central-1', 'ap-southeast-1', 'ch-geneva-01', 'interstellar-mesh-01'];

  const nodes: SystemicNode[] = [];

  for (let i = 1; i <= 48; i++) {
    const cat = categories[(i - 1) % categories.length];
    const reg = regions[(i - 1) % regions.length];
    const nodeId = `NODE-${i < 10 ? '0' + i : i}`;

    // Synthetic risk profiles with realistic anomalies at specific nodes
    let complianceScore = +(94 + (Math.sin(i * 1.7) * 4) + (Math.random() * 2)).toFixed(1);
    let securityRisk = +(0.12 + Math.abs(Math.sin(i * 2.3) * 0.22)).toFixed(2);
    let pcrAttestation = true;

    // Node 14: Simulated elevated risk
    if (i === 14) {
      complianceScore = 78.4;
      securityRisk = 0.68;
    }
    // Node 27: Simulated high risk
    if (i === 27) {
      complianceScore = 69.2;
      securityRisk = 0.84;
      pcrAttestation = false;
    }
    // Node 38: Simulated elevated risk
    if (i === 38) {
      complianceScore = 82.1;
      securityRisk = 0.58;
    }
    // Node 43: Simulated critical risk (SCRAM breach node)
    if (i === 43) {
      complianceScore = 58.5;
      securityRisk = 0.92;
      pcrAttestation = false;
    }

    const complianceRisk = +((100 - complianceScore) / 100).toFixed(3);
    const compositeRisk = +(complianceRisk * 0.45 + securityRisk * 0.55).toFixed(3);

    let status: SystemicNode['status'] = 'NOMINAL';
    if (compositeRisk >= 0.70 || securityRisk >= 0.80) {
      status = 'CRITICAL';
    } else if (compositeRisk >= 0.50 || securityRisk >= 0.60) {
      status = 'HIGH_RISK';
    } else if (compositeRisk >= 0.30 || securityRisk >= 0.40) {
      status = 'ELEVATED';
    }

    nodes.push({
      id: nodeId,
      name: `${catLabels[cat]} #${i}`,
      category: cat,
      categoryLabel: catLabels[cat],
      region: reg,
      complianceScore: Math.min(100, Math.max(0, complianceScore)),
      complianceRisk,
      securityRiskScore: Math.min(1.0, Math.max(0, securityRisk)),
      compositeRisk,
      pcrAttestation,
      tpmQuote: `PCR0: ${Math.random().toString(16).slice(2, 10).toUpperCase()}...`,
      activeInvariants: cat === 'SCRAM_CIRCUIT' ? 'SGR-028-INV-01 (Circuit Interlock)' : 'CFE-1.0-SEC-09',
      lastAuditTimestamp: new Date(Date.now() - (i * 140000)).toISOString(),
      qpsLoad: Math.floor(400 + Math.random() * 2200),
      status
    });
  }

  return nodes;
};

export const SystemicRiskGridHeatmap: React.FC = () => {
  const [nodes, setNodes] = useState<SystemicNode[]>(generateInitialNodes);
  const [viewMode, setViewMode] = useState<'COMPOSITE' | 'COMPLIANCE' | 'SECURITY'>('COMPOSITE');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedRegion, setSelectedRegion] = useState<string>('ALL');
  const [selectedNode, setSelectedNode] = useState<SystemicNode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredNodes = useMemo(() => {
    return nodes.filter(node => {
      const matchCat = selectedCategory === 'ALL' || node.category === selectedCategory;
      const matchReg = selectedRegion === 'ALL' || node.region === selectedRegion;
      const matchSearch = searchQuery.trim() === '' ||
        node.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        node.categoryLabel.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchReg && matchSearch;
    });
  }, [nodes, selectedCategory, selectedRegion, searchQuery]);

  // Aggregate KPI summary
  const summary = useMemo(() => {
    const total = nodes.length;
    const nominal = nodes.filter(n => n.status === 'NOMINAL').length;
    const elevated = nodes.filter(n => n.status === 'ELEVATED').length;
    const highRisk = nodes.filter(n => n.status === 'HIGH_RISK').length;
    const critical = nodes.filter(n => n.status === 'CRITICAL').length;
    const avgCompliance = +(nodes.reduce((acc, n) => acc + n.complianceScore, 0) / total).toFixed(1);
    const avgSecurityRisk = +(nodes.reduce((acc, n) => acc + n.securityRiskScore, 0) / total).toFixed(2);
    const pcrPassCount = nodes.filter(n => n.pcrAttestation).length;
    return { total, nominal, elevated, highRisk, critical, avgCompliance, avgSecurityRisk, pcrPassCount };
  }, [nodes]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setNodes(generateInitialNodes());
      setIsRefreshing(false);
    }, 400);
  };

  // Color generator based on score and active view mode
  const getNodeColor = (node: SystemicNode) => {
    let score = node.compositeRisk;
    if (viewMode === 'COMPLIANCE') {
      // For compliance view: higher risk = lower compliance score
      score = node.complianceRisk;
    } else if (viewMode === 'SECURITY') {
      score = node.securityRiskScore;
    }

    if (score >= 0.75) {
      return {
        bg: 'bg-rose-950/80 hover:bg-rose-900 border-rose-600 text-rose-200',
        badge: 'bg-rose-500',
        text: 'text-rose-400'
      };
    }
    if (score >= 0.50) {
      return {
        bg: 'bg-amber-950/80 hover:bg-amber-900 border-amber-600 text-amber-200',
        badge: 'bg-amber-500',
        text: 'text-amber-400'
      };
    }
    if (score >= 0.30) {
      return {
        bg: 'bg-yellow-950/60 hover:bg-yellow-900 border-yellow-700/80 text-yellow-200',
        badge: 'bg-yellow-400',
        text: 'text-yellow-400'
      };
    }
    return {
      bg: 'bg-emerald-950/60 hover:bg-emerald-900 border-emerald-800 text-emerald-200',
      badge: 'bg-emerald-400',
      text: 'text-emerald-400'
    };
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
      {/* Header bar */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-cyan-950/80 border border-cyan-800 text-cyan-400">
            <Grid className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-100 font-mono tracking-wide">
                INTERACTIVE SYSTEMIC RISK HEATMAP GRID
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-800 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                {nodes.length} SOVEREIGN NODES ACTIVE
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Real-time multi-dimensional risk matrix color-coding infrastructure nodes by compliance margin and security risk vector.
            </p>
          </div>
        </div>

        {/* View mode toggle & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View mode pill */}
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs font-mono">
            <button
              onClick={() => setViewMode('COMPOSITE')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'COMPOSITE'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Composite Risk
            </button>
            <button
              onClick={() => setViewMode('COMPLIANCE')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'COMPLIANCE'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Compliance Risk
            </button>
            <button
              onClick={() => setViewMode('SECURITY')}
              className={`px-2.5 py-1 rounded transition-colors ${
                viewMode === 'SECURITY'
                  ? 'bg-cyan-950 text-cyan-300 border border-cyan-700 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Security Risk
            </button>
          </div>

          {/* Refresh Action */}
          <button
            onClick={handleRefresh}
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-cyan-400 border border-slate-800 transition-colors"
            title="Poll fresh node status"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">NOMINAL NODES</div>
          <div className="text-xl font-bold text-emerald-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            {summary.nominal} / {summary.total}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">{(summary.nominal / summary.total * 100).toFixed(0)}% Healthy</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">ELEVATED DRIFT</div>
          <div className="text-xl font-bold text-yellow-400 flex items-center gap-1.5">
            <Activity className="w-4 h-4" />
            {summary.elevated} Nodes
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Warning Tier</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">HIGH RISK</div>
          <div className="text-xl font-bold text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            {summary.highRisk} Nodes
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Supervised</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">CRITICAL / SCRAM</div>
          <div className="text-xl font-bold text-rose-400 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            {summary.critical} Nodes
          </div>
          <div className="text-[10px] text-rose-400/80 mt-0.5">Interlocks Active</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">AVG COMPLIANCE</div>
          <div className="text-xl font-bold text-cyan-400">
            {summary.avgCompliance}%
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">SLA: 95.0%</div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
          <div className="text-[10px] text-slate-500">AVG SECURITY RISK</div>
          <div className="text-xl font-bold text-purple-400">
            {summary.avgSecurityRisk}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Bound &lt; 0.35</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 p-2.5 rounded-lg border border-slate-800 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Dropdown */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              className="bg-slate-900 text-slate-200 border border-slate-800 rounded px-2 py-1 text-xs focus:outline-none focus:border-cyan-600"
            >
              {CATEGORIES.map(c => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Region Dropdown */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Region:</span>
            <select
              value={selectedRegion}
              onChange={e => setSelectedRegion(e.target.value)}
              className="bg-slate-900 text-slate-200 border border-slate-800 rounded px-2 py-1 text-xs focus:outline-none focus:border-cyan-600"
            >
              {REGIONS.map(r => (
                <option key={r} value={r}>
                  {r === 'ALL' ? 'All Jurisdictions' : r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search input */}
        <div className="relative min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search Node ID, Subsystem..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 text-slate-200 border border-slate-800 rounded pl-8 pr-3 py-1 text-xs focus:outline-none focus:border-cyan-600"
          />
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 px-1">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-500 inline-block" />
            Nominal / Safe (&lt; 0.30)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-yellow-400 inline-block" />
            Elevated (0.30 - 0.49)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
            High Risk (0.50 - 0.74)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-rose-500 inline-block" />
            Critical Breach (&ge; 0.75)
          </span>
        </div>
        <div>
          Showing {filteredNodes.length} of {nodes.length} nodes
        </div>
      </div>

      {/* Grid of Nodes */}
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2">
        {filteredNodes.map(node => {
          const color = getNodeColor(node);
          const isSelected = selectedNode?.id === node.id;
          const displayScore =
            viewMode === 'COMPLIANCE'
              ? `${node.complianceScore}%`
              : viewMode === 'SECURITY'
              ? node.securityRiskScore.toFixed(2)
              : node.compositeRisk.toFixed(2);

          return (
            <button
              key={node.id}
              onClick={() => setSelectedNode(node)}
              className={`relative p-2 rounded-lg border text-left transition-all duration-150 flex flex-col justify-between h-20 ${color.bg} ${
                isSelected ? 'ring-2 ring-cyan-400 ring-offset-2 ring-offset-slate-950 scale-105 z-10' : ''
              }`}
              title={`${node.name} (${node.id})\nCompliance: ${node.complianceScore}%\nSecurity Risk: ${node.securityRiskScore}\nComposite: ${node.compositeRisk}\nStatus: ${node.status}`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[10px] font-mono font-bold tracking-tight">
                  {node.id}
                </span>
                <span className={`w-1.5 h-1.5 rounded-full ${color.badge}`} />
              </div>

              <div className="my-auto">
                <div className="text-[11px] font-mono font-bold leading-none">
                  {displayScore}
                </div>
                <div className="text-[8px] font-mono opacity-80 truncate mt-0.5">
                  {viewMode === 'COMPLIANCE' ? 'Comp' : viewMode === 'SECURITY' ? 'Sec' : 'Risk'}
                </div>
              </div>

              <div className="flex items-center justify-between text-[8px] font-mono text-slate-400">
                <span className="truncate max-w-[50px]">{node.region.split('-')[0]}</span>
                {!node.pcrAttestation && (
                  <span className="text-rose-400 font-bold" title="PCR Attestation Mismatch">!</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Node Inspection Details Drawer / Modal */}
      {selectedNode && (
        <div className="bg-slate-950 border border-cyan-800/80 rounded-xl p-4 font-mono space-y-4 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-3 gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded bg-cyan-950 border border-cyan-800 text-cyan-400">
                <Server className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-100">
                    {selectedNode.name} ({selectedNode.id})
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] border ${
                      selectedNode.status === 'CRITICAL'
                        ? 'bg-rose-950 text-rose-300 border-rose-800'
                        : selectedNode.status === 'HIGH_RISK'
                        ? 'bg-amber-950 text-amber-300 border-amber-800'
                        : selectedNode.status === 'ELEVATED'
                        ? 'bg-yellow-950 text-yellow-300 border-yellow-800'
                        : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    }`}
                  >
                    STATUS: {selectedNode.status}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Subsystem: {selectedNode.categoryLabel} &bull; Region: {selectedNode.region}
                </p>
              </div>
            </div>

            <button
              onClick={() => setSelectedNode(null)}
              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded bg-slate-900 border border-slate-800"
            >
              Close Inspector &times;
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">COMPLIANCE MARGIN</div>
              <div className="text-base font-bold text-cyan-400">{selectedNode.complianceScore}%</div>
              <div className="text-[10px] text-slate-400">Risk Factor: {selectedNode.complianceRisk}</div>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">SECURITY RISK SCORE</div>
              <div className="text-base font-bold text-rose-400">{selectedNode.securityRiskScore}</div>
              <div className="text-[10px] text-slate-400">CVSS / Contagion</div>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">COMPOSITE SEVERITY</div>
              <div className="text-base font-bold text-yellow-400">{selectedNode.compositeRisk}</div>
              <div className="text-[10px] text-slate-400">Weighted Metric</div>
            </div>

            <div className="bg-slate-900/80 p-2.5 rounded border border-slate-800">
              <div className="text-slate-500 text-[10px]">HARDWARE ATTESTATION</div>
              <div className="text-base font-bold flex items-center gap-1">
                {selectedNode.pcrAttestation ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> PCR_MATCH
                  </span>
                ) : (
                  <span className="text-rose-400 flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" /> MISMATCH
                  </span>
                )}
              </div>
              <div className="text-[10px] text-slate-400 truncate">{selectedNode.tpmQuote}</div>
            </div>
          </div>

          <div className="p-3 bg-slate-900/50 rounded border border-slate-800 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-400">
              <span>Active Constitutional Invariant:</span>
              <span className="text-cyan-300 font-semibold">{selectedNode.activeInvariants}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Query Throughput Load:</span>
              <span className="text-slate-200">{selectedNode.qpsLoad} QPS</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Last PQC Ledger Verification:</span>
              <span className="text-slate-200">{selectedNode.lastAuditTimestamp}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
