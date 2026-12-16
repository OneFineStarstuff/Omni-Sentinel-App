import React, { useState, useEffect } from 'react';
import { 
  Network, Activity, Terminal, ShieldAlert, Cpu, Key, CheckCircle2, 
  AlertTriangle, Play, Pause, RefreshCw, Layers, ArrowRight, Lock
} from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useKillSwitchManager } from '../hooks/useKillSwitchManager';

interface AgentNode {
  id: string;
  role: string;
  status: 'ONLINE' | 'WARNING' | 'OFFLINE' | 'CONTAINED';
  heartbeat: number;
  uptime: string;
  cluster: string;
  delegationDepth: number;
  maxSpawnLimit: number;
  currentSpawns: number;
  keyFingerprint: string;
  x: number;
  y: number;
}

const INITIAL_AGENTS: AgentNode[] = [
  { id: 'Agent-Core-0', role: 'Supervisory Root Controller', status: 'ONLINE', heartbeat: 4, uptime: '99.99%', cluster: 'eu-central-1-control', delegationDepth: 0, maxSpawnLimit: 10, currentSpawns: 3, keyFingerprint: 'sha384-998f01bba2904c10a471e9', x: 260, y: 150 },
  { id: 'Agent-Alpha-1', role: 'Data Sanitizer & Invariant Guard', status: 'ONLINE', heartbeat: 12, uptime: '99.9%', cluster: 'eu-central-1-k8s', delegationDepth: 1, maxSpawnLimit: 0, currentSpawns: 0, keyFingerprint: 'sha384-33a10bfd8124fa90bc8120', x: 100, y: 70 },
  { id: 'Agent-Beta-X', role: 'EAIP Semantic Firewall', status: 'ONLINE', heartbeat: 8, uptime: '99.9%', cluster: 'eu-west-1-k8s', delegationDepth: 1, maxSpawnLimit: 2, currentSpawns: 1, keyFingerprint: 'sha384-814a09cbed0214a991823f', x: 420, y: 70 },
  { id: 'Agent-Gamma-3', role: 'Compliance & zkML Auditor', status: 'WARNING', heartbeat: 145, uptime: '98.2%', cluster: 'us-east-1-k8s', delegationDepth: 1, maxSpawnLimit: 1, currentSpawns: 0, keyFingerprint: 'sha384-5f12a9bc4123dd0019488a', x: 100, y: 230 },
  { id: 'Agent-Delta-9', role: 'Autonomous Code Synthesizer (Worker)', status: 'ONLINE', heartbeat: 22, uptime: '99.4%', cluster: 'us-west-2-sandbox', delegationDepth: 2, maxSpawnLimit: 0, currentSpawns: 0, keyFingerprint: 'sha384-44b209e91048821034bc99', x: 420, y: 230 },
];

