import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorInfo: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorInfo: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    // Ideally, log this to the PQC WORM logger in a real scenario
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-screen bg-slate-950 text-slate-200 p-6">
          <div className="bg-slate-900 border border-red-900/50 p-8 rounded-xl max-w-lg w-full text-center space-y-4 shadow-2xl shadow-red-900/20">
            <ShieldAlert className="w-16 h-16 text-red-500 mx-auto" />
            <h1 className="text-2xl font-bold font-mono text-slate-100">CRITICAL RENDER FAULT</h1>
            <p className="text-slate-400 text-sm">
              The Omni-Sentinel UI has encountered a fatal error. Containment protocols remain active in the background.
            </p>
            <div className="bg-slate-950 p-4 rounded text-left font-mono text-xs text-red-400 overflow-auto border border-slate-800">
              {this.state.errorInfo || "Unknown Error"}
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="mt-4 px-6 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-md font-mono text-sm transition-colors"
            >
              INITIATE UI REBOOT
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
