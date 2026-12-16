import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity } from 'lucide-react';

export const NotFound = () => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center justify-center h-[70vh] text-center space-y-6">
      <div className="relative">
        <Activity className="w-24 h-24 text-slate-800" />
        <div className="absolute inset-0 flex items-center justify-center font-mono font-bold text-4xl text-cyan-500 opacity-50">404</div>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-slate-200 mb-2">SECTOR NOT FOUND</h1>
        <p className="text-slate-500 max-w-md">
          The requested governance panel does not exist or has been quarantined by the StaR-MoE Router.
        </p>
      </div>
      <button 
        onClick={() => navigate('/')}
        className="px-6 py-2 bg-cyan-950/30 hover:bg-cyan-900/50 text-cyan-400 border border-cyan-900/50 rounded-md font-mono text-sm transition-colors"
      >
        RETURN TO EXECUTIVE SUMMARY
      </button>
    </div>
  );
};
