import React, { useEffect } from 'react';
import { Download, X } from 'lucide-react';
import type { AlertItem } from './types';

interface AlertDossierModalProps {
  alert: AlertItem | null;
  onClose: () => void;
  onExportPdf: (alert: AlertItem) => void;
}

export const AlertDossierModal: React.FC<AlertDossierModalProps> = ({
  alert,
  onClose,
  onExportPdf,
}) => {
  useEffect(() => {
    if (!alert) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [alert, onClose]);

  if (!alert) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-dossier-modal-title"
      data-testid="alert-dossier-modal"
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-xl max-w-2xl w-full p-6 space-y-4 font-mono shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start gap-4 border-b border-slate-800 pb-3">
          <div>
            <span className="text-red-400 font-bold text-xs uppercase block">
              IMMEDIATE FAILURE DOSSIER
            </span>
            <h3 id="alert-dossier-modal-title" className="text-sm font-bold text-slate-100">
              {alert.title}
            </h3>
            <span className="text-[10px] text-slate-500">
              ID: {alert.alert_id} | {alert.timestamp}
            </span>
          </div>
          <button
            type="button"
            aria-label="Close failure dossier modal"
            data-testid="close-alert-dossier-btn"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 text-xs space-y-2 max-h-72 overflow-y-auto">
          <span className="text-slate-500 text-[10px] uppercase block">
            Failure Diagnostics JSON Payload
          </span>
          <pre className="text-cyan-300 text-[11px] overflow-x-auto">
            {JSON.stringify(alert.details, null, 2)}
          </pre>
        </div>

        <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs">
          <span className="text-slate-500 text-[10px] uppercase block mb-1">
            Recommended Containment Action
          </span>
          <p className="text-emerald-400">{alert.recommended_action}</p>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            data-testid="modal-export-dossier-btn"
            onClick={() => onExportPdf(alert)}
            className="bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-4 py-2 min-h-[44px] rounded text-xs transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> EXPORT INCIDENT DOSSIER
          </button>
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2 min-h-[44px] rounded text-xs transition-colors"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
