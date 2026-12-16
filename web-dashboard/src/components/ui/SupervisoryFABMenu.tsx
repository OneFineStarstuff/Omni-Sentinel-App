import React, { useState } from 'react';
import {
  Zap,
  FileCheck,
  Download,
  AlertOctagon,
  ShieldAlert,
  ChevronUp,
  X,
  Activity,
  Layers
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from './Toast';

export const SupervisoryFABMenu: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const { showToast, setBreachState, isBreach } = useToast();

  const handleRunAudit = () => {
    showToast('Executing comprehensive autonomous compliance & zkML audit across all nodes...', {
      title: 'Audit In Progress',
      variant: 'INFO'
    });
    navigate('/compliance-matrix');
    setIsOpen(false);
  };

  const handleExportDossier = () => {
    showToast('Preparing cryptographically sealed 24h supervisory executive dossier...', {
      title: 'Export Initiated',
      variant: 'SUCCESS'
    });
    navigate('/dashboard');
    setIsOpen(false);
  };

  const handleEmergencyShutdown = () => {
    const newState = !isBreach;
    setBreachState(newState);
    if (newState) {
      showToast('EMERGENCY CONTAINMENT ACTIVATED: All autonomous agent tool calls suspended.', {
        title: 'PROTOCOL SGR-028 TRIGGERED',
        variant: 'ERROR'
      });
    } else {
      showToast('Emergency containment disengaged. Normal operations restored.', {
        title: 'CONTAINMENT DISENGAGED',
        variant: 'INFO'
      });
    }
    setIsOpen(false);
  };

  return (
    <div className="fixed bottom-12 right-6 z-50 font-mono">
      {/* Expanded Menu Actions */}
      {isOpen && (
        <div className="mb-3 flex flex-col items-end gap-2.5 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <button
            onClick={handleRunAudit}
            className="flex items-center gap-2.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-700/80 rounded-xl shadow-xl shadow-black/60 text-xs font-bold transition-all hover:scale-105"
          >
            <FileCheck className="w-4 h-4 text-cyan-400" />
            <span>Run Compliance Audit</span>
          </button>

          <button
            onClick={handleExportDossier}
            className="flex items-center gap-2.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-700/80 rounded-xl shadow-xl shadow-black/60 text-xs font-bold transition-all hover:scale-105"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export Dossier (Signed PDF)</span>
          </button>

          <button
            onClick={handleEmergencyShutdown}
            className={`flex items-center gap-2.5 px-4 py-2.5 ${
              isBreach
                ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-400'
                : 'bg-red-600 hover:bg-red-500 text-white border-red-400'
            } border rounded-xl shadow-xl shadow-red-950/60 text-xs font-bold transition-all hover:scale-105`}
          >
            <AlertOctagon className="w-4 h-4 text-white animate-pulse" />
            <span>{isBreach ? 'Disengage Emergency' : 'Emergency Shutdown (Kill Switch)'}</span>
          </button>
        </div>
      )}

      {/* Floating Action Button Main Trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Supervisory Quick Actions"
        className={`w-13 h-13 rounded-2xl flex items-center justify-center shadow-2xl transition-all duration-300 ${
          isOpen
            ? 'bg-slate-800 text-white rotate-45 border border-slate-700'
            : isBreach
            ? 'bg-red-600 hover:bg-red-500 text-white animate-bounce shadow-red-900/80 border border-red-400'
            : 'bg-gradient-to-tr from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white shadow-cyan-950/70 border border-cyan-400/60 hover:scale-105'
        }`}
      >
        {isOpen ? <X className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
      </button>
    </div>
  );
};
