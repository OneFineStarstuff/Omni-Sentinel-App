import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  ShieldAlert, 
  Compass, 
  AlertOctagon, 
  CheckCircle2, 
  HelpCircle, 
  X, 
  Radio, 
  Zap,
  Activity
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import { useKillSwitchManager } from '../../hooks/useKillSwitchManager';
import { useGovernance } from '../../context/GovernanceContext';

// Web Speech API interfaces
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: {
    [key: number]: {
      [key: number]: {
        transcript: string;
        confidence: number;
      };
      isFinal: boolean;
      length: number;
    };
    length: number;
  };
}

export const VoiceCommander: React.FC = () => {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [lastAction, setLastAction] = useState<string | null>(null);
  const [showCheatsheet, setShowCheatsheet] = useState(false);
  const [audioFeedback, setAudioFeedback] = useState(true);
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef<any>(null);
  const navigate = useNavigate();
  const { showToast, setBreachState } = useToast();
  const { isBreach } = useKillSwitchManager();
  const { globalAlerts, acknowledgeGlobalAlert } = useGovernance();

  // Speak feedback via SpeechSynthesis
  const speakFeedback = useCallback((text: string) => {
    if (!audioFeedback || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 0.95;
      utterance.volume = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('SpeechSynthesis error:', e);
    }
  }, [audioFeedback]);

  // Voice Command Processor
  const processVoiceCommand = useCallback((phrase: string) => {
    const p = phrase.toLowerCase().trim();

    // 1. CRITICAL SAFETY: Emergency Stop & Kill Switch
    if (
      p.includes('emergency stop') ||
      p.includes('emergency override') ||
      p.includes('kill switch') ||
      p.includes('killswitch') ||
      p.includes('lockdown') ||
      p.includes('containment breach') ||
      p.includes('halt all agents') ||
      p.includes('scram')
    ) {
      setBreachState(true);
      const msg = 'CRITICAL OVERRIDE: Emergency Stop Engaged. Global Containment Active.';
      setLastAction(msg);
      showToast(msg);
      speakFeedback('Emergency stop confirmed. Global containment protocol active.');
      return;
    }

    // ALERT ACKNOWLEDGEMENT ACROSS DASHBOARD
    if (
      p.includes("acknowledge alert") ||
      p.includes("acknowledge all") ||
      p.includes("clear alert") ||
      p.includes("dismiss alert") ||
      p.includes("acknowledge")
    ) {
      const unack = globalAlerts.filter((a) => !a.acknowledged);
      unack.forEach((a) => acknowledgeGlobalAlert(a.id));
      const count = unack.length;
      const msg = count > 0 
        ? `Supervisory Action: Acknowledged ${count} systemic alert(s).` 
        : "All systemic alerts are already acknowledged.";
      setLastAction(msg);
      showToast(msg);
      speakFeedback(count > 0 ? `Acknowledged ${count} alert notices.` : "All alerts already cleared.");
      return;
    }

    // 2. DISENGAGE EMERGENCY
    if (
      p.includes('disengage emergency') ||
      p.includes('reset emergency') ||
      p.includes('clear emergency') ||
      p.includes('resume normal') ||
      p.includes('stand down')
    ) {
      setBreachState(false);
      const msg = 'Supervisory override: Emergency mode disengaged. Nominal monitoring resumed.';
      setLastAction(msg);
      showToast(msg);
      speakFeedback('Emergency mode disengaged. All systems nominal.');
      return;
    }

    // 3. HANDS-FREE NAVIGATION
    if (p.includes('executive') || p.includes('summary') || p.includes('home') || p.includes('dashboard')) {
      navigate('/');
      setLastAction('Navigated to Executive Summary');
      showToast('Navigating to Executive Summary');
      speakFeedback('Routing to Executive Summary.');
    } else if (p.includes('telemetry') || p.includes('systemic risk') || p.includes('risk monitor')) {
      navigate('/telemetry');
      setLastAction('Navigated to Systemic Risk Telemetry');
      showToast('Navigating to Systemic Risk Telemetry');
      speakFeedback('Opening Systemic Risk Telemetry.');
    } else if (p.includes('compliance') || p.includes('regulatory') || p.includes('oscal') || p.includes('matrix')) {
      navigate('/compliance');
      setLastAction('Navigated to Compliance Matrix');
      showToast('Navigating to Compliance Matrix');
      speakFeedback('Opening Compliance and Regulatory Matrix.');
    } else if (p.includes('supervisory') || p.includes('governance') || p.includes('planetary') || p.includes('topology')) {
      navigate('/supervisory-governance');
      setLastAction('Navigated to Supervisory Governance');
      showToast('Navigating to Supervisory Governance');
      speakFeedback('Opening Supervisory Governance.');
    } else if (p.includes('rag governance') || p.includes('rag vector') || p.includes('retrieval')) {
      navigate('/rag');
      setLastAction('Navigated to RAG Governance');
      showToast('Navigating to RAG Governance');
      speakFeedback('Opening RAG Governance.');
    } else if (p.includes('vector sources') || p.includes('rag data') || p.includes('database shards')) {
      navigate('/rag-data-sources');
      setLastAction('Navigated to Vector Data Sources');
      showToast('Navigating to Vector Data Sources');
      speakFeedback('Opening Vector Data Sources.');
    } else if (p.includes('pqc ledger') || p.includes('worm') || p.includes('post quantum') || p.includes('quantum ledger')) {
      navigate('/pqc');
      setLastAction('Navigated to Post-Quantum WORM Ledger');
      showToast('Navigating to Post-Quantum WORM Ledger');
      speakFeedback('Opening Post-Quantum Ledger.');
    } else if (p.includes('attestation') || p.includes('zkml') || p.includes('snark') || p.includes('proof')) {
      navigate('/attestation');
      setLastAction('Navigated to zkML Attestation');
      showToast('Navigating to zkML Attestation');
      speakFeedback('Opening zkML Attestation Pipeline.');
    } else if (p.includes('stress') || p.includes('drills') || p.includes('sdt') || p.includes('digital twin')) {
      navigate('/sdt');
      setLastAction('Navigated to SDT Stress Drills');
      showToast('Navigating to SDT Stress Drills');
      speakFeedback('Opening Supervisory Digital Twin Drills.');
    } else if (p.includes('agent') || p.includes('eaip') || p.includes('interoperability') || p.includes('multi agent')) {
      navigate('/eaip');
      setLastAction('Navigated to Agent Interoperability');
      showToast('Navigating to Agent Interoperability');
      speakFeedback('Opening Agent Interoperability Mesh.');
    } else if (p.includes('ethics') || p.includes('bias') || p.includes('fairness') || p.includes('human meaning')) {
      navigate('/ethics');
      setLastAction('Navigated to Ethics & Fairness Audit');
      showToast('Navigating to Ethics & Fairness Audit');
      speakFeedback('Opening Ethics and Fairness Audit.');
    } else if (p.includes('prompt') || p.includes('architect') || p.includes('prompt studio')) {
      navigate('/prompt-architect');
      setLastAction('Navigated to PromptArchitect');
      showToast('Navigating to PromptArchitect');
      speakFeedback('Opening PromptArchitect Studio.');
    } else if (p.includes('assurance') || p.includes('aap')) {
      navigate('/aap-assurance');
      setLastAction('Navigated to AAP-1 Assurance Claims');
      showToast('Navigating to AAP-1 Assurance Claims');
      speakFeedback('Opening AAP-1 Assurance Claims.');
    } else if (p.includes('gsri') || p.includes('pqc monitor')) {
      navigate('/gsri-pqc-monitor');
      setLastAction('Navigated to G-SRI / PQC Monitor');
      showToast('Navigating to G-SRI / PQC Monitor');
      speakFeedback('Opening G-SRI and Post-Quantum Monitor.');
    } else if (p.includes('help') || p.includes('commands') || p.includes('cheat sheet')) {
      setShowCheatsheet(true);
      setLastAction('Opened Voice Command Cheatsheet');
      speakFeedback('Displaying voice command list.');
    } else {
      setLastAction(`Unrecognized command: "${phrase}"`);
    }
  }, [navigate, setBreachState, showToast, speakFeedback]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let currentTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript;
        currentTranscript += text;
        if (event.results[i].isFinal) {
          processVoiceCommand(text);
          setTranscript(text);
        }
      }
      if (!event.results[event.results.length - 1]?.isFinal) {
        setTranscript(currentTranscript);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.warn('SpeechRecognition error:', event.error);
      if (event.error === 'not-allowed') {
        setIsListening(false);
        showToast('Microphone access denied for VoiceCommander.');
      }
    };

    recognition.onend = () => {
      // Auto-restart if operator toggled it active
      if (isListening) {
        try {
          recognition.start();
        } catch {
          // ignore already started
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch {}
    };
  }, [isListening, processVoiceCommand, showToast]);

  // Handle Listening state toggle
  const toggleListening = () => {
    if (!isSupported) {
      showToast('Web Speech API is not supported in this browser.');
      return;
    }

    if (!isListening) {
      try {
        recognitionRef.current?.start();
        setIsListening(true);
        speakFeedback('Voice Commander listening.');
        showToast('Voice Commander Active — Say "Emergency Stop" or a page name');
      } catch (err) {
        console.error('Failed to start recognition:', err);
      }
    } else {
      try {
        recognitionRef.current?.stop();
        setIsListening(false);
        setTranscript('');
        speakFeedback('Voice Commander paused.');
      } catch (err) {
        console.error('Failed to stop recognition:', err);
      }
    }
  };

  // Simulate audio level animation when listening
  useEffect(() => {
    let timer: any;
    if (isListening) {
      timer = setInterval(() => {
        setAudioLevel(Math.floor(Math.random() * 80) + 20);
      }, 120);
    } else {
      setAudioLevel(0);
    }
    return () => clearInterval(timer);
  }, [isListening]);

  return (
    <div className="relative flex items-center gap-2">
      {/* Voice Trigger Button */}
      <button
        onClick={toggleListening}
        className={`group relative flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-mono transition-all duration-200 ${
          isListening
            ? 'bg-rose-950/80 border-rose-500 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.35)] animate-pulse'
            : 'bg-slate-900 border-slate-700/80 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/60'
        }`}
        title={
          isListening
            ? 'Voice Commander Active — Listening for hands-free navigation & Emergency Stop'
            : 'Enable Hands-Free Voice Commander (Web Speech API)'
        }
      >
        {isListening ? (
          <div className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-rose-400 animate-spin" />
            <span className="font-bold text-rose-400">VOICE ON</span>
            {/* Visualizer wave bars */}
            <div className="flex items-end gap-0.5 h-3 ml-1">
              <span
                className="w-0.5 bg-rose-400 rounded-full transition-all duration-100"
                style={{ height: `${Math.max(4, audioLevel * 0.12)}px` }}
              />
              <span
                className="w-0.5 bg-rose-300 rounded-full transition-all duration-100"
                style={{ height: `${Math.max(4, audioLevel * 0.18)}px` }}
              />
              <span
                className="w-0.5 bg-rose-400 rounded-full transition-all duration-100"
                style={{ height: `${Math.max(4, audioLevel * 0.1)}px` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <Mic className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline">VOICE CTRL</span>
          </div>
        )}
      </button>

      {/* Emergency Stop Quick Speech Indicator */}
      {isBreach && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-rose-950 border border-rose-600 text-rose-400 text-xs font-mono animate-bounce">
          <AlertOctagon className="w-3.5 h-3.5" />
          <span className="font-bold uppercase tracking-wider">CONTAINMENT ACTIVE</span>
        </div>
      )}

      {/* Live Transcript Bubble */}
      {isListening && transcript && (
        <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-950/90 border border-cyan-500/40 text-cyan-300 text-xs font-mono max-w-xs truncate animate-fade-in shadow-lg">
          <Zap className="w-3 h-3 text-cyan-400 shrink-0" />
          <span className="truncate italic">"{transcript}"</span>
        </div>
      )}

      {/* Cheatsheet Toggle & Audio Feedback Button */}
      <button
        onClick={() => setShowCheatsheet(!showCheatsheet)}
        className="p-1.5 text-slate-500 hover:text-slate-300 rounded-md hover:bg-slate-800 transition-colors"
        title="Voice Command Help & Lexicon"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {/* Cheatsheet Modal / Popover */}
      {showCheatsheet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-cyan-800/80 rounded-xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-cyan-400 font-semibold font-mono text-sm">
                <Mic className="w-4 h-4" />
                <span>VOICECOMMANDER: OPERATOR LEXICON</span>
              </div>
              <button
                onClick={() => setShowCheatsheet(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div className="bg-rose-950/40 border border-rose-900/60 p-3 rounded-lg">
                <div className="text-rose-400 font-bold mb-1 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  EMERGENCY COMMANDS (SYSTEM-WIDE)
                </div>
                <div className="text-slate-300 space-y-1">
                  <div>• <span className="text-rose-300 font-bold">"Emergency Stop"</span> or <span className="text-rose-300 font-bold">"Kill switch"</span> &mdash; Trips global containment and locks agents.</div>
                  <div>• <span className="text-emerald-300 font-bold">"Disengage emergency"</span> &mdash; Restores nominal operational mode.</div>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 p-3 rounded-lg">
                <div className="text-cyan-400 font-bold mb-1 flex items-center gap-1.5">
                  <Compass className="w-4 h-4" />
                  HANDS-FREE NAVIGATION COMMANDS
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-300 text-[11px] pt-1">
                  <div>• "Executive Summary"</div>
                  <div>• "Systemic Risk Telemetry"</div>
                  <div>• "Compliance Matrix"</div>
                  <div>• "RAG Governance"</div>
                  <div>• "Vector Data Sources"</div>
                  <div>• "Post-Quantum Ledger"</div>
                  <div>• "zkML Attestation"</div>
                  <div>• "SDT Stress Drills"</div>
                  <div>• "Agent Interoperability"</div>
                  <div>• "Ethics Audit"</div>
                  <div>• "Prompt Architect"</div>
                  <div>• "AAP Assurance"</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                <div className="flex items-center gap-2">
                  <span>Audio Feedback:</span>
                  <button
                    onClick={() => setAudioFeedback(!audioFeedback)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] ${
                      audioFeedback ? 'border-cyan-500 text-cyan-300 bg-cyan-950/40' : 'border-slate-700 text-slate-500'
                    }`}
                  >
                    {audioFeedback ? <Volume2 className="w-3 h-3 text-cyan-400" /> : <VolumeX className="w-3 h-3" />}
                    {audioFeedback ? 'ENABLED' : 'MUTED'}
                  </button>
                </div>
                <button
                  onClick={() => setShowCheatsheet(false)}
                  className="px-3 py-1 bg-cyan-700 hover:bg-cyan-600 text-white rounded font-bold transition-colors"
                >
                  DISMISS
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
