import React, { createContext, useContext, ReactNode, useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

// Re-export types
export interface VoiceCommand {
  patterns: string[];
  action: 'navigate' | 'action' | 'scroll' | 'help';
  route?: string;
  actionType?: string;
  confirmation: string;
}

export type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

export interface VoiceSettings {
  enabled: boolean;
  wakeWord: string;
  volume: number;
  speechRate: number;
  confirmationEnabled: boolean;
  silenceThreshold: number;
  pushToTalk: boolean;
}

const DEFAULT_SETTINGS: VoiceSettings = {
  enabled: false,
  wakeWord: 'hey medikno',
  volume: 0.8,
  speechRate: 1.0,
  confirmationEnabled: true,
  silenceThreshold: 1500,
  pushToTalk: false
};

const COMMAND_TIMEOUT = 20000;
const MAX_ALTERNATIVES = 3;

export interface VoiceNavigationConfig {
  commands: VoiceCommand[];
  role: string;
  signOutRoute: string;
  settingsKey?: string;
}

interface VoiceNavigationContextType {
  state: VoiceState;
  transcript: string;
  interimTranscript: string;
  lastCommand: string;
  settings: VoiceSettings;
  isSupported: boolean;
  showOverlay: boolean;
  isWaitingForSpeech: boolean;
  commands: VoiceCommand[];
  setShowOverlay: (show: boolean) => void;
  updateSettings: (settings: Partial<VoiceSettings>) => void;
  startListening: () => void;
  stopListening: () => void;
  toggleVoice: () => void;
  triggerListening: () => void;
  speak: (text: string) => void;
  startPushToTalk: () => void;
  endPushToTalk: () => void;
  getCommandsByCategory: () => {
    navigation: VoiceCommand[];
    actions: VoiceCommand[];
    scroll: VoiceCommand[];
    help: VoiceCommand[];
  };
}

const VoiceNavigationContext = createContext<VoiceNavigationContextType | null>(null);

// Shared command matcher
function findMatchingCommand(transcript: string, commands: VoiceCommand[]): VoiceCommand | null {
  const normalized = transcript.toLowerCase().trim();

  // Exact match
  for (const cmd of commands) {
    for (const p of cmd.patterns) {
      if (normalized === p) return cmd;
    }
  }

  // Contains match
  for (const cmd of commands) {
    for (const p of cmd.patterns) {
      if (normalized.includes(p) || p.includes(normalized)) return cmd;
    }
  }

  // Fuzzy word overlap
  const words = normalized.split(' ').filter(w => w.length > 2);
  let best: VoiceCommand | null = null;
  let bestScore = 0;

  for (const cmd of commands) {
    for (const p of cmd.patterns) {
      const pWords = p.split(' ').filter(w => w.length > 2);
      const overlap = words.filter(w => pWords.some(pw => pw.includes(w) || w.includes(pw)));
      const score = overlap.length / Math.max(pWords.length, 1);
      if (score > bestScore && score >= 0.5) {
        bestScore = score;
        best = cmd;
      }
    }
  }

  return best;
}

// Common action commands appended to every config
const COMMON_COMMANDS: VoiceCommand[] = [
  { patterns: ['go back', 'back', 'previous page'], action: 'action', actionType: 'back', confirmation: 'Going back' },
  { patterns: ['refresh', 'reload', 'refresh page'], action: 'action', actionType: 'refresh', confirmation: 'Refreshing page' },
  { patterns: ['scroll down', 'page down', 'down'], action: 'scroll', actionType: 'down', confirmation: 'Scrolling down' },
  { patterns: ['scroll up', 'page up', 'up'], action: 'scroll', actionType: 'up', confirmation: 'Scrolling up' },
  { patterns: ['scroll to top', 'go to top', 'top of page'], action: 'scroll', actionType: 'top', confirmation: 'Scrolling to top' },
  { patterns: ['help', 'what can i say', 'commands', 'show commands', 'voice commands'], action: 'help', confirmation: 'Here are the available commands' },
  { patterns: ['stop listening', 'pause', 'stop', 'mute', 'disable voice'], action: 'action', actionType: 'stop', confirmation: 'Voice control paused' },
];

export function VoiceNavigationProvider({ children, config }: { children: ReactNode; config: VoiceNavigationConfig }) {
  const navigate = useNavigate();
  const location = useLocation();

  const allCommands = [...config.commands, ...COMMON_COMMANDS];
  const settingsKey = config.settingsKey || `voiceSettings_${config.role}`;

  const [state, setState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastCommand, setLastCommand] = useState('');
  const [settings, setSettings] = useState<VoiceSettings>(DEFAULT_SETTINGS);
  const [isSupported, setIsSupported] = useState(true);
  const [showOverlay, setShowOverlay] = useState(false);
  const [isWaitingForSpeech, setIsWaitingForSpeech] = useState(false);

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const isListeningForCommandRef = useRef(false);
  const wakeWordTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const transcriptBufferRef = useRef('');
  const silenceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSpeechTimeRef = useRef(Date.now());
  // Guards so a stopped agent can never resurrect itself.
  const enabledRef = useRef(false);
  const restartCountRef = useRef(0);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);


  useEffect(() => {
    try {
      const saved = localStorage.getItem(settingsKey);
      if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) });
    } catch {}
  }, [settingsKey]);

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setIsSupported(false); return; }
    synthRef.current = window.speechSynthesis;
  }, []);

  const updateSettings = useCallback((s: Partial<VoiceSettings>) => {
    setSettings(prev => {
      const updated = { ...prev, ...s };
      localStorage.setItem(settingsKey, JSON.stringify(updated));
      return updated;
    });
  }, [settingsKey]);

  const clearAllTimeouts = useCallback(() => {
    if (wakeWordTimeoutRef.current) { clearTimeout(wakeWordTimeoutRef.current); wakeWordTimeoutRef.current = null; }
    if (silenceTimeoutRef.current) { clearTimeout(silenceTimeoutRef.current); silenceTimeoutRef.current = null; }
  }, []);

  const speak = useCallback((text: string) => {
    if (!settings.confirmationEnabled || !synthRef.current) return;
    synthRef.current.cancel();
    setState('speaking');
    const u = new SpeechSynthesisUtterance(text);
    u.rate = settings.speechRate;
    u.volume = settings.volume;
    u.onend = () => setState('idle');
    u.onerror = () => setState('idle');
    synthRef.current.speak(u);
  }, [settings.confirmationEnabled, settings.speechRate, settings.volume]);

  const stopListening = useCallback(() => {
    // Detach handlers first so the browser's own end/error events cannot
    // restart a recognizer we are deliberately shutting down.
    enabledRef.current = false;
    if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null; }
    restartCountRef.current = 0;
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try { rec.onresult = null; rec.onerror = null; rec.onend = null; rec.onstart = null; } catch {}
      try { rec.abort?.(); } catch {}
      try { rec.stop?.(); } catch {}
    }
    if (synthRef.current) synthRef.current.cancel();
    clearAllTimeouts();
    isListeningForCommandRef.current = false;
    transcriptBufferRef.current = '';
    setState('idle');
    setShowOverlay(false);
    setIsWaitingForSpeech(false);
    setInterimTranscript('');
  }, [clearAllTimeouts]);

  const executeCommand = useCallback(async (command: VoiceCommand) => {
    setLastCommand(command.confirmation);
    switch (command.action) {
      case 'navigate':
        if (command.route) { speak(command.confirmation); navigate(command.route); }
        break;
      case 'action':
        speak(command.confirmation);
        switch (command.actionType) {
          case 'signout':
            await supabase.auth.signOut({ scope: 'local' });
            navigate(config.signOutRoute);
            break;
          case 'back': window.history.back(); break;
          case 'refresh': window.location.reload(); break;
          case 'stop': stopListening(); break;
        }
        break;
      case 'scroll':
        speak(command.confirmation);
        switch (command.actionType) {
          case 'down': window.scrollBy({ top: 400, behavior: 'smooth' }); break;
          case 'up': window.scrollBy({ top: -400, behavior: 'smooth' }); break;
          case 'top': window.scrollTo({ top: 0, behavior: 'smooth' }); break;
        }
        break;
      case 'help':
        speak(command.confirmation);
        setShowOverlay(true);
        break;
    }
  }, [navigate, speak, config.signOutRoute, stopListening]);

  const interpretWithAI = useCallback(async (text: string) => {
    setState('processing');
    try {
      const { data, error } = await supabase.functions.invoke('voice-command-interpreter', {
        body: { transcript: text, currentPage: location.pathname, role: config.role }
      });
      if (error) throw error;

      if (data.intent === 'navigate' && data.route) {
        speak(data.confirmation); navigate(data.route); setLastCommand(data.confirmation);
      } else if (data.intent === 'action' && data.target) {
        speak(data.confirmation);
        switch (data.target) {
          case 'signout': await supabase.auth.signOut({ scope: 'local' }); navigate(config.signOutRoute); break;
          case 'back': window.history.back(); break;
          case 'refresh': window.location.reload(); break;
          case 'scroll-up': window.scrollBy({ top: -400, behavior: 'smooth' }); break;
          case 'scroll-down': window.scrollBy({ top: 400, behavior: 'smooth' }); break;
          case 'scroll-top': window.scrollTo({ top: 0, behavior: 'smooth' }); break;
          case 'help': setShowOverlay(true); break;
          case 'stop': stopListening(); break;
        }
        setLastCommand(data.confirmation);
      } else {
        speak(data.confirmation || "I didn't understand that. Try saying 'help' for commands.");
        setLastCommand("Command not recognized");
      }
    } catch {
      speak("Sorry, I couldn't process that command.");
      setLastCommand("Error processing command");
    }
    setState('idle');
  }, [location.pathname, navigate, speak, config.role, config.signOutRoute, stopListening]);

  const processBuffer = useCallback(async () => {
    const buf = transcriptBufferRef.current.trim();
    if (!buf) return;
    transcriptBufferRef.current = '';
    setInterimTranscript('');
    setIsWaitingForSpeech(false);

    const wl = settings.wakeWord.toLowerCase();
    let cmdText = buf.toLowerCase();
    if (cmdText.includes(wl)) cmdText = cmdText.split(wl).pop()?.trim() || '';
    if (!cmdText) return;

    setTranscript(cmdText);
    isListeningForCommandRef.current = false;
    setShowOverlay(false);
    clearAllTimeouts();

    const matched = findMatchingCommand(cmdText, allCommands);
    if (matched) await executeCommand(matched);
    else await interpretWithAI(cmdText);
  }, [settings.wakeWord, allCommands, executeCommand, interpretWithAI, clearAllTimeouts]);

  const resetSilenceTimer = useCallback(() => {
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
    lastSpeechTimeRef.current = Date.now();
    setIsWaitingForSpeech(true);
    silenceTimeoutRef.current = setTimeout(() => {
      if (Date.now() - lastSpeechTimeRef.current >= settings.silenceThreshold && transcriptBufferRef.current.trim()) {
        processBuffer();
      }
    }, settings.silenceThreshold);
  }, [settings.silenceThreshold, processBuffer]);

  const processTranscript = useCallback((text: string, isFinal: boolean) => {
    const normalized = text.toLowerCase().trim();
    setInterimTranscript(text);

    if (!isListeningForCommandRef.current) {
      if (normalized.includes(settings.wakeWord)) {
        isListeningForCommandRef.current = true;
        speak("I'm listening");
        setState('listening');
        setShowOverlay(true);
        const cmdPart = normalized.split(settings.wakeWord).pop()?.trim();
        if (cmdPart && cmdPart.length > 2) {
          transcriptBufferRef.current = cmdPart;
          resetSilenceTimer();
        }
        wakeWordTimeoutRef.current = setTimeout(() => {
          if (isListeningForCommandRef.current) {
            if (transcriptBufferRef.current.trim()) processBuffer();
            isListeningForCommandRef.current = false;
            setShowOverlay(false);
            setState('idle');
            setIsWaitingForSpeech(false);
          }
        }, COMMAND_TIMEOUT);
      }
      return;
    }

    if (isFinal) {
      transcriptBufferRef.current = (transcriptBufferRef.current + ' ' + normalized).trim();
    }
    resetSilenceTimer();
  }, [settings.wakeWord, speak, resetSilenceTimer, processBuffer]);

  const startListening = useCallback(() => {
    if (!isSupported || !settings.enabled) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    // Never leave an older recognizer running — two live recognizers make the
    // agent react twice to every phrase.
    const previous = recognitionRef.current;
    if (previous) {
      try { previous.onresult = null; previous.onerror = null; previous.onend = null; } catch {}
      try { previous.abort?.(); } catch {}
    }
    enabledRef.current = true;
    restartCountRef.current = 0;

    recognitionRef.current = new SR();
    recognitionRef.current.continuous = true;
    recognitionRef.current.interimResults = true;
    recognitionRef.current.lang = 'en-US';
    recognitionRef.current.maxAlternatives = MAX_ALTERNATIVES;

    recognitionRef.current.onresult = (event: any) => {
      const last = event.results[event.results.length - 1];
      let best = last[0].transcript;
      let bestConf = last[0].confidence;
      for (let i = 1; i < last.length && i < MAX_ALTERNATIVES; i++) {
        if (last[i].confidence > bestConf) { best = last[i].transcript; bestConf = last[i].confidence; }
      }
      processTranscript(best, last.isFinal);
    };

    recognitionRef.current.onerror = (e: any) => {
      if (e.error === 'network') {
        restartTimerRef.current = setTimeout(() => {
          if (!enabledRef.current) return;
          try { recognitionRef.current?.start(); } catch {}
        }, 1000);
      } else if (e.error !== 'no-speech') {
        setState('error');
      }
    };

    const instance = recognitionRef.current;
    recognitionRef.current.onend = () => {
      // Only the current instance may restart, only while still enabled, and
      // only a bounded number of times so a failing mic cannot loop forever.
      if (!enabledRef.current || recognitionRef.current !== instance) return;
      if (restartCountRef.current >= 20) { setState('error'); return; }
      restartCountRef.current += 1;
      restartTimerRef.current = setTimeout(() => {
        if (!enabledRef.current || recognitionRef.current !== instance) return;
        try { instance.start(); } catch {}
      }, 300);
    };

    try { recognitionRef.current.start(); setState('idle'); } catch { setState('error'); }
  }, [isSupported, settings.enabled, processTranscript]);

  const toggleVoice = useCallback(() => {
    if (settings.enabled) { stopListening(); updateSettings({ enabled: false }); }
    else updateSettings({ enabled: true });
  }, [settings.enabled, stopListening, updateSettings]);

  useEffect(() => {
    if (settings.enabled && isSupported) startListening();
    else stopListening();
    return () => { stopListening(); };
  }, [settings.enabled, isSupported]);

  // Release the microphone when the tab is closed or hidden, so the agent does
  // not stay live behind a closed portal.
  useEffect(() => {
    const release = () => stopListening();
    // Hidden tab: release the mic. Visible again: resume listening.
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopListening();
      } else if (settings.enabled && isSupported) {
        startListening();
      }
    };
    window.addEventListener('pagehide', release);
    window.addEventListener('beforeunload', release);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', release);
      window.removeEventListener('beforeunload', release);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [stopListening, startListening, settings.enabled, isSupported]);

  const triggerListening = useCallback(() => {
    isListeningForCommandRef.current = true;
    transcriptBufferRef.current = '';
    speak("I'm listening");
    setState('listening');
    setShowOverlay(true);
    setIsWaitingForSpeech(true);
    wakeWordTimeoutRef.current = setTimeout(() => {
      if (isListeningForCommandRef.current) {
        if (transcriptBufferRef.current.trim()) processBuffer();
        else { isListeningForCommandRef.current = false; setShowOverlay(false); setState('idle'); setIsWaitingForSpeech(false); }
      }
    }, COMMAND_TIMEOUT);
  }, [speak, processBuffer]);

  const startPushToTalk = useCallback(() => {
    if (!settings.pushToTalk) return;
    isListeningForCommandRef.current = true;
    transcriptBufferRef.current = '';
    setState('listening');
    setShowOverlay(true);
    setIsWaitingForSpeech(true);
  }, [settings.pushToTalk]);

  const endPushToTalk = useCallback(() => {
    if (!settings.pushToTalk) return;
    if (transcriptBufferRef.current.trim()) processBuffer();
    else { isListeningForCommandRef.current = false; setShowOverlay(false); setState('idle'); setIsWaitingForSpeech(false); }
  }, [settings.pushToTalk, processBuffer]);

  const getCommandsByCat = useCallback(() => ({
    navigation: allCommands.filter(c => c.action === 'navigate'),
    actions: allCommands.filter(c => c.action === 'action'),
    scroll: allCommands.filter(c => c.action === 'scroll'),
    help: allCommands.filter(c => c.action === 'help'),
  }), [allCommands]);

  return (
    <VoiceNavigationContext.Provider value={{
      state, transcript, interimTranscript, lastCommand, settings, isSupported,
      showOverlay, isWaitingForSpeech, commands: allCommands,
      setShowOverlay, updateSettings, startListening, stopListening, toggleVoice,
      triggerListening, speak, startPushToTalk, endPushToTalk, getCommandsByCategory: getCommandsByCat,
    }}>
      {children}
    </VoiceNavigationContext.Provider>
  );
}

export function useVoiceNavigation() {
  const ctx = useContext(VoiceNavigationContext);
  if (!ctx) throw new Error('useVoiceNavigation must be used within a VoiceNavigationProvider');
  return ctx;
}
