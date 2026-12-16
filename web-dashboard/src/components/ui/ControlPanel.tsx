import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Terminal, X, Command } from 'lucide-react';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';

export const ControlPanel = () => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  useGlobalShortcuts([
    {
      key: 'k',
      ctrlKey: true,
      shiftKey: true,
      action: () => setIsOpen(prev => !prev)
    },
    {
      key: 'Escape',
      action: () => setIsOpen(false)
    }
  ]);

  if (!isOpen) return null;

  const shortcuts = [
    { label: 'Executive Summary', cmd: 'NAV_EXEC', route: '/' },
    { label: 'RAG Governance', cmd: 'NAV_RAG', route: '/rag' },
    { label: 'Agent Interoperability', cmd: 'NAV_EAIP', route: '/eaip' },
    { label: 'Ethics & Fairness', cmd: 'NAV_ETHICS', route: '/ethics' },
    { label: 'Systemic Telemetry', cmd: 'NAV_SYS', route: '/telemetry' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex justify-between items-center p-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2 text-cyan-400 font-mono">
            <Terminal className="w-4 h-4" /> Omni-Sentinel CLI Control
          </div>
          <button onClick={() => setIsOpen(false)} className="text-slate-500 hover:text-slate-300">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 space-y-4 font-mono">
          <div className="text-xs text-slate-500 uppercase tracking-widest mb-2">Available Navigation Directives</div>
          <div className="space-y-2">
            {shortcuts.map(s => (
              <button 
                key={s.cmd}
                onClick={() => {
                  navigate(s.route);
                  setIsOpen(false);
                }}
                className="w-full text-left bg-slate-950 hover:bg-cyan-950/30 border border-slate-800 hover:border-cyan-900/50 p-3 rounded-lg flex justify-between items-center transition-colors group"
              >
                <span className="text-slate-300 group-hover:text-cyan-400">{s.label}</span>
                <span className="text-xs text-slate-500 flex items-center gap-1"><Command className="w-3 h-3"/> {s.cmd}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
