import os
import json

files = {}

files["web-dashboard/package.json"] = """{
  "name": "omni-sentinel-dashboard",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "lucide-react": "^0.344.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.22.3"
  },
  "devDependencies": {
    "@types/react": "^18.2.66",
    "@types/react-dom": "^18.2.22",
    "@vitejs/plugin-react": "^4.2.1",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.38",
    "tailwindcss": "^3.4.1",
    "typescript": "^5.2.2",
    "vite": "^5.2.0"
  }
}"""

files["web-dashboard/tailwind.config.js"] = """/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: { slate: { 850: '#172033', 900: '#0f172a', 950: '#020617' } }
    },
  },
  plugins: [],
}"""

files["web-dashboard/postcss.config.js"] = """export default { plugins: { tailwindcss: {}, autoprefixer: {} } }"""
files["web-dashboard/vite.config.ts"] = """import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ plugins: [react()] });"""
files["web-dashboard/tsconfig.json"] = """{
  "compilerOptions": {
    "target": "ES2020", "useDefineForClassFields": true, "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext", "skipLibCheck": true, "moduleResolution": "bundler",
    "allowImportingTsExtensions": true, "resolveJsonModule": true, "isolatedModules": true,
    "noEmit": true, "jsx": "react-jsx", "strict": true
  },
  "include": ["src"]
}"""

files["web-dashboard/index.html"] = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Omni-Sentinel Dashboard</title>
  </head>
  <body class="bg-slate-950 text-slate-100">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>"""

files["web-dashboard/src/main.tsx"] = """import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)"""

files["web-dashboard/src/index.css"] = """@tailwind base;
@tailwind components;
@tailwind utilities;

@layer utilities {
  .glow-cyan { box-shadow: 0 0 12px rgba(34, 211, 238, 0.15); }
}"""

files["web-dashboard/src/types/index.ts"] = """export interface Telemetry { s_sys: number; g_sri: number; c_sri: number; a_sri: number; p_sri: number; cgr_i: number; ccr_i: number; delta_prop: number; p_doom_2026: number; p_doom_2035: number; delta_drift: number; delta_oscal: number; }
export interface DomainStatus { id: string; name: string; status: 'NOMINAL' | 'DEGRADED' | 'CRITICAL'; lastVerified: string; history: number[]; }
export interface Action { id: string; priority: 'CRITICAL' | 'HIGH' | 'MEDIUM'; task: string; assignee: string; }
export interface EWI { id: string; message: string; status: 'GREEN' | 'AMBER' | 'RED'; }
"""

files["web-dashboard/src/data/mockData.ts"] = """import { Telemetry, DomainStatus, Action, EWI } from '../types';

export const telemetry: Telemetry = {
  s_sys: 0.847, g_sri: 0.312, c_sri: 0.289, a_sri: 0.210, p_sri: 0.180, cgr_i: 0.350, ccr_i: 0.110, delta_prop: 0.001,
  p_doom_2026: 0.0023, p_doom_2035: 0.0071, delta_drift: 0.003, delta_oscal: -0.001
};

export const domains: DomainStatus[] = [
  { id: '01', name: 'Constitutional Invariants', status: 'NOMINAL', lastVerified: '2026-09-02T08:55Z', history: [1,2,1,1,2,1,1] },
  { id: '02', name: 'Zero-Trust Attestation', status: 'DEGRADED', lastVerified: '2026-09-02T08:50Z', history: [3,4,5,6,5,4,5] },
  { id: '03', name: 'zkML Proof Pipeline', status: 'NOMINAL', lastVerified: '2026-09-02T08:59Z', history: [1,1,1,2,1,1,1] },
  { id: '04', name: 'PQC Ledger Integrity', status: 'NOMINAL', lastVerified: '2026-09-02T09:00Z', history: [0,0,0,0,0,0,0] },
  { id: '05', name: 'OSCAL Compliance Engine', status: 'NOMINAL', lastVerified: '2026-09-02T08:55Z', history: [1,1,1,1,1,1,1] },
  { id: '06', name: 'Supervisory Digital Twin', status: 'NOMINAL', lastVerified: '2026-09-02T08:30Z', history: [2,2,1,2,2,1,2] },
  { id: '07', name: 'Compute Governance Allocation', status: 'NOMINAL', lastVerified: '2026-09-02T09:00Z', history: [3,3,4,3,3,3,3] },
  { id: '08', name: 'Autonomous Agent Containment', status: 'NOMINAL', lastVerified: '2026-09-02T09:00Z', history: [1,1,1,1,1,1,1] },
  { id: '09', name: 'Vulnerability Remediation', status: 'DEGRADED', lastVerified: '2026-09-02T08:15Z', history: [5,5,5,4,5,4,4] },
  { id: '10', name: 'Guardian Attestation Registry', status: 'NOMINAL', lastVerified: '2026-09-02T08:59Z', history: [1,1,1,1,1,1,1] }
];