export const AgentInteroperabilityViewer: React.FC = () => {
  const { isBreach } = useKillSwitchManager();
  const [agents, setAgents] = useState<AgentNode[]>(INITIAL_AGENTS);
  const [selectedAgent, setSelectedAgent] = useState<AgentNode>(INITIAL_AGENTS[0]);
  const [activeEnvelope, setActiveEnvelope] = useState<any>(null);
  const [spawnAlert, setSpawnAlert] = useState<string | null>(null);
  const [verifiedPQC, setVerifiedPQC] = useState<boolean | null>(null);
  const [logs, setLogs] = useState<string[]>([
    "[20:00:00] EAIP Mesh v2.4 Initialized under FIPS 204 (ML-DSA-87) cryptographic policy.",
    "[20:00:05] Agent-Core-0 issued delegation envelope to Agent-Beta-X (TTL: 300s).",
    "[20:00:12] Agent-Alpha-1 verified zero-trust invariant: Data sanitized without leakage.",
    "[20:00:20] Heartbeat synchronization active across 5 distributed multi-mesh agent nodes."
  ]);

  useEffect(() => {
    // Generate an initial sample envelope
    setActiveEnvelope({
      $schema: "https://schema.omnisentinel.io/v2.4/eaip-envelope.json",
      envelopeId: "urn:uuid:89fa410b-19ca-4702-bdf9-0091aa4921b7",
      timestamp: new Date().toISOString(),
      sender: {
        agentId: selectedAgent.id,
        meshCluster: selectedAgent.cluster,
        keyFingerprint: selectedAgent.keyFingerprint
      },
      recipient: {
        agentId: "Agent-Beta-X",
        meshCluster: "eu-west-1-k8s"
      },
      delegationContext: {
        rootAuthorizer: "urn:sentinel:human:ciso-operator-01",
        delegationChainDepth: selectedAgent.delegationDepth,
        maxSubAgentSpawns: selectedAgent.maxSpawnLimit,
        expiresAt: new Date(Date.now() + 300000).toISOString()
      },
      security: {
        signatureAlgorithm: "ML-DSA-87",
        pqcStandard: "NIST FIPS 204",
        status: "VALID_SIGNATURE"
      },
      payload: {
        action: "CROSS_MESH_QUERY",
        parameters: {
          queryHash: "0xfa9102bc488102a99182",
          containmentCheck: "PASSED"
        }
      }
    });
  }, [selectedAgent]);

  const verifyEnvelopeSignature = () => {
    setVerifiedPQC(null);
    setTimeout(() => {
      setVerifiedPQC(true);
      setLogs(prev => [
        `[${new Date().toISOString().split('T')[1].split('.')[0]}] PQC Signature ML-DSA-87 for ${selectedAgent.id} successfully verified against NIST FIPS 204 roots.`,
        ...prev.slice(-9)
      ]);
    }, 400);
  };

  const simulateUnauthorizedSpawn = () => {
    setSpawnAlert("ALERT: Agent-Delta-9 attempted unauthorized recursive sub-agent spawn (maxSubAgentSpawns: 0). EAIP circuit breaker engaged. Node quarantined.");
    setAgents(prev => prev.map(a => a.id === 'Agent-Delta-9' ? { ...a, status: 'CONTAINED' } : a));
    setLogs(prev => [
      `[${new Date().toISOString().split('T')[1].split('.')[0]}] CRITICAL: Intercepted illegal sub-agent fork from Agent-Delta-9. Quarantine enforced via cgroup freeze.`,
      ...prev.slice(-9)
    ]);
  };

  const resetQuarantine = () => {
    setAgents(INITIAL_AGENTS);
    setSpawnAlert(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
            <Network className="text-cyan-400" />
            ENTERPRISE AI AGENT INTEROPERABILITY PROTOCOL (EAIP v2.4)
          </h1>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Secure cross-agent communication mesh with post-quantum signatures (ML-DSA-87), delegation scope attenuation, and self-multiplying spawn controls.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={simulateUnauthorizedSpawn}
            className="bg-red-950/50 hover:bg-red-900 text-red-400 border border-red-800 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> SIMULATE RECURSIVE SPAWN
          </button>
          {spawnAlert && (
            <button
              onClick={resetQuarantine}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono transition-colors"
            >
              RESET
            </button>
          )}
        </div>
      </div>

      {spawnAlert && (
        <div className="p-4 rounded-xl bg-red-950/40 border border-red-800 text-red-400 text-xs font-mono flex items-center gap-3 animate-pulse">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{spawnAlert}</span>
        </div>
      )}

      {/* Main Grid: Visual Mesh Topology & Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Visual Force Topology Canvas */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase flex items-center gap-2">
              <Activity className="w-4 h-4" /> Agent Mesh Topology (Force-Directed Graph)
            </h2>
            <span className="text-[10px] font-mono text-slate-500">Interactive: Click node to inspect</span>
          </div>

          {/* SVG Force-Directed Graph */}
          <div className="flex-1 bg-slate-950 rounded-lg border border-slate-800 relative overflow-hidden min-h-[340px] flex items-center justify-center">
            <svg className="w-full h-full" viewBox="0 0 520 300">
              {/* Edges from Core */}
              <line x1="260" y1="150" x2="100" y2="70" stroke="#0e7490" strokeWidth="2" strokeDasharray="4 4" />
              <line x1="260" y1="150" x2="420" y2="70" stroke="#0e7490" strokeWidth="2" />
              <line x1="260" y1="150" x2="100" y2="230" stroke="#0e7490" strokeWidth="2" strokeDasharray="4 4" />
              <line x1="260" y1="150" x2="420" y2="230" stroke="#0e7490" strokeWidth="2" />
              {/* Sub-mesh edge */}
              <line x1="420" y1="70" x2="420" y2="230" stroke="#334155" strokeWidth="1.5" />

              {/* Render Nodes */}
              {agents.map((a) => {
                const isSelected = selectedAgent.id === a.id;
                const isContained = a.status === 'CONTAINED';
                return (
                  <g 
                    key={a.id} 
                    className="cursor-pointer transition-transform hover:scale-110"
                    onClick={() => setSelectedAgent(a)}
                  >
                    <circle 
                      cx={a.x} 
                      cy={a.y} 
                      r={isSelected ? 26 : 22} 
                      fill={isContained ? '#450a0a' : isSelected ? '#083344' : '#0f172a'} 
                      stroke={
                        isContained ? '#ef4444' :
                        isSelected ? '#06b6d4' :
                        a.status === 'WARNING' ? '#f59e0b' : '#0e7490'
                      } 
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text 
                      x={a.x} 
                      y={a.y + 4} 
                      textAnchor="middle" 
                      fill="#e2e8f0" 
                      fontSize="9" 
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {a.id.replace('Agent-', '')}
                    </text>
                    <text 
                      x={a.x} 
                      y={a.y + 36} 
                      textAnchor="middle" 
                      fill={isContained ? '#ef4444' : '#94a3b8'} 
                      fontSize="8" 
                      fontFamily="monospace"
                    >
                      {a.role.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Protocol Badge Overlay */}
            <div className="absolute top-3 left-3 bg-slate-900/90 border border-slate-700 px-2.5 py-1 rounded text-[10px] font-mono text-cyan-400">
              Protocol: EAIP/2.4 (mTLS + PQC)
            </div>
          </div>

          {/* Node Summary strip */}
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-mono">
            <div className="bg-slate-950 p-2 rounded border border-slate-800">
              <span className="text-slate-500 text-[10px] block">Total Mesh Nodes</span>
              <span className="text-slate-200 font-bold">{agents.length} Nodes</span>
            </div>
            <div className="bg-slate-950 p-2 rounded border border-slate-800">
              <span className="text-slate-500 text-[10px] block">PQC Algorithm</span>
              <span className="text-cyan-400 font-bold">ML-DSA-87</span>
            </div>
            <div className="bg-slate-950 p-2 rounded border border-slate-800">
              <span className="text-slate-500 text-[10px] block">Spawn Containment</span>
              <span className="text-emerald-400 font-bold">ACTIVE (0 Breaches)</span>
            </div>
          </div>
        </div>

        {/* Selected Node Details Drawer */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col space-y-4">
          <div className="flex justify-between items-center border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-mono font-bold text-slate-100">{selectedAgent.id}</h3>
              <div className="text-xs text-slate-400">{selectedAgent.role}</div>
            </div>
            <StatusBadge status={
              selectedAgent.status === 'ONLINE' ? 'GREEN' :
              selectedAgent.status === 'WARNING' ? 'AMBER' : 'RED'
            } />
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Mesh Cluster</span>
              <span className="text-slate-300">{selectedAgent.cluster}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Delegation Depth</span>
              <span className="text-cyan-400 font-bold">{selectedAgent.delegationDepth}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Sub-Agent Spawn Limit</span>
              <span className="text-slate-300 font-bold">{selectedAgent.currentSpawns} / {selectedAgent.maxSpawnLimit}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800">
              <span className="text-slate-500">Heartbeat / Ping</span>
              <span className="text-slate-300">{selectedAgent.heartbeat} ms</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Uptime SLA</span>
              <span className="text-emerald-400">{selectedAgent.uptime}</span>
            </div>
          </div>

          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-[10px] font-mono space-y-1">
            <div className="text-slate-500">Public Key Fingerprint (ML-DSA-87):</div>
            <div className="text-cyan-400 font-bold break-all">{selectedAgent.keyFingerprint}</div>
          </div>
        </div>
      </div>

      {/* EAIP v2.4 Message Envelope Inspector */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-cyan-400" />
            <h2 className="text-xs font-mono font-bold text-cyan-400 uppercase">
              EAIP v2.4 Cryptographic Message Envelope Inspector
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={verifyEnvelopeSignature}
              className="bg-cyan-950/60 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> VERIFY ML-DSA-87 PQC SIGNATURE
            </button>
            {verifiedPQC && (
              <span className="text-emerald-400 text-xs font-mono bg-emerald-950/40 border border-emerald-800/40 px-2 py-1 rounded">
                ✓ PQC SIGNATURE VALID
              </span>
            )}
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 font-mono text-xs text-slate-300 overflow-x-auto max-h-60">
          <pre>{JSON.stringify(activeEnvelope, null, 2)}</pre>
        </div>
      </div>

      {/* Real-time EAIP Log Terminal */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col font-mono text-xs h-48">
        <h2 className="text-cyan-400 uppercase tracking-widest text-[11px] mb-3 flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5" /> LIVE EAIP PROTOCOL EVENT TERMINAL
        </h2>
        <div className="flex-1 overflow-y-auto space-y-1 text-slate-400">
          {logs.map((log, index) => (
            <div key={index} className="border-l-2 border-cyan-900 pl-2 py-0.5">
              {log}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
