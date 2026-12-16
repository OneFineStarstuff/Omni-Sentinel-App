import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, FileText, Activity, Server, Clock, AlertCircle, Layers, UploadCloud, Play, CheckCircle, ArrowRight } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useKillSwitchManager } from '../hooks/useKillSwitchManager';
import { useIndexedDB } from '../hooks/useIndexedDB';
import { D3BiasHeatmap } from '../components/ui/D3BiasHeatmap';
import { VectorDatabaseHealthMonitor } from '../components/rag/VectorDatabaseHealthMonitor';
import { D3NodeRetrievalHeatmap } from '../components/rag/D3NodeRetrievalHeatmap';
import { RAGSourceHealth } from '../components/rag/RAGSourceHealth';
import { RAGHealthScoreDashboardWidget } from '../components/rag/RAGHealthScoreDashboardWidget';
import { RAGDataAudit } from '../components/rag/RAGDataAudit';
import { RAGStressTest } from '../components/rag/RAGStressTest';
import { RAGAdversarialAttackSimulator } from '../components/rag/RAGAdversarialAttackSimulator';
import { D3AdversarialThreatHeatmap } from '../components/rag/D3AdversarialThreatHeatmap';
import { RAGHealthMonitor } from '../components/rag/RAGHealthMonitor';
import { CausalImpactEngine } from '../components/rag/CausalImpactEngine';
import { FairnessHeatmap } from '../components/analytics/FairnessHeatmap';

const modelVarianceData = [
  { model: 'Gemini 1.5 Pro', semanticDrift: '0.012 Δ', hallucination: '0.9%', retrievalPrecision: '98.7%', retrievalSuccessNum: 98.7, latencyMs: 14.2, speed: '142 t/s', status: 'RECOMMENDED' },
  { model: 'Claude 3.5 Sonnet', semanticDrift: '0.018 Δ', hallucination: '1.2%', retrievalPrecision: '97.9%', retrievalSuccessNum: 97.9, latencyMs: 18.6, speed: '118 t/s', status: 'CERTIFIED' },
  { model: 'GPT-4o', semanticDrift: '0.021 Δ', hallucination: '1.4%', retrievalPrecision: '97.2%', retrievalSuccessNum: 97.2, latencyMs: 16.9, speed: '124 t/s', status: 'CERTIFIED' },
  { model: 'Llama-3-70B-Inst', semanticDrift: '0.044 Δ', hallucination: '2.6%', retrievalPrecision: '94.8%', retrievalSuccessNum: 94.8, latencyMs: 29.4, speed: '86 t/s', status: 'EVALUATING' },
];

const mockRagData = Array.from({ length: 24 }).map((_, i) => ({
  time: `${i}:00`,
  accuracy: 98 - Math.random() * 5,
  hallucination_prob: Math.random() * 2 + (i === 15 ? 10 : 0) // Spike at 15:00
}));

// Generate mock data for bias heatmap
const clusters = ["Gender", "Race/Ethnicity", "Age", "Socioecon", "Geographic"];
const paths = ["Vector Retrieval", "Context Synthesis", "LLM Inference", "Output Filter"];
const heatmapData: any[] = [];
paths.forEach(p => {
  clusters.forEach(c => {
    heatmapData.push({
      path: p,
      cluster: c,
      value: Math.floor(Math.random() * 40 + (p === "LLM Inference" && c === "Geographic" ? 50 : 0)) // Spike for a specific path
    });
  });
});

