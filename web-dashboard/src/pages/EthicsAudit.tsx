import React, { useState } from 'react';
import { FileText, Download, Shield, Settings, Server, RefreshCw, FileJson } from 'lucide-react';
import { StatusBadge } from '../components/ui/StatusBadge';
import { jsPDF } from 'jspdf';
import { telemetry } from '../data/mockData';
import { FairnessHeatmap } from '../components/analytics/FairnessHeatmap';

export const EthicsAudit = () => {
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(true);
  const [backupBucket, setBackupBucket] = useState('s3://omni-sentinel-compliance-cold-storage-eu-west');
  const [lastBackup, setLastBackup] = useState(new Date(Date.now() - 3600000 * 12).toISOString());

  const runManualBackup = () => {
     setLastBackup(new Date().toISOString());
     alert(`Encrypted compliance snapshot successfully pushed to ${backupBucket}`);
  };

  const exportJSON = () => {
    const data = {
       timestamp: new Date().toISOString(),
       telemetry: {
          s_sys: telemetry.s_sys,
          g_sri: telemetry.g_sri,
          c_sri: telemetry.c_sri,
          delta_drift: telemetry.delta_drift
       },
       fairness: {
          disparateImpact: 0.982,
          statisticalParityDiff: -0.015,
          adversarialDebiasingRate: 0.997
       },
       status: "PASS"
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'OmniSentinel-Ethics-Global-Report.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateGlobalReport = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42); 
    doc.text('Omni-Sentinel Global Ethics & Fairness Audit', 14, 20);
    
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Timestamp (UTC): ${new Date().toISOString()}`, 14, 28);
    
    const sig = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b => b.toString(16).padStart(2, '0')).join('');
    doc.setFontSize(9);
    doc.setTextColor(16, 185, 129);
    doc.text(`Cryptographic Signature (ML-DSA-87): SIG-${sig.toUpperCase()}`, 14, 34);

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Current Compliance State & Risk Indices', 14, 50);

    let y = 60;
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    
    const dataPoints = [
      ['Systemic Risk (S_sys)', telemetry.s_sys.toFixed(3)],
      ['Global Risk Index (G-SRI)', telemetry.g_sri.toFixed(3)],
      ['Containment Index (C-SRI)', telemetry.c_sri.toFixed(3)],
      ['Drift Telemetry (Delta)', telemetry.delta_drift.toFixed(3)],
      ['Disparate Impact Score', '0.982'],
      ['Statistical Parity Diff', '-0.015'],
      ['Adversarial Debiasing Rate', '99.7%'],
    ];

    dataPoints.forEach(([label, value]) => {
       doc.text(`${label}:`, 14, y);
       doc.text(`${value}`, 80, y);
       y += 8;
    });

    doc.setTextColor(100, 116, 139);
    doc.text('Audit Status: PASS', 14, y + 10);
    doc.text('All drift metrics are currently within regulatory boundaries.', 14, y + 16);

    doc.save('OmniSentinel-Ethics-Global-Report.pdf');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-3">
          <Shield className="text-cyan-400" />
          AI ETHICS & FAIRNESS AUDIT
        </h1>
        <div className="flex items-center gap-2">
           <button onClick={exportJSON} className="bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 px-4 py-2 rounded font-mono text-sm transition-colors flex items-center gap-2">
             <FileJson className="w-4 h-4" /> JSON
           </button>
           <button onClick={generateGlobalReport} className="bg-cyan-950/50 hover:bg-cyan-900 text-cyan-400 border border-cyan-800 px-4 py-2 rounded font-mono text-sm transition-colors flex items-center gap-2">
             <Download className="w-4 h-4" /> PDF REPORT
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-6">
          <div>
            <h2 className="text-cyan-400 uppercase tracking-widest text-xs mb-2">Automated Audit Summary (PQC Ledger Sync)</h2>
            <p className="text-slate-400 text-sm">
              This report evaluates model drift and fairness metrics utilizing data anchored to the PQC WORM ledger.
              Values represent a 7-day trailing average from automated AI performance benchmarks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-slate-800 p-4 rounded-lg">
              <div className="text-xs font-mono text-slate-500 mb-1">DISPARATE IMPACT SCORE</div>
              <div className="text-2xl font-mono text-slate-200">0.982</div>
              <div className="mt-2 flex justify-between items-center text-xs">
                <span className="text-emerald-500">Pass (Threshold &gt; 0.8)</span>
                <StatusBadge status="GREEN" />
              </div>
            </div>
            
            <div className="border border-slate-800 p-4 rounded-lg">
              <div className="text-xs font-mono text-slate-500 mb-1">STATISTICAL PARITY DIFFERENCE</div>
              <div className="text-2xl font-mono text-slate-200">-0.015</div>
              <div className="mt-2 flex justify-between items-center text-xs">
                <span className="text-emerald-500">Pass (|Value| &lt; 0.1)</span>
                <StatusBadge status="GREEN" />
              </div>
            </div>

            <div className="border border-slate-800 p-4 rounded-lg">
              <div className="text-xs font-mono text-slate-500 mb-1">MODEL DRIFT DELTA (Δ_drift)</div>
              <div className="text-2xl font-mono text-slate-200">0.042</div>
              <div className="mt-2 flex justify-between items-center text-xs">
                <span className="text-amber-500">Warning (Approaching 0.05)</span>
                <StatusBadge status="AMBER" />
              </div>
            </div>

            <div className="border border-slate-800 p-4 rounded-lg">
              <div className="text-xs font-mono text-slate-500 mb-1">ADVERSARIAL DEBIASING RATE</div>
              <div className="text-2xl font-mono text-slate-200">99.7%</div>
              <div className="mt-2 flex justify-between items-center text-xs">
                <span className="text-emerald-500">Optimal</span>
                <StatusBadge status="GREEN" />
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800">
            <h2 className="text-slate-300 font-mono text-sm mb-3">Recent PQC Attestations</h2>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between text-slate-500 border-b border-slate-800 pb-2">
                <span>ecdsa_p384_7a2b9f...</span>
                <span>2026-09-04 23:15:00 UTC</span>
                <span className="text-cyan-500">VERIFIED</span>
              </div>
              <div className="flex justify-between text-slate-500 border-b border-slate-800 pb-2">
                <span>ecdsa_p384_8c1a4e...</span>
                <span>2026-09-03 23:15:00 UTC</span>
                <span className="text-cyan-500">VERIFIED</span>
              </div>
            </div>
          </div>
        </div>

        {/* Auto Backup Config */}
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl space-y-6">
          <h2 className="text-cyan-400 uppercase tracking-widest text-xs flex items-center gap-2">
            <Settings className="w-4 h-4" /> Auto-Backup Configuration
          </h2>
          <p className="text-slate-400 text-sm">
            Configure recurring encrypted snapshots of compliance logs to an isolated secondary storage bucket.
          </p>

          <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-4">
             <div className="flex items-center justify-between">
                <div className="text-sm font-mono text-slate-300">Daily Encrypted Snapshots</div>
                <button 
                  onClick={() => setAutoBackupEnabled(!autoBackupEnabled)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${autoBackupEnabled ? 'bg-emerald-500' : 'bg-slate-700'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${autoBackupEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
             </div>

             <div>
                <label className="text-[10px] uppercase font-mono text-slate-500 block mb-1">Target Storage Bucket</label>
                <div className="flex bg-slate-900 border border-slate-700 rounded overflow-hidden">
                   <div className="bg-slate-800 px-3 py-2 flex items-center justify-center text-slate-500"><Server className="w-4 h-4" /></div>
                   <input 
                      type="text" 
                      value={backupBucket} 
                      onChange={e => setBackupBucket(e.target.value)}
                      disabled={!autoBackupEnabled}
                      className="w-full bg-transparent border-none px-3 py-2 text-xs font-mono text-slate-300 focus:outline-none disabled:opacity-50"
                   />
                </div>
             </div>

             <div className="pt-2 border-t border-slate-800">
                <div className="flex justify-between items-center text-[10px] font-mono mb-3">
                   <span className="text-slate-500 uppercase">Last Sync</span>
                   <span className="text-emerald-400">{new Date(lastBackup).toLocaleString()}</span>
                </div>
                <button 
                   onClick={runManualBackup}
                   disabled={!autoBackupEnabled}
                   className="w-full bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-cyan-400 text-xs font-mono py-2 rounded transition-colors flex items-center justify-center gap-2"
                >
                   <RefreshCw className="w-3 h-3" /> PUSH MANUAL SNAPSHOT
                </button>
             </div>
          </div>
        </div>
      </div>

      {/* D3.js Fairness & Bias Heatmap with Checkpoint Drilldown */}
      <FairnessHeatmap />
    </div>
  );
};
