import React from 'react';
import { ShieldAlert, Lock, ArrowLeft, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGovernance, UserRole } from '../../context/GovernanceContext';
import { StatusBadge } from '../ui/StatusBadge';

interface RBACGuardProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
  viewTitle: string;
}

const ALL_ROLES: { role: UserRole; label: string; desc: string }[] = [
  { role: 'REGULATOR', label: 'Regulator / Supervisory Authority', desc: 'Full sovereign oversight, OSCAL, & compliance matrices' },
  { role: 'CHIEF_RISK_OFFICER', label: 'Chief Risk Officer (CRO)', desc: 'Systemic risk indices, forecaster models, & capital buffers' },
  { role: 'AI_SAFETY_ENGINEER', label: 'AI Safety & Alignment Engineer', desc: 'Constitutional invariants, RAG governance, & prompt architect' },
  { role: 'SECOPS', label: 'SecOps / Infrastructure Commander', desc: 'PQC ledger, hardware TEE attestation, & emergency SCRAM' },
  { role: 'AUDITOR', label: 'Independent Statutory Auditor', desc: 'Read-only access to audit trails, WORM logs, & evidence packs' },
];

export const RBACGuard: React.FC<RBACGuardProps> = ({ children, allowedRoles, viewTitle }) => {
  const { userRole, setUserRole } = useGovernance();
  const navigate = useNavigate();

  const isAuthorized = allowedRoles.includes(userRole);

  if (isAuthorized) {
    return <>{children}</>;
  }

  return (
    <div
      role="alert"
      data-testid="rbac-access-restricted"
      className="min-h-[500px] flex items-center justify-center p-6 animate-in fade-in duration-300"
    >
      <div className="bg-slate-900 border border-red-800/80 rounded-2xl max-w-xl w-full p-8 shadow-2xl shadow-red-950/40 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-red-950/80 border border-red-700 mx-auto flex items-center justify-center shadow-lg shadow-red-950">
          <Lock className="w-8 h-8 text-red-400" />
        </div>

        <div>
          <span className="bg-red-950 text-red-400 font-mono text-xs px-3 py-1 rounded-full border border-red-800 uppercase tracking-widest">
            RBAC Access Restricted
          </span>
          <h2 className="text-xl font-bold text-slate-100 mt-3">{viewTitle}</h2>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">
            Access to this governance cockpit view is restricted under Protocol SGR-028 &amp; statutory segregation of duties. Switch to an authorized role below to preview this view in simulation mode.
          </p>
        </div>

        {/* Current Role vs Required */}
        <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-left space-y-3 font-mono text-xs">
          <div className="flex justify-between items-center border-b border-slate-800/80 pb-2">
            <span className="text-slate-400">Current User Role:</span>
            <span className="text-amber-400 font-bold">{userRole}</span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span className="text-slate-400 shrink-0">Required Roles:</span>
            <span className="text-cyan-400 font-bold text-right">{allowedRoles.join(', ')}</span>
          </div>
        </div>

        {/* Role Switcher for Testing / Demonstration */}
        <div className="pt-2 text-left">
          <div className="text-[11px] font-mono text-amber-300/90 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Client-Side Role Switcher (UI Preview Only)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ALL_ROLES.map(({ role, label }) => {
              const isAllowed = allowedRoles.includes(role);
              const isActive = role === userRole;
              return (
                <button
                  key={role}
                  type="button"
                  data-testid={`rbac-switch-role-${role.toLowerCase()}`}
                  onClick={() => setUserRole(role)}
                  className={`px-3 py-2 min-h-[48px] rounded-lg text-left text-xs font-mono transition-all border ${
                    isActive
                      ? 'bg-cyan-950/60 border-cyan-500 text-cyan-300'
                      : isAllowed
                      ? 'bg-slate-950 border-emerald-800/60 text-emerald-300 hover:bg-emerald-950/30'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
                    <span>{role}</span>
                    {isAllowed && <span className="text-[10px] text-emerald-400">Authorized</span>}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">{label}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-center">
          <button
            type="button"
            data-testid="rbac-return-home-btn"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[48px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Return to Executive Summary
          </button>
        </div>
      </div>
    </div>
  );
};
