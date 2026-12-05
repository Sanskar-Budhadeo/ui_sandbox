import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { findMatchingCommand, VoiceCommand } from '@/doctor/config/voiceCommands';

export type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking' | 'error';

export interface VoiceSettings {
  enabled: boolean;
  wakeWord: string;
  volume: number;
  speechRate: number;
  confirmationEnabled: boolean;
  silenceThreshold: number; // milliseconds
  pushToTalk: boolean;
}

const DEFAULT_SETTINGS: VoiceSettings = {
  enabled: false,
  wakeWord: 'hey medikno',
  volume: 0.8,
  speechRate: 1.0,
  confirmationEnabled: true,
  silenceThreshold: 1500, // 1.5 seconds
  pushToTalk: false
};

const COMMAND_TIMEOUT = 20000; // 20 seconds (increased from 10s)
const MAX_ALTERNATIVES = 3;

export function useDoctorVoice() {
  const navigate = useNavigate();
  const location = useLocation();
  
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
  
  // New refs for buffer and silence detection
  const transcriptBufferRef = useRef<string>('');
  const silenceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSpeechTimeRef = useRef<number>(Date.now());
  // Guards so a stopped agent can never resurrect itself.
  const enabledRef = useRef(false);
  const restartCountRef = useRef(0);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);


  // Load settings from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('voiceSettings');
      if (saved) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) });
      }
    } catch (e) {
      console.error('Error loading voice settings:', e);
    }
  }, []);

  // Check browser support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }
    synthRef.current = window.speechSynthesis;
  }, []);

  // Save settings
  const updateSettings = useCallback((newSettings: Partial<VoiceSettings>) => {
    setSettings(prev => {
      const updated = { ...prev, ...newSettings };
      localStorage.setItem('voiceSettings', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Clear all timeouts
  const clearAllTimeouts = useCallback(() => {
    if (wakeWordTimeoutRef.current) {
      clearTimeout(wakeWordTimeoutRef.current);
      wakeWordTimeoutRef.current = null;
    }
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
  }, []);

  // Text-to-speech
  const speak = useCallback((text: string) => {
    if (!settings.confirmationEnabled || !synthRef.current) return;
    
    // Cancel any ongoing speech
    synthRef.current.cancel();
    
    setState('speaking');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = settings.speechRate;
    utterance.volume = settings.volume;
    utterance.onend = () => setState('idle');
    utterance.onerror = () => setState('idle');
    synthRef.current.speak(utterance);
  }, [settings.confirmationEnabled, settings.speechRate, settings.volume]);

  // Execute command
  const executeCommand = useCallback(async (command: VoiceCommand) => {
    setLastCommand(command.confirmation);
    
    switch (command.action) {
      case 'navigate':
        if (command.route) {
          speak(command.confirmation);
          navigate(command.route);
        }
        break;
        
      case 'action':
        speak(command.confirmation);
        switch (command.actionType) {
          case 'signout':
            await supabase.auth.signOut({ scope: 'local' });
            navigate('/doctor/login');
            break;
          case 'back':
            window.history.back();
            break;
          case 'refresh':
            window.location.reload();
            break;
          case 'stop':
            stopListening();
            break;
        }
        break;
        
      case 'scroll':
        speak(command.confirmation);
        switch (command.actionType) {
          case 'down':
            window.scrollBy({ top: 400, behavior: 'smooth' });
            break;
          case 'up':
            window.scrollBy({ top: -400, behavior: 'smooth' });
            break;
          case 'top':
            window.scrollTo({ top: 0, behavior: 'smooth' });
            break;
        }
        break;
        
      case 'help':
        speak(command.confirmation);
        setShowOverlay(true);
        break;
    }
  }, [navigate, speak]);

  // AI fallback for unrecognized commands
  const interpretWithAI = useCallback(async (text: string) => {
    setState('processing');
    
    try {
      const { data, error } = await supabase.functions.invoke('voice-command-interpreter', {
        body: { transcript: text, currentPage: location.pathname }
      });

      if (error) throw error;

      if (data.intent === 'navigate' && data.route) {
        speak(data.confirmation);
        navigate(data.route);
        setLastCommand(data.confirmation);
      } else if (data.intent === 'action' && data.target) {
        speak(data.confirmation);
        switch (data.target) {
          case 'signout':
            await supabase.auth.signOut({ scope: 'local' });
            navigate('/doctor/login');
            break;
          case 'back':
            window.history.back();
            break;
          case 'refresh':
            window.location.reload();
            break;
          case 'scroll-up':
            window.scrollBy({ top: -400, behavior: 'smooth' });
            break;
          case 'scroll-down':
            window.scrollBy({ top: 400, behavior: 'smooth' });
            break;
          case 'scroll-top':
            window.scrollTo({ top: 0, behavior: 'smooth' });
            break;
          case 'help':
            setShowOverlay(true);
            break;
          case 'stop':
            stopListening();
            break;
        }
        setLastCommand(data.confirmation);
      } else {
        speak(data.confirmation || "I didn't understand that. Try saying 'help' for commands.");
        setLastCommand("Command not recognized");
      }
    } catch (error) {
      console.error('AI interpretation error:', error);
      speak("Sorry, I couldn't process that command.");
      setLastCommand("Error processing command");
    }
    
    setState('idle');
  }, [location.pathname, navigate, speak]);

  // Process the accumulated buffer
  const processBuffer = useCallback(async () => {
    const bufferContent = transcriptBufferRef.current.trim();
    if (!bufferContent) return;
    
    console.log('[Voice] Processing buffer:', bufferContent);
    
    // Clear the buffer
    transcriptBufferRef.current = '';
    setInterimTranscript('');
    setIsWaitingForSpeech(false);
    
    // Remove wake word from transcript if present
    const wakeWordLower = settings.wakeWord.toLowerCase();
    let commandText = bufferContent.toLowerCase();
    
    if (commandText.includes(wakeWordLower)) {
      commandText = commandText.split(wakeWordLower).pop()?.trim() || '';
    }
    
    if (!commandText) return;
    
    setTranscript(commandText);
    isListeningForCommandRef.current = false;
    setShowOverlay(false);
    clearAllTimeouts();
    
    // Try pattern matching first
    const matchedCommand = findMatchingCommand(commandText);
    
    if (matchedCommand) {
      await executeCommand(matchedCommand);
    } else {
      // Fall back to AI interpretation
      await interpretWithAI(commandText);
    }
  }, [settings.wakeWord, executeCommand, interpretWithAI, clearAllTimeouts]);

  // Reset silence timer when speech is detected
  const resetSilenceTimer = useCallback(() => {
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
    }
    
    lastSpeechTimeRef.current = Date.now();
    setIsWaitingForSpeech(true);
    
    // Set up new silence detection
    silenceTimeoutRef.current = setTimeout(() => {
      const timeSinceLastSpeech = Date.now() - lastSpeechTimeRef.current;
      if (timeSinceLastSpeech >= settings.silenceThreshold && transcriptBufferRef.current.trim()) {
        console.log('[Voice] Silence detected, processing buffer');
        processBuffer();
      }
    }, settings.silenceThreshold);
  }, [settings.silenceThreshold, processBuffer]);

  // Process transcript - handles wake word and command accumulation
  const processTranscript = useCallback((text: string, isFinal: boolean) => {
    const normalizedText = text.toLowerCase().trim();
    
    // Show interim results
    setInterimTranscript(text);
    
    // Check for wake word if not already listening for command
    if (!isListeningForCommandRef.current) {
      if (normalizedText.includes(settings.wakeWord)) {
        isListeningForCommandRef.current = true;
        speak("I'm listening");
        setState('listening');
        setShowOverlay(true);
        
        // Extract any command that came after wake word in same utterance
        const commandPart = normalizedText.split(settings.wakeWord).pop()?.trim();
        if (commandPart && commandPart.length > 2) {
          // Wake word + command in same utterance
          transcriptBufferRef.current = commandPart;
          resetSilenceTimer();
        }
        
        // Auto-stop after longer timeout (20 seconds)
        wakeWordTimeoutRef.current = setTimeout(() => {
          if (isListeningForCommandRef.current) {
            // Process whatever we have
            if (transcriptBufferRef.current.trim()) {
              processBuffer();
            }
            isListeningForCommandRef.current = false;
            setShowOverlay(false);
            setState('idle');
            setIsWaitingForSpeech(false);
          }
        }, COMMAND_TIMEOUT);
        
        return;
      }
      return;
    }

    // We're listening for command - accumulate to buffer
    if (isFinal) {
      // Append to buffer instead of replacing
      transcriptBufferRef.current += ' ' + normalizedText;
      transcriptBufferRef.current = transcriptBufferRef.current.trim();
      console.log('[Voice] Buffer updated:', transcriptBufferRef.current);
    }
    
    // Reset silence timer on any speech
    resetSilenceTimer();
  }, [settings.wakeWord, speak, resetSilenceTimer, processBuffer]);

  // Stop listening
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
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    clearAllTimeouts();
    isListeningForCommandRef.current = false;
    transcriptBufferRef.current = '';
    setState('idle');
    setShowOverlay(false);
    setIsWaitingForSpeech(false);
    setInterimTranscript('');
  }, [clearAllTimeouts]);

  // Start listening
  const startListening = useCallback(() => {
    if (!isSupported || !settings.enabled) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    // Never leave an older recognizer running — two live recognizers make the
    // agent react twice to every phrase.
    const previous = recognitionRef.current;
    if (previous) {
      try { previous.onresult = null; previous.onerror = null; previous.onend = null; } catch {}
      try { previous.abort?.(); } catch {}
    }
    enabledRef.current = true;
    restartCountRef.current = 0;

    recognitionRef.current = new SpeechRecognition();
    recognitionRef.current.continuous = true;
    recognitionRef.current.interimResults = true;
    recognitionRef.current.lang = 'en-US';
    recognitionRef.current.maxAlternatives = MAX_ALTERNATIVES;

    recognitionRef.current.onresult = (event: any) => {
      const results = event.results;
      const lastResult = results[results.length - 1];
      
      // Get best alternative
      let bestTranscript = lastResult[0].transcript;
      let bestConfidence = lastResult[0].confidence;
      
      // Check alternatives for better match
      for (let i = 1; i < lastResult.length && i < MAX_ALTERNATIVES; i++) {
        if (lastResult[i].confidence > bestConfidence) {
          bestTranscript = lastResult[i].transcript;
          bestConfidence = lastResult[i].confidence;
        }
      }
      
      processTranscript(bestTranscript, lastResult.isFinal);
    };

    recognitionRef.current.onerror = (event: any) => {
      // Suppress noisy aborted errors (triggered on page nav, cleanup, etc.)
      if (event.error === 'aborted') {
        return;
      }
      console.error('Speech recognition error:', event.error);
      
      // Handle specific errors
      switch (event.error) {
        case 'no-speech':
          // No speech detected - this is normal, don't show error
          break;
        case 'audio-capture':
          setState('error');
          speak("Microphone not available");
          toast.error('No microphone found', {
            description: 'Please connect a microphone or headset and try again.',
          });
          break;
        case 'not-allowed':
          setState('error');
          speak("Microphone permission denied");
          toast.error('Microphone access blocked', {
            description: 'Click the padlock in the address bar, set Microphone to Allow, then reload.',
          });
          break;
        case 'network':
          // Network error - try to restart
          console.log('[Voice] Network error, attempting restart...');
          restartTimerRef.current = setTimeout(() => {
            if (!enabledRef.current || !recognitionRef.current) return;
            try {
              recognitionRef.current.start();
            } catch (e) {
              console.error('Error restarting after network error:', e);
            }
          }, 1000);
          break;
        default:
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
        try { instance.start(); } catch (e) { console.error('Error restarting recognition:', e); }
      }, 300);
    };

    try {
      recognitionRef.current.start();
      setState('idle');
      console.log('[Voice] Recognition started');
    } catch (e) {
      console.error('Error starting recognition:', e);
      setState('error');
    }
  }, [isSupported, settings.enabled, processTranscript, speak]);

  // Toggle voice control
  const toggleVoice = useCallback(() => {
    if (settings.enabled) {
      stopListening();
      updateSettings({ enabled: false });
    } else {
      updateSettings({ enabled: true });
    }
  }, [settings.enabled, stopListening, updateSettings]);

  // Auto-start when enabled
  useEffect(() => {
    if (settings.enabled && isSupported) {
      startListening();
    } else {
      stopListening();
    }
    
    return () => {
      stopListening();
    };
  }, [settings.enabled, isSupported]);

  // Release the microphone when the tab is closed or hidden, so the agent does
  // not stay live behind a closed portal.
  useEffect(() => {
    const release = () => stopListening();
    // Hidden tab: release the mic. Visible again: resume, so the indicator never
    // claims voice is on while recognition is dead.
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

  // Manual trigger (bypass wake word)
  const triggerListening = useCallback(() => {
    isListeningForCommandRef.current = true;
    transcriptBufferRef.current = '';
    speak("I'm listening");
    setState('listening');
    setShowOverlay(true);
    setIsWaitingForSpeech(true);
    
    wakeWordTimeoutRef.current = setTimeout(() => {
      if (isListeningForCommandRef.current) {
        // Process whatever we have
        if (transcriptBufferRef.current.trim()) {
          processBuffer();
        } else {
          isListeningForCommandRef.current = false;
          setShowOverlay(false);
          setState('idle');
          setIsWaitingForSpeech(false);
        }
      }
    }, COMMAND_TIMEOUT);
  }, [speak, processBuffer]);

  // Push-to-talk start
  const startPushToTalk = useCallback(() => {
    if (!settings.pushToTalk) return;
    
    isListeningForCommandRef.current = true;
    transcriptBufferRef.current = '';
    setState('listening');
    setShowOverlay(true);
    setIsWaitingForSpeech(true);
  }, [settings.pushToTalk]);

  // Push-to-talk end
  const endPushToTalk = useCallback(() => {
    if (!settings.pushToTalk) return;
    
    if (transcriptBufferRef.current.trim()) {
      processBuffer();
    } else {
      isListeningForCommandRef.current = false;
      setShowOverlay(false);
      setState('idle');
      setIsWaitingForSpeech(false);
    }
  }, [settings.pushToTalk, processBuffer]);

  return {
    state,
    transcript,
    interimTranscript,
    lastCommand,
    settings,
    isSupported,
    showOverlay,
    isWaitingForSpeech,
    setShowOverlay,
    updateSettings,
    startListening,
    stopListening,
    toggleVoice,
    triggerListening,
    speak,
    startPushToTalk,
    endPushToTalk
  };
}

// Type declarations for Speech Recognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}