export const recommendedActions: Action[] = [
  { id: 'A1', priority: 'CRITICAL', task: 'Escalate GIEN-ZTAI-02 remediation', assignee: 'G-SIFI Security Operations' },
  { id: 'A2', priority: 'HIGH', task: 'Complete RTEE attestation density gap closure before 2026-09-30T23:59Z', assignee: 'Infrastructure' },
  { id: 'A3', priority: 'HIGH', task: 'Submit OSCAL 1.1.2 assessment-results bundle to EU AI Act portal', assignee: 'Compliance' },
  { id: 'A4', priority: 'MEDIUM', task: 'Review DRILL-047 Black-Unicorn-7 replay findings — SDT Panel 15', assignee: 'JST' },
  { id: 'A5', priority: 'MEDIUM', task: 'Confirm Infinity Pillar failover test scheduled for 2026-09-29', assignee: 'Engineering' }
];

export const ewis: EWI[] = [
  { id: 'EWI-001', message: 'RTEE Attestation Density Below Threshold', status: 'AMBER' },
  { id: 'EWI-002', message: 'S_sys Sustained Above 0.800 for >4h', status: 'AMBER' },
  { id: 'EWI-003', message: 'GIEN-ZTAI-02 Remediation Lag', status: 'AMBER' },
  { id: 'EWI-004', message: 'zkML Proving Latency Spike (P99 > 2.1s)', status: 'GREEN' }
];
"""

files["web-dashboard/src/components/ui/Toast.tsx"] = """import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface ToastContextType { showToast: (msg: string) => void; }
const ToastContext = createContext<ToastContextType | null>(null);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div className="fixed bottom-20 right-6 z-50">
          <div className="bg-slate-800 border border-cyan-800 text-cyan-400 px-4 py-2 rounded-lg shadow-lg font-mono text-sm flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse"></span>
            {toast}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast outside ToastProvider');
  return ctx;
};
"""

files["web-dashboard/src/components/ui/StatusBadge.tsx"] = """import React from 'react';
export const StatusBadge = ({ status, text, size = 'md' }: any) => {
  const isGreen = status === 'GREEN' || status === 'NOMINAL' || status === 'PASS';
  const isAmber = status === 'AMBER' || status === 'DEGRADED' || status === 'WARN';
  const bg = isGreen ? 'bg-emerald-900/30' : isAmber ? 'bg-amber-900/30' : 'bg-red-900/30';
  const textCol = isGreen ? 'text-emerald-400' : isAmber ? 'text-amber-400' : 'text-red-400';
  const border = isGreen ? 'border-emerald-800' : isAmber ? 'border-amber-800' : 'border-red-800';
  const pulse = status === 'CRITICAL' || status === 'ELEVATED' || status === 'AMBER';
  const szClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : size === 'lg' ? 'px-4 py-1.5 text-sm' : 'px-2.5 py-1 text-xs';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${bg} ${textCol} ${border} ${szClasses} font-mono font-medium tracking-wide uppercase`}>
      {pulse ? (
        <span className="relative flex h-2 w-2">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isAmber ? 'bg-amber-400' : 'bg-red-400'}`}></span>
          <span className={`relative inline-flex rounded-full h-2 w-2 ${isAmber ? 'bg-amber-500' : 'bg-red-500'}`}></span>
        </span>
      ) : <span className={`h-1.5 w-1.5 rounded-full ${isGreen ? 'bg-emerald-500' : 'bg-red-500'}`}></span>}
      {text || status}
    </span>
  );
};
"""

files["web-dashboard/src/components/ui/CircularGauge.tsx"] = """import React from 'react';
export const CircularGauge = ({ value, color = '#22d3ee' }: { value: number, color?: string }) => {
  const radius = 40;
  const circum = 2 * Math.PI * radius;
  const offset = circum - (value / 100) * circum;
  return (
    <div className="relative flex items-center justify-center">
      <svg className="w-32 h-32 transform -rotate-90">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="#1e293b" strokeWidth="8" />
        <circle cx="64" cy="64" r={radius} fill="none" stroke={color} strokeWidth="8" strokeDasharray={circum} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="text-2xl font-mono font-bold text-slate-100">{value}%</span>
      </div>
    </div>
  );
};
"""

files["web-dashboard/src/components/ui/MiniLineChart.tsx"] = """import React from 'react';
export const MiniLineChart = ({ data, color = '#22d3ee' }: { data: number[], color?: string }) => {
  if (!data || data.length === 0) return null;
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1;
  const points = data.map((val, i) => `${(i / (data.length - 1)) * 80},${24 - ((val - min) / range) * 20 - 2}`).join(' ');
  return (
    <svg width="80" height="24" viewBox="0 0 80 24" className="overflow-visible">
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
"""

files["web-dashboard/src/components/layout/TopBar.tsx"] = """import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
export const TopBar = () => {
  const [time, setTime] = useState('');
  const [countdown, setCountdown] = useState('');
  useEffect(() => {
    const target = new Date('2026-10-01T00:00:00Z').getTime();
    const intv = setInterval(() => {
      const now = new Date();
      setTime(now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
      const diff = target - now.getTime();
      if (diff > 0) {
        const d = Math.floor(diff / (1000 * 60 * 60 * 24));
        const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const m = Math.floor((diff / 1000 / 60) % 60);
        const s = Math.floor((diff / 1000) % 60);
        setCountdown(`${d}d ${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
      } else { setCountdown('ATTESTATION DUE'); }
    }, 1000);
    return () => clearInterval(intv);
  }, []);
  return (
    <div className="h-14 bg-slate-900 border-b border-cyan-900/50 flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-cyan-400 font-bold tracking-widest text-lg"><ShieldAlert className="w-5 h-5" /><span>OMNI-SENTINEL</span></div>
        <div className="h-4 w-px bg-slate-700"></div>
        <div className="text-xs font-mono text-slate-400 uppercase tracking-widest hidden sm:block">PHASE VI-δ → XV | Ω-GAR</div>
      </div>
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2 text-sm font-mono"><span className="text-slate-500 uppercase text-[10px] tracking-wider hidden md:block">Guardian Deadline</span><span className="text-amber-400 font-semibold">{countdown}</span></div>
        <div className="h-4 w-px bg-slate-700"></div>
        <div className="font-mono text-sm text-slate-300 w-48 text-right hidden lg:block">{time}</div>
      </div>
    </div>
  );
};
"""

files["web-dashboard/src/components/layout/Sidebar.tsx"] = """import React from 'react';
import { NavLink } from 'react-router-dom';
import { Shield, Activity, Lock, Key, FileCheck, MonitorPlay, Layers } from 'lucide-react';
const links = [
  { path: '/', label: 'Executive Summary', icon: Shield },
  { path: '/telemetry', label: 'Systemic Risk', icon: Activity },
  { path: '/attestation', label: 'ZK & Attestation', icon: Lock },
  { path: '/pqc', label: 'PQC Ledger', icon: Key },
  { path: '/compliance', label: 'Compliance & Reg', icon: FileCheck },
  { path: '/sdt', label: 'SDT & Drills', icon: MonitorPlay },
  { path: '/stacks', label: 'Governance Stacks', icon: Layers },
];
export const Sidebar = () => (
  <div className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 hidden lg:flex">
    <div className="p-4 flex-1 space-y-1">
      {links.map((link) => (
        <NavLink key={link.path} to={link.path} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-cyan-950/30 text-cyan-400 border border-cyan-900/50 glow-cyan' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}>
          <link.icon className="w-4 h-4" />{link.label}
        </NavLink>
      ))}
    </div>
  </div>
);
"""

files["web-dashboard/src/components/layout/BottomStatusBar.tsx"] = """import React from 'react';
import { telemetry } from '../../data/mockData';
export const BottomStatusBar = () => (
  <div className="h-8 bg-slate-950 border-t border-slate-800 flex items-center px-4 text-xs font-mono text-slate-500 shrink-0 overflow-x-auto whitespace-nowrap">
    <div className="flex items-center gap-6">
      <div className="flex items-center gap-2"><span>S_sys:</span><span className="text-amber-400">{telemetry.s_sys.toFixed(3)}</span></div>
      <div className="flex items-center gap-2"><span>p(doom)_kernel [2026–2035]:</span><span className="text-emerald-400">{telemetry.p_doom_2026.toFixed(4)}%</span></div>
      <div className="flex items-center gap-2"><span>Δ_OSCAL:</span><span className="text-emerald-400">{telemetry.delta_oscal > 0 ? '+' : ''}{telemetry.delta_oscal.toFixed(3)}</span></div>
      <div className="h-3 w-px bg-slate-700"></div>
      <div className="flex items-center gap-2"><span>COMPUTE MODE:</span><span className="text-amber-400 bg-amber-900/20 px-1 rounded">ELEVATED (32%)</span></div>
    </div>
    <div className="ml-auto flex items-center gap-2">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
      CONNECTION: WSS // SECURE // PQC-ENCRYPTED
    </div>
  </div>
);
"""

files["web-dashboard/src/components/layout/Layout.tsx"] = """import React from 'react';
import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { Sidebar } from './Sidebar';
import { BottomStatusBar } from './BottomStatusBar';
export const Layout = () => (
  <div className="flex flex-col h-screen overflow-hidden bg-slate-950 text-slate-200 selection:bg-cyan-900/50">
    <TopBar />
    <div className="flex flex-1 overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6 scroll-smooth">
        <div className="max-w-7xl mx-auto pb-8"><Outlet /></div>
      </main>
    </div>
    <BottomStatusBar />
  </div>
);
"""

files["web-dashboard/src/pages/ExecutiveSummary.tsx"] = """import React from 'react';
import { useNavigate } from 'react-router-dom';
import { telemetry, domains, recommendedActions } from '../data/mockData';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CircularGauge } from '../components/ui/CircularGauge';
import { MiniLineChart } from '../components/ui/MiniLineChart';
import { useToast } from '../components/ui/Toast';
import { Activity, Lock, Key, FileCheck, MonitorPlay } from 'lucide-react';

const KPICard = ({ label, value, status, suffix = '' }: any) => (
  <div className={`bg-slate-900 border border-slate-800 p-4 rounded-xl flex flex-col justify-between ${status === 'AMBER' ? 'glow-cyan' : ''}`}>
    <div className="text-xs font-mono uppercase tracking-widest text-slate-400">{label}</div>
    <div className="mt-2 flex items-end gap-3"><span className="text-2xl font-mono font-medium text-slate-100">{value}{suffix}</span><StatusBadge status={status} size="sm" /></div>
  </div>
);

export const ExecutiveSummary = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3"><Activity className="text-cyan-400" />EXECUTIVE SUMMARY DASHBOARD</h1>
      
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
        <KPICard label="S_sys" value={telemetry.s_sys.toFixed(3)} status="AMBER" />
        <KPICard label="G-SRI" value={telemetry.g_sri.toFixed(3)} status="GREEN" />
        <KPICard label="C-SRI" value={telemetry.c_sri.toFixed(3)} status="GREEN" />
        <KPICard label="p(doom) '26" value={telemetry.p_doom_2026.toFixed(4)} suffix="%" status="GREEN" />
        <KPICard label="p(doom) '35" value={telemetry.p_doom_2035.toFixed(4)} suffix="%" status="GREEN" />
        <KPICard label="Δ_drift" value={`+${telemetry.delta_drift.toFixed(3)}`} status="AMBER" />
        <KPICard label="Δ_OSCAL" value={telemetry.delta_oscal.toFixed(3)} status="GREEN" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 relative overflow-hidden">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-1">Guardian Attestation Readiness</h2>
              <div className="text-lg font-semibold font-mono text-slate-200">Dossier: SGR-030-CFE-2026-10-01-XII</div>
            </div>
            <StatusBadge status="AMBER" text="PENDING" />
          </div>
          <div className="flex flex-col md:flex-row gap-8 items-center z-10 relative">
            <CircularGauge value={94.7} color="#fbbf24" />
            <div className="flex-1 space-y-3 font-mono text-sm w-full">
              <CheckItem label="Constitutional Invariants (TLA+ verified)" status="PASS" />
              <CheckItem label="RTEE Attestation Density ≥ 99.5%" status="WARN" detail="98.9% — remediation in progress" />
              <CheckItem label="zkML Pipeline Health" status="PASS" />
              <CheckItem label="PQC Key Rotation Complete" status="PASS" detail="ML-DSA-87, Falcon-1024, SLH-DSA" />
              <CheckItem label="OSCAL 1.1.2 Validation" status="PASS" />
              <CheckItem label="GIEN-ZTAI-02 Remediation" status="WARN" detail="87% complete — ETA 2026-09-28" />
              <CheckItem label="vkFMv2→vkFMv3 Key Rotation" status="PASS" detail="COMPLETE" />
              <CheckItem label="Infinity Pillar Readiness" status="PASS" detail="ONLINE" />
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
            <button onClick={() => navigate('/compliance')} className="bg-cyan-950/50 hover:bg-cyan-900 text-cyan-400 border border-cyan-800 px-4 py-2 rounded font-mono text-sm transition-colors">View Full Dossier</button>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-4">Systemic Risk Trend (24h)</h2>
          <div className="flex-1 relative flex items-center justify-center min-h-[200px]">
            <svg viewBox="0 0 400 200" className="w-full h-full overflow-visible">
              <line x1="0" y1="50" x2="400" y2="50" stroke="#334155" strokeDasharray="4 4" />
              <text x="410" y="54" fill="#64748b" fontSize="10" fontFamily="monospace">ELEVATED 0.75</text>
              <line x1="0" y1="100" x2="400" y2="100" stroke="#334155" strokeDasharray="4 4" />
              <text x="410" y="104" fill="#64748b" fontSize="10" fontFamily="monospace">BASELINE 0.50</text>
              <path d="M0,120 Q50,110 100,130 T200,90 T300,40 T400,35" fill="none" stroke="#22d3ee" strokeWidth="2" />
              <line x1="280" y1="0" x2="280" y2="200" stroke="#fbbf24" strokeDasharray="2 2" />
              <circle cx="280" cy="45" r="4" fill="#fbbf24" />
              <text x="270" y="20" fill="#fbbf24" fontSize="10" fontFamily="monospace" textAnchor="end">DRILL-047 Black-Unicorn-7</text>
            </svg>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-4">GIEN Control Domains Status Grid</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {domains.map(d => (
              <div key={d.id} className="bg-slate-950 border border-slate-800 p-3 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-slate-500 font-mono text-xs">[{d.id}]</span>
                  <span className="text-sm font-medium text-slate-300 truncate">{d.name}</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-16 hidden sm:block"><MiniLineChart data={d.history} color={d.status === 'NOMINAL' ? '#34d399' : '#fbbf24'} /></div>
                  <StatusBadge status={d.status} size="sm" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-4">Recommended Actions (24h)</h2>
          <div className="space-y-3">
            {recommendedActions.map((action, i) => (
              <div key={action.id} className="bg-slate-950 border border-slate-800 p-3 rounded-lg text-sm">
                <div className="flex justify-between items-start mb-2">
                  <StatusBadge status={action.priority} size="sm" />
                  <span className="text-slate-500 text-[10px] font-mono">{action.assignee}</span>
                </div>
                <div className="text-slate-300 mb-3">{i + 1}. {action.task}</div>
                <button onClick={() => showToast(`Action ${action.id} acknowledged.`)} className="text-xs font-mono text-cyan-500 hover:text-cyan-400 border border-cyan-900/50 hover:bg-cyan-950/30 px-2 py-1 rounded w-full transition-colors">ACKNOWLEDGE</button>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      <div className="flex flex-wrap gap-3">
        <QuickLink icon={Activity} label="Systemic Risk Telemetry" to="/telemetry" />
        <QuickLink icon={Lock} label="zkML Pipeline" to="/attestation" />
        <QuickLink icon={Key} label="PQC Ledger" to="/pqc" />
        <QuickLink icon={FileCheck} label="Compliance Mapping" to="/compliance" />
        <QuickLink icon={MonitorPlay} label="Stress Drills" to="/sdt" />
      </div>
    </div>
  );
};

const CheckItem = ({ label, status, detail }: any) => (
  <div className="flex items-start gap-3">
    {status === 'PASS' ? <span className="text-emerald-500 mt-0.5">✅</span> : <span className="text-amber-500 mt-0.5">⚠️</span>}
    <div><div className={status === 'PASS' ? 'text-slate-300' : 'text-amber-200'}>{label}</div>{detail && <div className="text-xs text-slate-500 mt-0.5">{detail}</div>}</div>
  </div>
);

const QuickLink = ({ icon: Icon, label, to }: any) => {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(to)} className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-4 py-2 rounded-lg text-sm text-slate-300 transition-colors">
      <Icon className="w-4 h-4 text-cyan-500" />{label}
    </button>
  );
};
"""

files["web-dashboard/src/pages/SDTStressDrills.tsx"] = """import React from 'react';
import { MonitorPlay } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';

export const SDTStressDrills = () => {
  const drills = [
    { id: 'DRILL-042', name: 'Liquidity Shock Cascade', date: '2026-09-22', duration: '4h', outcome: 'PASS', findings: '2 minor', status: 'CLOSED' },
    { id: 'DRILL-043', name: 'AI Model Failure Propagation', date: '2026-09-22', duration: '3h', outcome: 'PASS', findings: '1 minor', status: 'CLOSED' },
    { id: 'DRILL-044', name: 'PQC Key Compromise Simulation', date: '2026-09-23', duration: '2h', outcome: 'PASS', findings: '0', status: 'CLOSED' },
    { id: 'DRILL-045', name: 'Cross-Jurisdictional Regulatory Conflict', date: '2026-09-23', duration: '5h', outcome: 'PASS', findings: '3 minor', status: 'IN REVIEW' },
    { id: 'DRILL-047', name: 'Black-Unicorn-7: Civilizational Mesh Cascade', date: '2026-09-25', duration: '8h', outcome: 'CONDITIONAL PASS', findings: '7 findings', status: 'OPEN' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3"><MonitorPlay className="text-cyan-400" />SUPERVISORY DIGITAL TWIN & STRESS DRILLS</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <PanelCard num="13" name="Systemic Contagion Simulation" status="NOMINAL" date="2026-09-24T22:00Z" />
        <PanelCard num="14" name="Regulatory Cascade Stress Test" status="NOMINAL" date="2026-09-25T01:00Z" />
        <PanelCard num="15" name="Black-Unicorn Scenario Replay" status="WARN" badge="REVIEW REQUIRED" date="Pending DRILL-047" />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <h2 className="text-cyan-400 uppercase tracking-widest text-xs p-6 border-b border-slate-800">Stress Drill Results Table</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-slate-300 font-mono">
            <thead className="text-xs uppercase bg-slate-950 text-slate-500">
              <tr><th className="px-6 py-3">Drill ID</th><th className="px-6 py-3">Name</th><th className="px-6 py-3">Date</th><th className="px-6 py-3">Duration</th><th className="px-6 py-3">Outcome</th><th className="px-6 py-3">Findings</th><th className="px-6 py-3">Status</th></tr>
            </thead>
            <tbody>
              {drills.map(d => (
                <tr key={d.id} className="border-b border-slate-800 hover:bg-slate-800/50">
                  <td className="px-6 py-4 font-semibold text-cyan-400">{d.id}</td><td className="px-6 py-4 font-sans">{d.name}</td><td className="px-6 py-4">{d.date}</td><td className="px-6 py-4">{d.duration}</td>
                  <td className="px-6 py-4"><StatusBadge status={d.outcome === 'PASS' ? 'PASS' : 'WARN'} text={d.outcome} size="sm" /></td>
                  <td className="px-6 py-4">{d.findings}</td>
                  <td className="px-6 py-4"><span className={`px-2 py-1 rounded text-xs ${d.status === 'CLOSED' ? 'bg-slate-800' : 'bg-amber-900/30 text-amber-400 border border-amber-800'}`}>{d.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 border-l-4 border-l-amber-500">
        <h2 className="text-amber-400 font-semibold mb-4 flex items-center gap-2">DRILL-047 Black-Unicorn-7 Detail</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm">
          <div className="space-y-4">
            <div><span className="text-slate-500 block mb-1">Scenario</span><span className="text-slate-300">Simultaneous failure of 3 G-SIFIs + RTEE attestation collapse + zkML pipeline outage</span></div>
            <div><span className="text-slate-500 block mb-1">Outcome</span><span className="text-emerald-400 font-mono">Containment achieved at T+4h12m — within SLA (T+6h)</span></div>
            <div><span className="text-slate-500 block mb-1">Kill-switch activation</span><span className="text-emerald-400 font-mono">Tested and confirmed — latency 340ms (SLA ≤ 500ms)</span></div>
          </div>
          <div className="space-y-4 font-mono bg-slate-950 p-4 rounded-lg border border-slate-800">
            <div className="text-cyan-400 mb-2">Autonomous Agent Containment & Kill-Switch</div>
            <div className="flex justify-between border-b border-slate-800 pb-2"><span>ASA Containment Status:</span><span className="text-emerald-400">ALL CONTAINED — 0 rogue agents</span></div>
            <div className="flex justify-between border-b border-slate-800 pb-2"><span>Kill-Switch Readiness:</span><span className="text-amber-400">ARMED</span></div>
            <div className="flex justify-between"><span>Invariant Enforcement:</span><span className="text-emerald-400">ACTIVE across all 10 domains</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};

const PanelCard = ({ num, name, status, badge, date }: any) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
    <div className="flex justify-between items-start mb-4">
      <div className="text-2xl font-mono text-cyan-400 font-bold">Panel {num}</div>
      <StatusBadge status={status} text={badge} size="sm" />
    </div>
    <div className="text-sm font-medium text-slate-200 mb-2">{name}</div>
    <div className="text-xs font-mono text-slate-500">Last run: {date}</div>
  </div>
);
"""

files["web-dashboard/src/App.tsx"] = """import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ToastProvider } from './components/ui/Toast';
import { ExecutiveSummary } from './pages/ExecutiveSummary';
import { SDTStressDrills } from './pages/SDTStressDrills';

const Placeholder = ({ title }: { title: string }) => (
  <div className="p-8 border border-dashed border-slate-700 rounded-xl flex items-center justify-center text-slate-500 font-mono h-64 text-xl">
    [{title} Module - In Development]
  </div>
);

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<ExecutiveSummary />} />
            <Route path="telemetry" element={<Placeholder title="Systemic Risk Telemetry" />} />
            <Route path="attestation" element={<Placeholder title="Zero-Knowledge & Attestation" />} />
            <Route path="pqc" element={<Placeholder title="Post-Quantum Ledger" />} />
            <Route path="compliance" element={<Placeholder title="Compliance & Regulatory" />} />
            <Route path="sdt" element={<SDTStressDrills />} />
            <Route path="stacks" element={<Placeholder title="Governance Stacks" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
export default App;
"""

for filepath, content in files.items():
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "w", encoding="utf-8") as f:
        f.write(content)

print("Setup script written successfully.")
