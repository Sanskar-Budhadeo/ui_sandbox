import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
  ensureMicrophoneAccess,
  describeSpeechRecognitionError,
} from '@/lib/media/microphone';


export const DEVANAGARI = /[\u0900-\u097F]/;

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [i: number]: { isFinal: boolean; 0: { transcript: string } };
  };
  resultIndex: number;
}

export interface UseVoiceDictationOptions {
  /** Called with the newly-appended full string whenever a new final phrase arrives. */
  onAppend: (nextValue: string) => void;
  /** Returns the current committed text; called synchronously on each final. */
  getCurrentValue: () => string;
  lang?: string;
  /** Translation and script normalization mode */
  mode?: 'verbatim' | 'translate_english' | 'clinical_hindi';
}

export interface UseVoiceDictationResult {
  isListening: boolean;
  isSupported: boolean;
  /** True while a Hindi/Marathi dictation is being converted back to Devanagari or translated. */
  isNormalizing: boolean;
  start: () => void;
  stop: () => void;
  toggle: () => void;
}

/**
 * Translates a given text (Hindi/Marathi/Hinglish) to English using the
 * normalize-dictation edge function.
 */
export async function translateTextToEnglish(text: string, lang?: string): Promise<string> {
  const clean = (text || '').trim();
  if (!clean) return '';
  const { data, error } = await supabase.functions.invoke('normalize-dictation', {
    body: { text: clean, lang: lang || 'hi-IN', mode: 'translate_english' },
  });
  if (error) throw error;
  return typeof data?.text === 'string' ? data.text.trim() : clean;
}

/**
 * Single source of truth for browser SpeechRecognition dictation.
 *
 * Handles subtle bugs that used to be duplicated across voice inputs:
 *  1. Continuous-mode engines re-emit already-finalized results on later
 *     `onresult` events. We guard with `committedIndicesRef` so each final
 *     result index is appended exactly once.
 *  2. React closures capturing `value` go stale between events. We read the
 *     latest committed text through `getCurrentValue()` on every event.
 *
 * On stop / end / error the session index is reset so the next start begins
 * a fresh dedup window.
 */
export const VOICE_DICTATION_LANG_KEY = 'medikno.voiceDictationLang';
export const VOICE_DICTATION_LANGS: { code: string; label: string; short: string }[] = [
  { code: 'en-IN', label: 'English (India)', short: 'EN' },
  { code: 'hi-IN', label: 'हिन्दी', short: 'हि' },
  { code: 'mr-IN', label: 'मराठी', short: 'मर' },
];

function readStoredLang(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(VOICE_DICTATION_LANG_KEY);
  } catch {
    return null;
  }
}

