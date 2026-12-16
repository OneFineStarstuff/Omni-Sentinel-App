import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/ui/Toast';

// Types for Web Speech API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export interface VoiceNavigationRoute {
  label: string;
  route: string;
  phrases: string[];
}

export const VOICE_NAVIGATION_ROUTES: VoiceNavigationRoute[] = [
  {
    label: 'Executive Summary',
    route: '/dashboard',
    phrases: ['executive summary', 'daily supervisory brief', 'executive', 'home', 'summary', 'main dashboard', 'dashboard'],
  },
  {
    label: 'Systemic Risk Indices',
    route: '/risk-indices',
    phrases: ['risk indices', 'systemic risk indices', 'indices', 'pdoom', 'stakeholder impact', 'stakeholder heatmap', 'impact heatmap'],
  },
  {
    label: 'Control Domains (01–10)',
    route: '/control-domains',
    phrases: ['control domains', 'gien domains', 'domains'],
  },
  {
    label: 'Cryptographic Integrity',
    route: '/cryptographic-integrity',
    phrases: ['cryptographic integrity', 'crypto infrastructure', 'tee attestation', 'cryptographic'],
  },
  {
    label: 'Supervisory Digital Twin',
    route: '/digital-twin',
    phrases: ['supervisory digital twin', 'digital twin', 'sdt stress drills', 'stress drills', 'sdt', 'drills'],
  },
  {
    label: 'OSCAL & 16-Framework Matrix',
    route: '/oscal-compliance',
    phrases: ['oscal compliance', 'oscal', 'sixteen framework', 'cross jurisdictional'],
  },
  {
    label: 'Constitutional Invariants',
    route: '/constitutional',
    phrases: ['constitutional invariants', 'constitutional', 'invariants', 'treaty framework', 'cfe'],
  },
  {
    label: 'Submission Package Builder',
    route: '/submission-packages',
    phrases: ['submission packages', 'submission package builder', 'submission', 'package builder', 'sgr 028'],
  },
  {
    label: 'Scenario Planner & Long-Horizon Ω-GAR',
    route: '/long-horizon',
    phrases: ['scenario planner', 'long horizon', 'omega gar', 'dissolution arc', 'eternal corpus', 'codex omega', 'epitaph omega', 'invocation omega'],
  },
  {
    label: 'Systemic Risk Telemetry',
    route: '/telemetry',
    phrases: ['systemic risk telemetry', 'telemetry', 'systemic risk', 'risk monitor'],
  },
  {
    label: 'Supervisory Governance',
    route: '/supervisory-governance',
    phrases: ['supervisory governance', 'supervisory', 'treaty', 'topology', 'control plane'],
  },
  {
    label: 'Governance Stacks',
    route: '/governance-stacks',
    phrases: ['governance stacks', 'stacks', 'sentinel stack', 'omni sentinel'],
  },
  {
    label: 'Compliance Matrix',
    route: '/compliance',
    phrases: ['compliance matrix', 'compliance', 'regulatory', 'matrix'],
  },
  {
    label: 'RAG Governance',
    route: '/rag',
    phrases: ['rag governance', 'rag dashboard', 'retrieval governance', 'rag'],
  },
  {
    label: 'RAG Data Sources',
    route: '/rag-data-sources',
    phrases: ['rag data sources', 'vector data sources', 'data sources', 'vector stores', 'pinecone', 'milvus'],
  },
  {
    label: 'Post-Quantum Ledger',
    route: '/pqc',
    phrases: ['post quantum ledger', 'pqc ledger', 'worm ledger', 'merkle dag', 'ledger', 'pqc'],
  },
  {
    label: 'PQC Compliance Audit',
    route: '/pqc-audit',
    phrases: ['pqc compliance', 'pqc audit', 'cryptographic audit'],
  },
  {
    label: 'G-SRI & PQC Monitor',
    route: '/gsri-pqc-monitor',
    phrases: ['gsri monitor', 'pqc monitor', 'gsri'],
  },
  {
    label: 'zkML Attestation',
    route: '/attestation',
    phrases: ['zkml attestation', 'attestation', 'zkml', 'zero knowledge', 'proof pipeline'],
  },
  {
    label: 'Agent Interoperability',
    route: '/eaip',
    phrases: ['agent interoperability', 'interoperability', 'eaip', 'multi agent'],
  },
  {
    label: 'Ethics & Fairness Audit',
    route: '/ethics',
    phrases: ['ethics audit', 'ethics', 'fairness', 'bias audit'],
  },
  {
    label: 'Prompt Architect',
    route: '/prompt-architect',
    phrases: ['prompt architect', 'prompt studio', 'architect'],
  },
  {
    label: 'Risk Forecaster',
    route: '/forecaster',
    phrases: ['risk forecaster', 'forecaster', 'trajectory'],
  },
  {
    label: 'AAP Assurance',
    route: '/aap-assurance',
    phrases: ['aap assurance', 'assurance', 'alignment assurance'],
  },
];

