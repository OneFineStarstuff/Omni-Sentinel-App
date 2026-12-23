import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Database,
  LayoutDashboard,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useGovernance } from '../../context/GovernanceContext';

export interface UnifiedWorkspaceTab {
  id: 'executive' | 'telemetry' | 'compliance' | 'worm_audit';
  label: string;
  shortDesc: string;
  route: string;
  matchPrefixes: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const WORKSPACE_TABS: UnifiedWorkspaceTab[] = [
  {
    id: 'executive',
    label: 'Executive Summary',
    shortDesc: 'KPI ribbon, governance briefs & dossiers',
    route: '/',
    matchPrefixes: ['/', '/dashboard', '/risk-indices', '/long-horizon', '/governance-roadmap'],
    icon: LayoutDashboard,
  },
  {
    id: 'telemetry',
    label: 'Telemetry',
    shortDesc: 'G-SRI, S_sys, p(doom), threat vectors & drills',
    route: '/telemetry',
    matchPrefixes: ['/telemetry', '/gsri-pqc-monitor', '/monitor', '/forecaster', '/digital-twin', '/sdt'],
    icon: Activity,
  },
  {
    id: 'compliance',
    label: 'Compliance',
    shortDesc: 'EU AI Act, DORA, OSCAL & regulatory matrix',
    route: '/compliance-matrix',
    matchPrefixes: [
      '/compliance',
      '/compliance-matrix',
      '/compliance/matrix',
      '/oscal-compliance',
      '/control-domains',
      '/submission-packages',
      '/constitutional',
      '/ethics',
      '/aap-assurance',
      '/supervisory-governance',
    ],
    icon: ShieldCheck,
  },
  {
    id: 'worm_audit',
    label: 'WORM Audit',
    shortDesc: 'PQC ledger, S3 Object Lock, HSM & TRNG',
    route: '/pqc-audit',
    matchPrefixes: ['/pqc', '/pqc-audit', '/cryptographic-integrity', '/crypto-infrastructure', '/attestation'],
    icon: Database,
  },
];

export interface WorkspaceTabsProps {
  onOpenRemediation?: () => void;
  activeIssueCount?: number;
}

export const WorkspaceTabs: React.FC<WorkspaceTabsProps> = ({
  onOpenRemediation,
  activeIssueCount,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { globalAlerts, dailyDossier } = useGovernance();

  const criticalAlerts = globalAlerts.filter(
    (a) => !a.acknowledged && a.severity === 'CRITICAL'
  ).length;
  const elevatedAlerts = globalAlerts.filter((a) => !a.acknowledged).length;
  const wormOverdue = dailyDossier.wormSlaStatus === 'OVERDUE';
  const issueCount =
    typeof activeIssueCount === 'number'
      ? activeIssueCount
      : elevatedAlerts + (wormOverdue ? 1 : 0);

  const isTabActive = (tab: UnifiedWorkspaceTab) => {
    const path = location.pathname;
    if (tab.id === 'executive') {
      return (
        path === '/' ||
        path === '/dashboard' ||
        path.startsWith('/risk-indices') ||
        path.startsWith('/long-horizon') ||
        path.startsWith('/governance-roadmap')
      );
    }
    return tab.matchPrefixes.some((prefix) =>
      prefix === '/' ? path === '/' : path === prefix || path.startsWith(`${prefix}/`)
    );
  };

  return (
    <div
      data-testid="unified-workspace-tabs"
      className="bg-slate-950/95 border-b border-slate-800 px-4 py-2 flex flex-col xl:flex-row xl:items-center justify-between gap-2 shrink-0 z-20"
    >
      <nav
        role="tablist"
        aria-label="Unified Governance Workspace Navigation"
        className="flex flex-wrap items-center gap-1.5 font-mono"
      >
        {WORKSPACE_TABS.map((tab) => {
          const active = isTabActive(tab);
          const Icon = tab.icon;

          let badge: { text: string; className: string } | null = null;
          if (tab.id === 'telemetry' && criticalAlerts > 0) {
            badge = {
              text: `${criticalAlerts} CRIT`,
              className: 'bg-rose-950 text-rose-300 border-rose-700',
            };
          } else if (tab.id === 'worm_audit' && wormOverdue) {
            badge = {
              text: 'SLA WATCH',
              className: 'bg-amber-950 text-amber-300 border-amber-700',
            };
          } else if (tab.id === 'compliance') {
            badge = {
              text: 'OSCAL',
              className: 'bg-cyan-950/80 text-cyan-300 border-cyan-800',
            };
          }

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`unified-tab-${tab.id}`}
              onClick={() => navigate(tab.route)}
              title={tab.shortDesc}
              className={`group px-3.5 py-2 rounded-lg border text-xs flex items-center gap-2 transition-all ${
                active
                  ? 'bg-cyan-950/75 border-cyan-500/80 text-cyan-100 font-bold shadow-[0_0_12px_rgba(34,211,238,0.14)]'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-100 hover:border-slate-700 hover:bg-slate-900'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  active ? 'text-cyan-400' : 'text-slate-500 group-hover:text-cyan-400'
                }`}
              />
              <span>{tab.label}</span>
              {badge && (
                <span
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-bold leading-none ${badge.className}`}
                >
                  {badge.text}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {onOpenRemediation && (
        <div className="flex items-center gap-2 font-mono text-xs">
          <button
            type="button"
            data-testid="open-guided-remediation-center-btn"
            onClick={onOpenRemediation}
            className={`px-3 py-2 rounded-lg border flex items-center gap-2 transition-all font-bold ${
              issueCount > 0
                ? 'bg-amber-950/60 hover:bg-amber-900/70 border-amber-600/80 text-amber-200'
                : 'bg-emerald-950/50 hover:bg-emerald-900/60 border-emerald-700/70 text-emerald-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>Guided Remediation Center</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] border ${
                issueCount > 0
                  ? 'bg-amber-900/80 border-amber-500 text-amber-100'
                  : 'bg-emerald-900/70 border-emerald-600 text-emerald-100'
              }`}
            >
              {issueCount > 0 ? `${issueCount} ACTION${issueCount === 1 ? '' : 'S'}` : 'CLEAR'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default WorkspaceTabs;
