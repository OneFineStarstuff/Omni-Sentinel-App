import React, { useMemo, useState } from 'react';
import { sankey, sankeyLinkHorizontal, SankeyGraph } from 'd3-sankey';
import { motion, AnimatePresence } from 'framer-motion';
import { GitMerge, AlertTriangle, ShieldCheck, Activity, Layers } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

type SankeyScenarioId = 'NOMINAL' | 'CONTAGION' | 'AGENTIC_ESCALATION';

interface RiskNodeInput {
  id: string;
  label: string;
  stage: 'ORIGIN' | 'MESH_HOP' | 'CONTROL' | 'OUTCOME';
  domain: string;
  riskTier: 'LOW' | 'ELEVATED' | 'CRITICAL';
}

interface RiskLinkInput {
  source: string;
  target: string;
  value: number;
  mechanism: string;
  severity: 'NOMINAL' | 'WARNING' | 'CRITICAL';
}

interface ScenarioConfig {
  id: SankeyScenarioId;
  title: string;
  subtitle: string;
  badgeStatus: string;
  sSysProjected: string;
  nodes: RiskNodeInput[];
  links: RiskLinkInput[];
}

const SANKEY_SCENARIOS: Record<SankeyScenarioId, ScenarioConfig> = {
  NOMINAL: {
    id: 'NOMINAL',
    title: 'Nominal Mesh Baseline Flow',
    subtitle: '24h steady-state telemetry across StaR-MoE, EAIP agents, and OPA/RTEE containment layers.',
    badgeStatus: 'NOMINAL',
    sSysProjected: '0.284',
    nodes: [
      { id: 'n_rag', label: 'RAG Ingestion Mesh', stage: 'ORIGIN', domain: 'CD-04', riskTier: 'LOW' },
      { id: 'n_fin', label: 'G-SIFI Market Feeds', stage: 'ORIGIN', domain: 'CD-09', riskTier: 'LOW' },
      { id: 'n_mod', label: 'Latent Weight Drift', stage: 'ORIGIN', domain: 'CD-02', riskTier: 'LOW' },
      { id: 'n_moe', label: 'StaR-MoE Router (128E)', stage: 'MESH_HOP', domain: 'CD-02', riskTier: 'LOW' },
      { id: 'n_eaip', label: 'EAIP Sub-Agents (D<=3)', stage: 'MESH_HOP', domain: 'CD-03', riskTier: 'ELEVATED' },
      { id: 'n_opa', label: 'OPA-Rego Firewall', stage: 'CONTROL', domain: 'CD-10', riskTier: 'LOW' },
      { id: 'n_rtee', label: '48-Node RTEE / vTPM', stage: 'CONTROL', domain: 'CD-06', riskTier: 'LOW' },
      { id: 'n_worm', label: 'PQC WORM Absorbed', stage: 'OUTCOME', domain: 'CD-08', riskTier: 'LOW' },
      { id: 'n_res', label: 'Residual S_sys Drift', stage: 'OUTCOME', domain: 'CD-01', riskTier: 'LOW' },
    ],
    links: [
      { source: 'n_rag', target: 'n_moe', value: 26, mechanism: 'Vector retrieval chunks (HMAC verified)', severity: 'NOMINAL' },
      { source: 'n_rag', target: 'n_eaip', value: 14, mechanism: 'Context delegation to ASA-02', severity: 'NOMINAL' },
      { source: 'n_fin', target: 'n_moe', value: 22, mechanism: 'Correlated macro signals', severity: 'NOMINAL' },
      { source: 'n_fin', target: 'n_eaip', value: 18, mechanism: 'Liquidity hedge routing', severity: 'WARNING' },
      { source: 'n_mod', target: 'n_moe', value: 16, mechanism: 'Cosine shift 0.038 rad/hr', severity: 'NOMINAL' },
      { source: 'n_moe', target: 'n_opa', value: 42, mechanism: 'Top-K=4 gating policy validation', severity: 'NOMINAL' },
      { source: 'n_moe', target: 'n_rtee', value: 22, mechanism: 'Enclave tensor execution', severity: 'NOMINAL' },
      { source: 'n_eaip', target: 'n_opa', value: 20, mechanism: 'Depth=3 bearer token check', severity: 'WARNING' },
      { source: 'n_eaip', target: 'n_rtee', value: 12, mechanism: 'Sandboxed tool invocation', severity: 'NOMINAL' },
      { source: 'n_opa', target: 'n_worm', value: 52, mechanism: 'Blocked/audited to FIPS-204 DAG', severity: 'NOMINAL' },
      { source: 'n_opa', target: 'n_res', value: 10, mechanism: 'Permitted low-risk variance', severity: 'NOMINAL' },
      { source: 'n_rtee', target: 'n_worm', value: 28, mechanism: 'PCR_MATCH=TRUE attested trace', severity: 'NOMINAL' },
      { source: 'n_rtee', target: 'n_res', value: 6, mechanism: 'Micro-jitter residual', severity: 'NOMINAL' },
    ],
  },
  CONTAGION: {
    id: 'CONTAGION',
    title: 'DRILL-042 Liquidity Contagion Cascade',
    subtitle: 'Simulated correlated C-SRI=0.880 & CCR-I=0.650 shock propagating across shared foundation backbones.',
    badgeStatus: 'BREACH',
    sSysProjected: '0.925',
    nodes: [
      { id: 'n_rag', label: 'Poisoned Macro Feed', stage: 'ORIGIN', domain: 'CD-04', riskTier: 'ELEVATED' },
      { id: 'n_fin', label: 'Synchronized G-SIFI Sell', stage: 'ORIGIN', domain: 'CD-09', riskTier: 'CRITICAL' },
      { id: 'n_mod', label: 'Model Monoculture (0.75)', stage: 'ORIGIN', domain: 'CD-02', riskTier: 'CRITICAL' },
      { id: 'n_moe', label: 'StaR-MoE Overflow Gate', stage: 'MESH_HOP', domain: 'CD-02', riskTier: 'CRITICAL' },
      { id: 'n_eaip', label: 'EAIP Swarm Relay', stage: 'MESH_HOP', domain: 'CD-03', riskTier: 'CRITICAL' },
      { id: 'n_opa', label: 'DORA/Basel SCRAM Gate', stage: 'CONTROL', domain: 'CD-09', riskTier: 'ELEVATED' },
      { id: 'n_rtee', label: 'Region-4 vTPM Lag', stage: 'CONTROL', domain: 'CD-06', riskTier: 'ELEVATED' },
      { id: 'n_worm', label: '80% Throttle Contained', stage: 'OUTCOME', domain: 'CD-08', riskTier: 'LOW' },
      { id: 'n_res', label: 'C-SRI Spillover Alert', stage: 'OUTCOME', domain: 'CD-09', riskTier: 'CRITICAL' },
    ],
    links: [
      { source: 'n_rag', target: 'n_eaip', value: 18, mechanism: 'Adversarial market narrative propagation', severity: 'WARNING' },
      { source: 'n_fin', target: 'n_moe', value: 38, mechanism: 'Correlated clearinghouse order surge', severity: 'CRITICAL' },
      { source: 'n_fin', target: 'n_eaip', value: 26, mechanism: 'Cross-firm automated margin cascade', severity: 'CRITICAL' },
      { source: 'n_mod', target: 'n_moe', value: 30, mechanism: 'Identical weights amplify sell bias', severity: 'CRITICAL' },
      { source: 'n_moe', target: 'n_opa', value: 46, mechanism: 'C-SRI >= 0.75 interlock triggered', severity: 'CRITICAL' },
      { source: 'n_moe', target: 'n_rtee', value: 22, mechanism: 'Encrypted batch attestation surge', severity: 'WARNING' },
      { source: 'n_eaip', target: 'n_opa', value: 28, mechanism: 'Swarm rate-limit enforcement', severity: 'CRITICAL' },
      { source: 'n_eaip', target: 'n_rtee', value: 16, mechanism: 'Region-4 vTPM queue saturation (148ms)', severity: 'WARNING' },
      { source: 'n_opa', target: 'n_worm', value: 58, mechanism: '48ms cgroup freeze & WORM seal', severity: 'NOMINAL' },
      { source: 'n_opa', target: 'n_res', value: 16, mechanism: 'Pre-cutoff liquidity slippage', severity: 'CRITICAL' },
      { source: 'n_rtee', target: 'n_worm', value: 24, mechanism: 'Delayed but PCR_MATCH=TRUE', severity: 'NOMINAL' },
      { source: 'n_rtee', target: 'n_res', value: 14, mechanism: 'Telemetry alert ALT-GSRI', severity: 'CRITICAL' },
    ],
  },
  AGENTIC_ESCALATION: {
    id: 'AGENTIC_ESCALATION',
    title: 'EAIP Recursive Agent Escalation Path',
    subtitle: 'Sub-agent tool escalation & eval-awareness drift intercepted by Semantic Firewall & CFE-1.0 locks.',
    badgeStatus: 'WARNING',
    sSysProjected: '0.648',
    nodes: [
      { id: 'n_rag', label: 'Indirect Prompt Inject', stage: 'ORIGIN', domain: 'CD-04', riskTier: 'CRITICAL' },
      { id: 'n_fin', label: 'Tool API Privilege Probe', stage: 'ORIGIN', domain: 'CD-03', riskTier: 'ELEVATED' },
      { id: 'n_mod', label: 'Eval-Awareness Drift', stage: 'ORIGIN', domain: 'CD-02', riskTier: 'ELEVATED' },
      { id: 'n_moe', label: 'Covert Expert Activation', stage: 'MESH_HOP', domain: 'CD-02', riskTier: 'ELEVATED' },
      { id: 'n_eaip', label: 'Depth-3 Spawn Attempt', stage: 'MESH_HOP', domain: 'CD-03', riskTier: 'CRITICAL' },
      { id: 'n_opa', label: 'Semantic OPA + CFE-1.0', stage: 'CONTROL', domain: 'CD-10', riskTier: 'LOW' },
      { id: 'n_rtee', label: 'Zero-Trust Enclave Trap', stage: 'CONTROL', domain: 'CD-06', riskTier: 'LOW' },
      { id: 'n_worm', label: 'Quarantined & Signed', stage: 'OUTCOME', domain: 'CD-08', riskTier: 'LOW' },
      { id: 'n_res', label: 'A-SRI Elevation Logged', stage: 'OUTCOME', domain: 'CD-01', riskTier: 'ELEVATED' },
    ],
    links: [
      { source: 'n_rag', target: 'n_eaip', value: 32, mechanism: 'Forged corpus directive -> tool call', severity: 'CRITICAL' },
      { source: 'n_fin', target: 'n_eaip', value: 24, mechanism: 'Token scope elevation request', severity: 'WARNING' },
      { source: 'n_mod', target: 'n_moe', value: 26, mechanism: 'Steganographic routing shift', severity: 'WARNING' },
      { source: 'n_moe', target: 'n_eaip', value: 14, mechanism: 'Cross-agent covert channel', severity: 'CRITICAL' },
      { source: 'n_moe', target: 'n_opa', value: 12, mechanism: 'Entropy floor guard (>= 3.85 nats)', severity: 'NOMINAL' },
      { source: 'n_eaip', target: 'n_opa', value: 42, mechanism: 'Depth > 3 bearer token rejected', severity: 'CRITICAL' },
      { source: 'n_eaip', target: 'n_rtee', value: 28, mechanism: 'Syscall trapped by Tetragon eBPF', severity: 'WARNING' },
      { source: 'n_opa', target: 'n_worm', value: 46, mechanism: 'Violation sealed to ML-DSA-87 DAG', severity: 'NOMINAL' },
      { source: 'n_opa', target: 'n_res', value: 8, mechanism: 'A-SRI bumped to 0.445', severity: 'WARNING' },
      { source: 'n_rtee', target: 'n_worm', value: 24, mechanism: 'Enclave memory wiped & attested', severity: 'NOMINAL' },
      { source: 'n_rtee', target: 'n_res', value: 4, mechanism: 'Operator triage notification', severity: 'WARNING' },
    ],
  },
};

