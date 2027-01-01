import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Shield,
  Activity,
  Lock,
  Key,
  FileCheck,
  MonitorPlay,
  Layers,
  Database,
  Server,
  Network,
  Scale,
  FileText,
  Globe,
  ShieldAlert,
  Cpu,
  Sparkles,
  Fingerprint,
} from 'lucide-react';
import { useKillSwitchManager } from '../../hooks/useKillSwitchManager';
import { useGovernance } from '../../context/GovernanceContext';

const primaryGienLinks = [
  { path: '/', label: '1. Daily Supervisory Brief', icon: Shield },
  { path: '/risk-indices', label: '2. Systemic Risk & Indices', icon: Activity },
  { path: '/control-domains', label: '3. GIEN Control Domains 01–10', icon: Layers },
  { path: '/crypto-infrastructure', label: '4. Crypto, ZK & RTEE (48 Nodes)', icon: Lock },
  { path: '/digital-twin', label: '5. Digital Twin (Panels 13–15)', icon: MonitorPlay },
  { path: '/oscal-compliance', label: '6. OSCAL & 16 Frameworks', icon: FileCheck },
  { path: '/constitutional', label: '7. Constitutional & Treaty CFE-1.0', icon: Scale },
  { path: '/submission-packages', label: '8. Submission Builder & Pathways', icon: FileText },
  { path: '/long-horizon', label: '9. Long-Horizon & Multiversal', icon: Globe },
];

const specializedTelemetryLinks = [
  { path: '/governance-roadmap', label: '2026–2035 AGI/ASI Roadmap', icon: Sparkles },
  { path: '/telemetry', label: 'Systemic Risk Telemetry', icon: Activity },
  { path: '/compliance-matrix', label: 'Compliance Regulatory Matrix', icon: FileCheck },
  { path: '/gsri-pqc-monitor', label: 'G-SRI & Alerting Engine', icon: ShieldAlert },
  { path: '/supervisory-governance', label: 'Supervisory OS (IASOS)', icon: Cpu },
  { path: '/security-keys', label: 'WebAuthn Security Keys', icon: Fingerprint },
  { path: '/pqc', label: 'PQC Merkle-DAG Verifier', icon: Key },
  { path: '/rag', label: 'RAG Governance & D3 Heatmap', icon: Database },
  { path: '/rag-data-sources', label: 'RAG Source Health (Recharts)', icon: Server },
  { path: '/stacks', label: 'Governance Stacks v2.4/v4.0', icon: Layers },
  { path: '/eaip', label: 'Agent Interop (EAIP)', icon: Network },
  { path: '/ethics', label: 'Ethics & Fairness Audit', icon: Scale },
];

export const Sidebar = () => {
  const { isBreach } = useKillSwitchManager();
  const { role, isPrimaryRouteForRole } = useGovernance();

  return (
    <div
      className={`w-64 bg-slate-900 border-r flex flex-col shrink-0 hidden lg:flex overflow-y-auto ${
        isBreach
          ? 'border-r-4 border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)] z-40'
          : 'border-slate-800'
      }`}
    >
      <div className="p-3 border-b border-slate-800 bg-slate-950/60 font-mono">
        <div className="text-[10px] uppercase tracking-wider text-slate-500">
          ACTIVE STAKEHOLDER VIEW
        </div>
        <div className="text-xs font-bold text-indigo-300 truncate mt-0.5">{role}</div>
      </div>

      <div className="p-3 flex-1 space-y-4">
        <div className="space-y-1">
          <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-indigo-400 font-bold">
            GIEN Dossier Architecture (1–9)
          </div>
          {primaryGienLinks.map((link) => {
            const isPrimary = isPrimaryRouteForRole(link.path);
            return (
              <NavLink
                key={link.path}
                to={link.path}
                end={link.path === '/'}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-950/60 text-indigo-300 border border-indigo-700/60 font-semibold'
                      : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/70'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 truncate">
                  <link.icon className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
                  <span className="truncate">{link.label}</span>
                </span>
                {isPrimary && (
                  <span className="px-1.5 py-0.2 rounded bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-[9px] font-mono shrink-0">
                    ROLE
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        <div className="space-y-1 pt-2 border-t border-slate-800">
          <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold">
            Specialized Telemetry &amp; Drills
          </div>
          {specializedTelemetryLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-cyan-950/40 text-cyan-300 border border-cyan-800/50'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`
              }
            >
              <link.icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{link.label}</span>
            </NavLink>
          ))}
        </div>
      </div>
    </div>
  );
};