export const useVoiceCommands = (isListening: boolean) => {
  const [transcript, setTranscript] = useState('');
  const [lastAction, setLastAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const recognitionRef = useRef<any>(null);
  const navigate = useNavigate();
  const { setBreachState, showToast } = useToast();

  const handleVoiceIntent = useCallback(
    (phrase: string) => {
      const p = phrase.toLowerCase().trim();
      setTranscript(phrase.trim());

      // Critical Safety Override & Emergency Commands
      if (
        p.includes('emergency') ||
        p.includes('kill switch') ||
        p.includes('killswitch') ||
        p.includes('lockdown') ||
        p.includes('breach') ||
        p.includes('containment')
      ) {
        setBreachState(true);
        setLastAction('CRITICAL SAFETY OVERRIDE: EMERGENCY OVERLAY ENGAGED');
        showToast('VOICE COMMAND: EMERGENCY OVERLAY ENGAGED (KILL-SWITCH TRIPPED)');
        if ('speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(
              'Emergency override engaged. Kill-switch activated.'
            );
            window.speechSynthesis.speak(utter);
          } catch {
            // ignore synthesis errors
          }
        }
        return;
      }

      if (
        p.includes('disengage') ||
        p.includes('clear emergency') ||
        p.includes('reset emergency') ||
        p.includes('nominal')
      ) {
        setBreachState(false);
        setLastAction('EMERGENCY MODE DISENGAGED');
        showToast('VOICE COMMAND: EMERGENCY MODE DISENGAGED');
        return;
      }

      // Check more specific multi-word routes first
      const sortedRoutes = [...VOICE_NAVIGATION_ROUTES].sort(
        (a, b) => b.phrases[0].length - a.phrases[0].length
      );

      for (const routeItem of sortedRoutes) {
        const matched = routeItem.phrases.some((keyword) => p.includes(keyword));
        if (matched) {
          navigate(routeItem.route);
          const actionMsg = `Navigated to ${routeItem.label}`;
          setLastAction(actionMsg);
          showToast(`Voice Command: "${phrase.trim()}" → ${routeItem.label}`);
          if ('speechSynthesis' in window) {
            try {
              window.speechSynthesis.cancel();
              const utter = new SpeechSynthesisUtterance(`Opening ${routeItem.label}`);
              utter.rate = 1.08;
              window.speechSynthesis.speak(utter);
            } catch {
              // ignore synthesis errors
            }
          }
          return;
        }
      }

      setLastAction(`Unrecognized voice command: "${phrase.trim()}"`);
    },
    [navigate, setBreachState, showToast]
  );

  useEffect(() => {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setIsSupported(false);
      setError('Web Speech API is not supported in this browser environment.');
      return;
    }

    setIsSupported(true);
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0].transcript.trim();
        if (res.isFinal) {
          handleVoiceIntent(text);
        } else {
          interimTranscript += text;
        }
      }
      if (interimTranscript) {
        setTranscript(interimTranscript);
      }
    };

    recognition.onerror = (event: any) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setError(event.error);
      }
    };

    recognition.onend = () => {
      if (isListening) {
        try {
          recognition.start();
        } catch {
          // ignore restart race
        }
      }
    };

    recognitionRef.current = recognition;

    if (isListening) {
      try {
        recognition.start();
        setError(null);
      } catch {
        // ignore if already started
      }
    } else {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    }

    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    };
  }, [isListening, handleVoiceIntent]);

  return {
    transcript,
    lastAction,
    error,
    isSupported,
    simulateVoiceCommand: handleVoiceIntent,
  };
};