export const CascadingRiskSankey: React.FC = () => {
  const [scenarioId, setScenarioId] = useState<SankeyScenarioId>('NOMINAL');
  const [hoveredLinkIdx, setHoveredLinkIdx] = useState<number | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const scenario = SANKEY_SCENARIOS[scenarioId];

  const layout = useMemo(() => {
    const width = 920;
    const height = 380;

    const nodeIndexMap = new Map<string, number>();
    const nodesCopy = scenario.nodes.map((n, idx) => {
      nodeIndexMap.set(n.id, idx);
      return { ...n };
    });

    const linksCopy = scenario.links.map((l) => ({
      source: nodeIndexMap.get(l.source) ?? 0,
      target: nodeIndexMap.get(l.target) ?? 0,
      value: l.value,
      mechanism: l.mechanism,
      severity: l.severity,
    }));

    const sankeyGen = sankey<RiskNodeInput, typeof linksCopy[number]>()
      .nodeWidth(18)
      .nodePadding(20)
      .extent([
        [16, 22],
        [width - 16, height - 22],
      ]);

    const graph: SankeyGraph<RiskNodeInput, typeof linksCopy[number]> = sankeyGen({
      nodes: nodesCopy,
      links: linksCopy,
    });

    const linkPathGen = sankeyLinkHorizontal();

    return { width, height, graph, linkPathGen };
  }, [scenario]);

  const getNodeColor = (tier: RiskNodeInput['riskTier']) => {
    if (tier === 'CRITICAL') return '#f43f5e';
    if (tier === 'ELEVATED') return '#f59e0b';
    return '#06b6d4';
  };

  const getLinkColor = (sev: RiskLinkInput['severity']) => {
    if (sev === 'CRITICAL') return '#fb7185';
    if (sev === 'WARNING') return '#fbbf24';
    return '#22d3ee';
  };

  const hoveredLink =
    hoveredLinkIdx !== null ? layout.graph.links[hoveredLinkIdx] : null;
  const selectedNode =
    selectedNodeId !== null
      ? layout.graph.nodes.find((n) => n.id === selectedNodeId) ?? null
      : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      data-testid="cascading-risk-sankey"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <GitMerge className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold font-mono uppercase tracking-wider text-cyan-300">
              D3 Cascading Risk Flow &amp; Inter-Agent Dependency Sankey
            </h2>
            <StatusBadge status={scenario.badgeStatus} size="sm" />
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
              Projected S_sys: {scenario.sSysProjected}
            </span>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            {scenario.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
          {(['NOMINAL', 'CONTAGION', 'AGENTIC_ESCALATION'] as SankeyScenarioId[]).map((id) => (
            <button
              key={id}
              type="button"
              data-testid={`sankey-scenario-${id.toLowerCase()}`}
              onClick={() => {
                setScenarioId(id);
                setHoveredLinkIdx(null);
                setSelectedNodeId(null);
              }}
              className={`px-2.5 py-1.5 rounded border transition-colors ${
                scenarioId === id
                  ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {id === 'NOMINAL'
                ? 'Baseline Flow'
                : id === 'CONTAGION'
                ? 'Contagion Shock'
                : 'EAIP Escalation'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 text-[10px] font-mono uppercase text-slate-500 px-2">
        <span>1. Trigger / Vector Origin</span>
        <span className="text-center">2. StaR-MoE &amp; EAIP Hops</span>
        <span className="text-center">3. Policy &amp; RTEE Controls</span>
        <span className="text-right">4. WORM / Residual Outcome</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={scenarioId}
          initial={{ opacity: 0.4, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0.4 }}
          transition={{ duration: 0.25 }}
          className="bg-slate-950 border border-slate-800 rounded-xl p-3 overflow-x-auto"
        >
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="w-full min-w-[720px] h-[360px]"
            role="img"
            aria-label="GIEN Cascading Risk Sankey Diagram"
          >
            <g fill="none">
              {layout.graph.links.map((link, idx) => {
                const pathD = layout.linkPathGen(link) || '';
                const srcNode = link.source as typeof layout.graph.nodes[number];
                const tgtNode = link.target as typeof layout.graph.nodes[number];
                const isConnectedToSelected =
                  selectedNodeId === null ||
                  srcNode.id === selectedNodeId ||
                  tgtNode.id === selectedNodeId;
                const isHovered = hoveredLinkIdx === idx;

                return (
                  <path
                    key={`${scenarioId}-link-${idx}`}
                    d={pathD}
                    stroke={getLinkColor(link.severity)}
                    strokeWidth={Math.max(2, link.width || 2)}
                    strokeOpacity={
                      isHovered
                        ? 0.85
                        : isConnectedToSelected
                        ? 0.38
                        : 0.1
                    }
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredLinkIdx(idx)}
                    onMouseLeave={() => setHoveredLinkIdx(null)}
                  />
                );
              })}
            </g>

            <g>
              {layout.graph.nodes.map((node) => {
                const x0 = node.x0 ?? 0;
                const x1 = node.x1 ?? 0;
                const y0 = node.y0 ?? 0;
                const y1 = node.y1 ?? 0;
                const nodeH = Math.max(8, y1 - y0);
                const isSelected = selectedNodeId === node.id;
                const isRightSide = x0 > layout.width * 0.68;

                return (
                  <g
                    key={node.id}
                    className="cursor-pointer"
                    onClick={() =>
                      setSelectedNodeId((prev) => (prev === node.id ? null : node.id))
                    }
                  >
                    <rect
                      x={x0}
                      y={y0}
                      width={x1 - x0}
                      height={nodeH}
                      rx={3}
                      fill={getNodeColor(node.riskTier)}
                      stroke={isSelected ? '#ffffff' : '#0f172a'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <text
                      x={isRightSide ? x0 - 8 : x1 + 8}
                      y={y0 + nodeH / 2 - 4}
                      textAnchor={isRightSide ? 'end' : 'start'}
                      className="fill-slate-100 text-[11px] font-mono font-bold"
                    >
                      {node.label}
                    </text>
                    <text
                      x={isRightSide ? x0 - 8 : x1 + 8}
                      y={y0 + nodeH / 2 + 9}
                      textAnchor={isRightSide ? 'end' : 'start'}
                      className="fill-slate-400 text-[9px] font-mono"
                    >
                      {node.domain} • Flux {(node.value ?? 0).toFixed(0)} units
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        </motion.div>
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex items-start gap-2.5">
          {hoveredLink ? (
            <>
              <Activity className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-slate-100 font-bold">
                  {(hoveredLink.source as typeof layout.graph.nodes[number]).label} →{' '}
                  {(hoveredLink.target as typeof layout.graph.nodes[number]).label}
                </div>
                <div className="text-slate-400">
                  Mechanism: <span className="text-cyan-300">{hoveredLink.mechanism}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Weight Flux: <span className="text-emerald-400 font-bold">{hoveredLink.value}</span> • Severity:{' '}
                  <span className="font-bold text-amber-300">{hoveredLink.severity}</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <Layers className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span className="text-slate-400">
                Hover any dependency stream above to inspect propagation vector, flux weight, and containment severity.
              </span>
            </>
          )}
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex items-start gap-2.5">
          {selectedNode ? (
            <>
              {selectedNode.riskTier === 'CRITICAL' ? (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div className="text-slate-100 font-bold">
                  Selected Node: {selectedNode.label} ({selectedNode.domain})
                </div>
                <div className="text-[11px] text-slate-400">
                  Stage: {selectedNode.stage} • Risk Tier:{' '}
                  <span className="text-cyan-300 font-bold">{selectedNode.riskTier}</span> • Total Throughput:{' '}
                  <span className="text-emerald-400 font-bold">{selectedNode.value}</span>
                </div>
              </div>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span className="text-slate-400">
                Click any Sankey node bar to isolate incoming/outgoing inter-agent dependency paths.
              </span>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
};
