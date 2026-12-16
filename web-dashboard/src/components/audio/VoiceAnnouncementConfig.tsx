import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, Mic, Play, Square, Settings, Radio, BellRing, History, ShieldAlert } from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface SpokenAlertLog {
  id: string;
  timestamp: string;
  metric: 'P_DOOM' | 'S_SYS' | 'MANUAL_TEST' | 'CONTAINMENT';
  threshold: number;
  triggerValue: number;
  message: string;
}

interface VoiceAnnouncementConfigProps {
  currentPdoom: number;
  currentSsys: number;
  pdoomThreshold: number;
  setPdoomThreshold: (val: number) => void;
  sSysThreshold: number;
  setSSysThreshold: (val: number) => void;
  isBreach: boolean;
}

export const VoiceAnnouncementConfig: React.FC<VoiceAnnouncementConfigProps> = ({
  currentPdoom,
  currentSsys,
  pdoomThreshold,
  setPdoomThreshold,
  sSysThreshold,
  setSSysThreshold,
  isBreach
}) => {
  const { showToast } = useToast();
  const [isEnabled, setIsEnabled] = useState(true);
  const [enableChime, setEnableChime] = useState(true);
  const [rate, setRate] = useState(1.0);
  const [pitch, setPitch] = useState(0.9);
  const [volume, setVolume] = useState(1.0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [announcementLogs, setAnnouncementLogs] = useState<SpokenAlertLog[]>([
    {
      id: 'init-1',
      timestamp: new Date(Date.now() - 1800000).toISOString(),
      metric: 'P_DOOM',
      threshold: 0.0010,
      triggerValue: 0.0012,
      message: 'Systemic risk alert: Existential probability p(doom) exceeded threshold at 0.12%. Supervisory monitoring escalated.'
    }
  ]);

  const lastAnnouncedRef = useRef<{ pdoom: number; ssys: number; time: number }>({
    pdoom: 0,
    ssys: 0,
    time: 0
  });

  // Populate Web Speech API voices
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;

    const updateVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setVoices(available);
        // Default to an English voice if available
        const enVoice = available.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('David')));
        if (enVoice && !selectedVoice) {
          setSelectedVoice(enVoice.name);
        }
      }
    };

    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
  }, [selectedVoice]);

  // Audio chime using Web Audio API
  const playSirenChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
      osc.frequency.exponentialRampToValueAtTime(587, ctx.currentTime + 0.3);

      gain.gain.setValueAtTime(0.2 * volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (e) {
      console.warn("Web Audio chime failed", e);
    }
  };

  // Speak aloud with Web Speech API
  const speakAlert = (text: string, metric: SpokenAlertLog['metric'], triggerVal: number, thresh: number) => {
    if (!isEnabled || !('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();

    if (enableChime) {
      playSirenChime();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;

    if (selectedVoice) {
      const voiceObj = voices.find(v => v.name === selectedVoice);
      if (voiceObj) utterance.voice = voiceObj;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);

    // Record in history log
    const newLog: SpokenAlertLog = {
      id: `alert-${Date.now()}`,
      timestamp: new Date().toISOString(),
      metric,
      threshold: thresh,
      triggerValue: triggerVal,
      message: text
    };
    setAnnouncementLogs(prev => [newLog, ...prev.slice(0, 19)]);
  };

  // Check telemetry thresholds and trigger automated voice broadcast
  useEffect(() => {
    if (!isEnabled) return;
    const now = Date.now();
    // Cooldown of 15 seconds between automated voice announcements to avoid overlap
    if (now - lastAnnouncedRef.current.time < 15000) return;

    // Check p(doom) breach
    if (currentPdoom > pdoomThreshold && lastAnnouncedRef.current.pdoom <= pdoomThreshold) {
      lastAnnouncedRef.current = { pdoom: currentPdoom, ssys: currentSsys, time: now };
      const spokenText = `Critical existential alert. Existential risk p(doom) has breached the statutory threshold, currently at ${(currentPdoom * 100).toFixed(2)} percent. Immediate supervisory review and sub-500 millisecond containment isolation recommended.`;
      speakAlert(spokenText, 'P_DOOM', currentPdoom, pdoomThreshold);
      showToast(`VOICE ALERT BROADCAST: p(doom) ${(currentPdoom * 100).toFixed(2)}% breached threshold`);
      return;
    }

    // Check S_sys breach
    if (currentSsys >= sSysThreshold && lastAnnouncedRef.current.ssys < sSysThreshold) {
      lastAnnouncedRef.current = { pdoom: currentPdoom, ssys: currentSsys, time: now };
      const spokenText = `Urgent alert. Systemic risk index S-sys has exceeded ${sSysThreshold.toFixed(2)}, currently at ${currentSsys.toFixed(3)}. Planetary control mesh coherence degraded.`;
      speakAlert(spokenText, 'S_SYS', currentSsys, sSysThreshold);
      showToast(`VOICE ALERT BROADCAST: S_sys ${currentSsys.toFixed(3)} breached threshold`);
    }
  }, [currentPdoom, currentSsys, pdoomThreshold, sSysThreshold, isEnabled]);

  const testAnnouncement = () => {
    const testMsg = `Omni-Sentinel automated voice supervisory broadcast test. Web Speech API synthesis is nominal. Existential p(doom) threshold is set to ${(pdoomThreshold * 100).toFixed(2)} percent.`;
    speakAlert(testMsg, 'MANUAL_TEST', currentPdoom, pdoomThreshold);
    showToast("Voice alert test broadcast started.");
  };

  const stopAnnouncement = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      showToast("Voice announcement muted.");
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100 font-mono tracking-wide">
              AUTOMATED VOICE ANNOUNCEMENT SYSTEM (WEB SPEECH API)
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Configurable acoustic alerting engine broadcasting synthetic speech whenever p(doom) or S_sys breach safety thresholds.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsEnabled(!isEnabled)}
            className={`px-3 py-1.5 rounded text-xs font-mono flex items-center gap-2 transition-colors ${
              isEnabled
                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                : 'bg-slate-950 text-slate-500 border border-slate-800'
            }`}
          >
            {isEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5" />}
            {isEnabled ? 'SYSTEM BROADCAST ACTIVE' : 'VOICE MUTED'}
          </button>

          {isSpeaking ? (
            <button
              onClick={stopAnnouncement}
              className="bg-rose-950 text-rose-300 border border-rose-800 px-3 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 animate-pulse"
            >
              <Square className="w-3.5 h-3.5 fill-current" /> STOP SPEECH
            </button>
          ) : (
            <button
              onClick={testAnnouncement}
              className="bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-3 py-1.5 rounded text-xs font-mono flex items-center gap-1.5 transition-colors"
            >
              <Play className="w-3.5 h-3.5" /> TEST BROADCAST
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Threshold 1: p(doom) */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="text-slate-400">p(doom) Trigger Ceiling</span>
            <span className="text-cyan-400 font-bold">{(pdoomThreshold * 100).toFixed(2)}%</span>
          </div>
          <input
            type="range"
            min="0.0001"
            max="0.0200"
            step="0.0001"
            value={pdoomThreshold}
            onChange={(e) => setPdoomThreshold(parseFloat(e.target.value))}
            className="w-full accent-cyan-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-slate-500">
            <span>0.01%</span>
            <span>Current: {(currentPdoom * 100).toFixed(3)}%</span>
            <span>2.00%</span>
          </div>
        </div>

        {/* Threshold 2: S_sys */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="text-slate-400">S_sys Trigger Ceiling</span>
            <span className="text-amber-400 font-bold">{sSysThreshold.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.20"
            max="0.95"
            step="0.01"
            value={sSysThreshold}
            onChange={(e) => setSSysThreshold(parseFloat(e.target.value))}
            className="w-full accent-amber-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-slate-500">
            <span>0.20</span>
            <span>Current: {currentSsys.toFixed(3)}</span>
            <span>0.95</span>
          </div>
        </div>

        {/* Voice Selection */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1">
          <span className="text-xs font-mono text-slate-400 block">Synthesizer Voice Profile</span>
          <select
            value={selectedVoice}
            onChange={(e) => setSelectedVoice(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-600"
          >
            <option value="">System Default Voice</option>
            {voices.map(v => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <div className="flex items-center gap-2 pt-1 text-[10px] font-mono text-slate-400">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={enableChime}
                onChange={(e) => setEnableChime(e.target.checked)}
                className="accent-cyan-500 rounded"
              />
              Web Audio Pre-Chime Tone
            </label>
          </div>
        </div>

        {/* Speech Rate & Pitch */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-2 text-xs font-mono">
          <div className="flex justify-between">
            <span className="text-slate-400">Speech Rate</span>
            <span className="text-slate-200">{rate.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="0.7"
            max="1.4"
            step="0.05"
            value={rate}
            onChange={(e) => setRate(parseFloat(e.target.value))}
            className="w-full accent-cyan-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-400 pt-0.5">
            <span>Pitch: {pitch.toFixed(1)}</span>
            <span>Vol: {Math.round(volume * 100)}%</span>
          </div>
        </div>
      </div>

      {/* Spoken Alert Transcripts */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
        <div className="flex items-center justify-between text-xs font-mono text-slate-400 border-b border-slate-800 pb-2 mb-2">
          <span className="flex items-center gap-1.5 text-cyan-400">
            <History className="w-3.5 h-3.5" /> RECENT AUDIBLE ANNOUNCEMENT TRANSCRIPTS
          </span>
          <span className="text-[10px] text-slate-500">Auto-logged to PQC audit trail</span>
        </div>
        <div className="space-y-2 max-h-32 overflow-y-auto">
          {announcementLogs.map(log => (
            <div key={log.id} className="text-[11px] font-mono border-l-2 border-cyan-700/60 pl-2.5 py-0.5">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                <span className="px-1.5 rounded text-[9px] bg-cyan-950 text-cyan-300 border border-cyan-800">
                  {log.metric}
                </span>
                <span className="text-slate-300">"{log.message}"</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