export const RAGGovernanceDashboard = () => {
  const navigate = useNavigate();
  const { isBreach } = useKillSwitchManager();
  const [template, setTemplate, isLoaded] = useIndexedDB('rag_prompt_template_draft', 'SYSTEM: You are an Omni-Sentinel AI Agent.\n\nContext:\n{{CONTEXT}}\n\nUser Query:\n{{USER_QUERY}}\n\nGuidelines:\n1. Adhere to EAIP constraints.\n2. Do not hallucinate.');
  const [repoLatency, setRepoLatency] = useState(42);
  const [vectorHealth, setVectorHealth] = useState(99.9);
  const [isExecutingBatch, setIsExecutingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [csvFileName, setCsvFileName] = useState<string | null>('compliance_prompts_q3.csv');
  const [batchCompleted, setBatchCompleted] = useState(false);

  useEffect(() => {
     const intv = setInterval(() => {
        setRepoLatency(prev => Math.max(10, prev + (Math.random() - 0.5) * 15));
        setVectorHealth(prev => Math.min(100, Math.max(90, prev + (Math.random() - 0.5) * 0.2)));
     }, 2000);
     return () => clearInterval(intv);
  }, []);
  
  const exportHeatmapCSV = () => {
    const headers = ["Cluster", "Path", "Bias Score"];
    const csvContent = [
      headers.join(","),
      ...heatmapData.map(row => `${row.cluster},${row.path},${row.value}`)
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'OmniSentinel-Fairness-Bias-Telemetry.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const runBatchExecution = () => {
    setIsExecutingBatch(true);
    setBatchProgress(10);
    setBatchCompleted(false);
    const interval = setInterval(() => {
      setBatchProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsExecutingBatch(false);
          setBatchCompleted(true);
          return 100;
        }
        return prev + 25;
      });
    }, 350);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
          <Database className="text-cyan-400" />
          HIGH-ASSURANCE RAG GOVERNANCE
        </h1>
        <button
          onClick={() => navigate('/rag-data-sources')}
          className="bg-cyan-950/60 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-3 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition-colors"
        >
          <Server className="w-3.5 h-3.5 text-cyan-400" />
          MANAGE VECTOR DATA SOURCES
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className={`bg-slate-900 border p-6 rounded-xl ${isBreach ? 'border-red-500' : 'border-slate-800'}`}>
          <h2 className="text-slate-400 font-mono text-xs mb-2">VECTOR DB HEALTH</h2>
          <div className="text-3xl font-mono text-slate-100 mb-2">NOMINAL</div>
          <StatusBadge status="GREEN" />
          <div className="text-sm text-slate-500 mt-4 font-mono">QPS: 12,450 | Latency: 12ms</div>
        </div>
        <div className={`bg-slate-900 border p-6 rounded-xl ${isBreach ? 'border-red-500' : 'border-slate-800'}`}>
          <h2 className="text-slate-400 font-mono text-xs mb-2">RETRIEVAL ACCURACY</h2>
          <div className="text-3xl font-mono text-slate-100 mb-2">97.2%</div>
          <StatusBadge status="GREEN" />
          <div className="text-sm text-slate-500 mt-4 font-mono">Semantic Match Threshold: 0.88</div>
        </div>
        <div className={`bg-slate-900 border p-6 rounded-xl ${isBreach ? 'border-red-500 animate-pulse' : 'border-slate-800 glow-cyan'}`}>
          <h2 className="text-slate-400 font-mono text-xs mb-2">HALLUCINATION PROBABILITY</h2>
          <div className="text-3xl font-mono text-slate-100 mb-2">1.8%</div>
          <StatusBadge status="AMBER" />
          <div className="text-sm text-slate-500 mt-4 font-mono">Monitored via Cross-Encoders</div>
        </div>
      </div>

      {/* Diagnostics Panel */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
         <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-6 flex items-center gap-2">
            <Server className="w-4 h-4" /> Infrastructure Diagnostics
         </h2>
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
               <div className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1 mb-2"><Clock className="w-3 h-3" /> External Repo Latency</div>
               <div className={`text-2xl font-mono ${repoLatency > 100 ? 'text-amber-500' : 'text-emerald-400'}`}>
                 {repoLatency.toFixed(0)} ms
               </div>
               <div className="text-[10px] text-slate-500 mt-1">S3 / Azure Blob Sync</div>
            </div>
            <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
               <div className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1 mb-2"><Database className="w-3 h-3" /> Vector Store Health</div>
               <div className="text-2xl font-mono text-emerald-400">
                 {vectorHealth.toFixed(2)}%
               </div>
               <div className="text-[10px] text-slate-500 mt-1">Pinecone / Milvus Cluster</div>
            </div>
            <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
               <div className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1 mb-2"><AlertCircle className="w-3 h-3" /> Model Variance</div>
               <div className="text-2xl font-mono text-cyan-400">
                 ±0.04%
               </div>
               <div className="text-[10px] text-slate-500 mt-1">Cross-model embedding drift</div>
            </div>
            <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
               <div className="text-[10px] uppercase font-mono text-slate-500 flex items-center gap-1 mb-2"><Activity className="w-3 h-3" /> Tokenizer Load</div>
               <div className="text-2xl font-mono text-slate-200">
                 42.1K
               </div>
               <div className="text-[10px] text-slate-500 mt-1">Tokens/sec processing</div>
            </div>
         </div>
      </div>

      {/* Real-Time High-Assurance RAG Health & Precision Monitor */}
      <RAGHealthMonitor />

      {/* Causal Impact Engine: Regulatory Policy Changes to RAG Provenance */}
      <CausalImpactEngine />

      {/* RAG Source Health: Real-Time Connectivity, Latency & Ingestion Status (Recharts) */}
      <RAGHealthScoreDashboardWidget />

      <RAGSourceHealth />

      {/* RAG Data Provenance, Lineage & Cryptographic Integrity Audit */}
      <RAGDataAudit />

      {/* RAG High-Load Stress Testing & Hallucination Simulation Harness */}
      <RAGStressTest />

      {/* RAG Adversarial Attack, Prompt Injection & Data Leakage Simulator */}
      <RAGAdversarialAttackSimulator />

      {/* D3-based Adversarial Threat Heatmap (MITRE ATLAS Framework Mapping) */}
      <D3AdversarialThreatHeatmap />

      {/* Real-time Vector Database Health Monitor */}
      <VectorDatabaseHealthMonitor />

      {/* D3.js Interactive Node Retrieval Heatmap */}
      <D3NodeRetrievalHeatmap />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl flex flex-col min-h-[24rem]">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-cyan-400 uppercase tracking-widest text-xs flex items-center gap-2">
              <FileText className="w-4 h-4" /> Prompt Template Editor (IndexedDB Draft)
            </h2>
            <div className="flex items-center gap-4 text-[10px] font-mono text-slate-400">
               <label className="flex items-center gap-1">
                 Temp: <input type="number" step="0.1" defaultValue={0.2} className="w-12 bg-slate-800 border border-slate-700 px-1 py-0.5 rounded text-cyan-400" />
               </label>
               <label className="flex items-center gap-1">
                 Top-P: <input type="number" step="0.05" defaultValue={0.95} className="w-12 bg-slate-800 border border-slate-700 px-1 py-0.5 rounded text-cyan-400" />
               </label>
               <label className="flex items-center gap-1">
                 Top-K: <input type="number" step="1" defaultValue={40} className="w-12 bg-slate-800 border border-slate-700 px-1 py-0.5 rounded text-cyan-400" />
               </label>
            </div>
          </div>
          {isLoaded ? (
            <textarea
              className="flex-1 w-full bg-slate-950 border border-slate-700 rounded text-slate-300 font-mono text-sm p-4 focus:outline-none focus:border-cyan-500 transition-colors resize-none"
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              placeholder="Enter RAG system prompt..."
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-500 font-mono">Loading from IndexedDB...</div>
          )}
          <div className="mt-3 flex justify-between items-center text-xs font-mono text-slate-500">
             <span>Variables: {'{{CONTEXT}}'}, {'{{USER_QUERY}}'}</span>
             <span className="text-emerald-500">Auto-saved to IndexedDB</span>
          </div>
        </div>
              
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl h-96">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-6">Retrieval Accuracy vs Hallucination Prob (24h)</h2>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={mockRagData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
              <defs>
                <linearGradient id="colorAccuracy" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#22d3ee" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorHallucination" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#64748b" fontSize={12} fontFamily="monospace" />
              <YAxis stroke="#64748b" fontSize={12} fontFamily="monospace" />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} itemStyle={{ fontFamily: 'monospace' }} />
              <Area type="monotone" dataKey="accuracy" stroke="#22d3ee" fillOpacity={1} fill="url(#colorAccuracy)" />
              <Area type="monotone" dataKey="hallucination_prob" stroke="#ef4444" fillOpacity={1} fill="url(#colorHallucination)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs flex items-center gap-2">
             <Activity className="w-4 h-4" /> D3 Fairness Telemetry: Bias Cluster Map
          </h2>
          <button onClick={exportHeatmapCSV} className="bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-900/50 px-3 py-1.5 rounded text-xs font-mono transition-colors">
            EXPORT CSV
          </button>
        </div>
        <div className="text-slate-400 text-sm mb-4 font-mono">
           Visualizing potential bias density across AI model inference paths. Warmer colors indicate higher deviations in zero-shot fairness telemetry benchmarks.
        </div>
        <D3BiasHeatmap data={heatmapData} height={350} />
      </div>

      {/* Comprehensive Demographic Cohort Fairness & Bias Heatmap (EEOC 4/5ths & Disparate Impact) */}
      <FairnessHeatmap />

      {/* Model Variance & Cross-LLM Semantic Drift Evaluation Cards (Replaces Static Table) */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
        <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
          <Layers className="w-4 h-4" /> Foundation Model Retrieval Fidelity &amp; Latency Telemetry
        </h2>
        <p className="text-slate-400 text-sm font-mono mb-4">
          Comparative evaluation of target Foundation Models against constitutional invariants and RAG context retrieval precision.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
          {modelVarianceData.map((row, i) => (
            <div
              key={i}
              className="bg-slate-950 border border-slate-800 hover:border-cyan-700/70 rounded-xl p-4 space-y-3 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-bold text-slate-100 text-sm">{row.model}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] ${
                    row.status === 'RECOMMENDED'
                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/40'
                      : row.status === 'CERTIFIED'
                      ? 'bg-cyan-950/80 text-cyan-400 border border-cyan-800/40'
                      : 'bg-amber-950/80 text-amber-400 border border-amber-800/40'
                  }`}
                >
                  {row.status}
                </span>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                <div className="flex justify-between">
                  <span className="text-slate-500">Retrieval Success:</span>
                  <span className="text-emerald-400 font-bold">{row.retrievalPrecision}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Node Latency:</span>
                  <span className="text-cyan-300 font-bold">{row.latencyMs} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Semantic Drift:</span>
                  <span className="text-cyan-400">{row.semanticDrift}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Hallucination:</span>
                  <span className="text-amber-400">{row.hallucination}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Throughput:</span>
                  <span className="text-slate-300">{row.speed}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Batch Prompt Execution & Token Budget Breakdown */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h2 className="text-cyan-400 uppercase tracking-widest text-xs flex items-center gap-2">
              <UploadCloud className="w-4 h-4" /> Batch Execution & Token Budget Optimizer
            </h2>
            <p className="text-slate-400 text-xs font-mono mt-1">
              Simulate prompt variations across uploaded CSV benchmark datasets and optimize per-section token allocation.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-400 px-3 py-1 bg-slate-950 border border-slate-800 rounded">
              File: {csvFileName}
            </span>
            <button
              onClick={runBatchExecution}
              disabled={isExecutingBatch}
              className="bg-cyan-900/40 hover:bg-cyan-900/70 border border-cyan-700 text-cyan-300 px-4 py-2 rounded text-xs font-mono transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {isExecutingBatch ? `RUNNING BATCH (${batchProgress}%)...` : 'RUN BATCH TEST'}
            </button>
          </div>
        </div>

        {isExecutingBatch && (
          <div className="mb-6 space-y-2">
            <div className="flex justify-between text-xs font-mono text-slate-400">
              <span>Executing prompt variations across 500 test cases...</span>
              <span>{batchProgress}%</span>
            </div>
            <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
              <div 
                className="bg-cyan-500 h-full transition-all duration-300"
                style={{ width: `${batchProgress}%` }}
              />
            </div>
          </div>
        )}

        {batchCompleted && (
          <div className="mb-6 p-4 rounded-lg bg-emerald-950/20 border border-emerald-800/40 flex items-center gap-3 text-emerald-400 text-xs font-mono">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Batch execution complete: 500/500 test queries passed EAIP boundary invariants. Average latency: 38ms.</span>
          </div>
        )}

        {/* Visual Token Usage Breakdown across Prompt Sections */}
        <div className="space-y-3">
          <div className="flex justify-between items-center text-xs font-mono text-slate-400">
            <span>Prompt Token Allocation Analysis (Estimated 1,840 Total Tokens)</span>
            <span className="text-emerald-400">Optimal (Within 2K Window)</span>
          </div>

          <div className="h-6 w-full flex rounded overflow-hidden text-[10px] font-mono font-semibold text-slate-950 border border-slate-700">
            <div style={{ width: '22%' }} className="bg-cyan-400 flex items-center justify-center" title="System Prompt: 405 tokens (22%)">
              System (22%)
            </div>
            <div style={{ width: '58%' }} className="bg-emerald-400 flex items-center justify-center" title="Retrieved Context Chunks: 1,067 tokens (58%)">
              Context Chunks (58%)
            </div>
            <div style={{ width: '20%' }} className="bg-amber-400 flex items-center justify-center" title="User Query & Invariant Rules: 368 tokens (20%)">
              Query (20%)
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[11px] font-mono text-slate-400 pt-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
              <span>System Prompt: ~405 tokens</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
              <span>Retrieved Context Chunks: ~1,067 tokens</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
              <span>User Query & Filters: ~368 tokens</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