export function useVoiceDictation({
  onAppend,
  getCurrentValue,
  lang,
  mode = 'translate_english',
}: UseVoiceDictationOptions): UseVoiceDictationResult {
  const effectiveLang = lang || readStoredLang() || 'en-IN';
  const [isListening, setIsListening] = useState(false);
  const [isNormalizing, setIsNormalizing] = useState(false);
  const recognitionRef = useRef<any>(null);
  const committedIndicesRef = useRef<Set<number>>(new Set());
  const committedByIndexRef = useRef<Map<number, string>>(new Map());
  const dictatedInSessionRef = useRef(false);
  const stoppedRef = useRef(false);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionBaseRef = useRef('');

  // Keep the latest callbacks in refs so start() doesn't need to re-create
  // when the parent re-renders — otherwise recognition would tear down.
  const onAppendRef = useRef(onAppend);
  onAppendRef.current = onAppend;
  const getCurrentValueRef = useRef(getCurrentValue);
  getCurrentValueRef.current = getCurrentValue;

  const isSupported =
    typeof window !== 'undefined' &&
    !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  /**
   * Normalize script or translate as needed.
   * If mode is translate_english, translates Hindi/Hinglish speech into English.
   * If language is hi-IN/mr-IN and Hinglish was returned, rewrites to Devanagari.
   */
  const normalizeScriptIfNeeded = useCallback(async () => {
    if (!dictatedInSessionRef.current) return;
    dictatedInSessionRef.current = false;

    const current = (getCurrentValueRef.current() || '').trim();
    if (!current) return;

    const isIndianLang = effectiveLang === 'hi-IN' || effectiveLang === 'mr-IN';
    const hasDevanagari = DEVANAGARI.test(current);
    const needsTranslate = mode === 'translate_english' && (isIndianLang || hasDevanagari);
    const needsDevanagari = (isIndianLang || mode === 'clinical_hindi') && !hasDevanagari && mode !== 'translate_english';

    if (!needsTranslate && !needsDevanagari) return;

    setIsNormalizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('normalize-dictation', {
        body: { text: current, lang: effectiveLang, mode },
      });
      const next = typeof data?.text === 'string' ? data.text.trim() : '';
      if (!error && next && next !== current) {
        onAppendRef.current(next);
      }
    } catch {
      /* keep the raw dictation */
    } finally {
      setIsNormalizing(false);
    }
  }, [effectiveLang, mode]);

  const resetSession = useCallback(() => {
    setIsListening(false);
    recognitionRef.current = null;
    committedIndicesRef.current.clear();
    committedByIndexRef.current.clear();
    void normalizeScriptIfNeeded();
  }, [normalizeScriptIfNeeded]);

  const start = useCallback(async () => {
    if (recognitionRef.current) return;
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      toast.error('Voice input is not supported in this browser', {
        description: 'Please use Google Chrome or Microsoft Edge on desktop.',
      });
      return;
    }

    // Ask for the microphone explicitly so the user gets a real prompt and a
    // clear explanation instead of an opaque "Permission denied".
    const access = await ensureMicrophoneAccess();
    if (!access.ok) return;
    if (recognitionRef.current) return;

    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = effectiveLang;

    committedIndicesRef.current.clear();
    committedByIndexRef.current.clear();
    // A pending "stop" timer from the previous session must not mute this one.
    if (stopTimerRef.current) { clearTimeout(stopTimerRef.current); stopTimerRef.current = null; }
    stoppedRef.current = false;
    // Text that existed before this session — the session's dictation is
    // always rebuilt on top of it, so repeated/cumulative engine results
    // (Android Chrome re-sends the whole phrase as new finals) can never
    // be appended twice (KAN-60).
    sessionBaseRef.current = (getCurrentValueRef.current() || '').trim();

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (stoppedRef.current) return;
      const startIndex = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
      let changed = false;
      for (let i = startIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (!res || !res.isFinal) continue;
        const transcript = (res[0]?.transcript || '').trim();
        if (!transcript) continue;
        if (committedByIndexRef.current.get(i) === transcript) continue;
        committedIndicesRef.current.add(i);
        committedByIndexRef.current.set(i, transcript);
        changed = true;
      }
      if (!changed) return;

      // Collapse cumulative/duplicate finals: drop a phrase that is contained
      // in the next one, and skip exact repeats.
      const ordered = Array.from(committedByIndexRef.current.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([, t]) => t);
      const norm = (s: string) => s.toLowerCase().replace(/[.,!?;:]+/g, '').trim();
      const parts: string[] = [];
      for (const t of ordered) {
        const last = parts[parts.length - 1];
        if (last && norm(t).startsWith(norm(last))) { parts[parts.length - 1] = t; continue; }
        if (last && norm(last).endsWith(norm(t))) continue;
        parts.push(t);
      }
      const spoken = parts.join(' ');
      dictatedInSessionRef.current = true;
      const base = sessionBaseRef.current;
      onAppendRef.current(base ? `${base} ${spoken}` : spoken);
    };

    recognition.onerror = (event: { error?: string }) => {
      const described = describeSpeechRecognitionError(event?.error || '');
      if (described) {
        toast.error(described.message, described.hint ? { description: described.hint } : undefined);
      }
      resetSession();
    };
    recognition.onend = resetSession;

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      resetSession();
    }
  }, [effectiveLang, resetSession]);


  const stop = useCallback(() => {
    // Do NOT reset the session here. Chrome/Android often delivers buffered
    // final results *after* stop() but before onend; clearing the per-index
    // dedup map early makes those late results look brand new and the last
    // phrase gets appended a second time (issues #6, #13). `onend`/`onerror`
    // already reset the session once the engine has really finished.
    // Accept late finals briefly, then ignore anything else the engine emits.
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    stopTimerRef.current = setTimeout(() => { stoppedRef.current = true; stopTimerRef.current = null; }, 1200);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        resetSession();
      }
    } else {
      resetSession();
    }
    setIsListening(false);
  }, [resetSession]);

  const toggle = useCallback(() => {
    if (isListening) stop();
    else start();
  }, [isListening, start, stop]);

  return { isListening, isSupported, isNormalizing, start, stop, toggle };
}
