import React, { useCallback, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Mic, MicOff, Languages } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  useVoiceDictation,
  VOICE_DICTATION_LANG_KEY,
  VOICE_DICTATION_LANGS,
  DEVANAGARI,
  translateTextToEnglish,
} from '@/hooks/useVoiceDictation';

interface VoiceInputProps extends React.ComponentProps<'input'> {
  onValueChange?: (value: string) => void;
  voiceMode?: 'verbatim' | 'translate_english' | 'clinical_hindi';
}

/**
 * Single-line dictation input. Shares the same engine as <Textarea /> so the
 * chosen dictation language is remembered and Hindi/Marathi speech is converted
 * into English by default.
 */
const VoiceInput = React.forwardRef<HTMLInputElement, VoiceInputProps>(
  ({ className, value, onChange, onValueChange, voiceMode = 'translate_english', ...props }, ref) => {
    const latestValueRef = useRef<string>((value as string) || '');
    latestValueRef.current = (value as string) || '';
    const [isTranslating, setIsTranslating] = useState(false);

    const [langIdx, setLangIdx] = useState<number>(() => {
      try {
        const stored = window.localStorage.getItem(VOICE_DICTATION_LANG_KEY);
        const i = VOICE_DICTATION_LANGS.findIndex((l) => l.code === stored);
        return i >= 0 ? i : 0;
      } catch {
        return 0;
      }
    });

    const emit = useCallback(
      (next: string) => {
        latestValueRef.current = next;
        if (onValueChange) {
          onValueChange(next);
        } else if (onChange) {
          onChange({ target: { value: next } } as React.ChangeEvent<HTMLInputElement>);
        }
      },
      [onChange, onValueChange]
    );

    const { isListening, isSupported, isNormalizing, toggle } = useVoiceDictation({
      lang: VOICE_DICTATION_LANGS[langIdx].code,
      mode: voiceMode,
      getCurrentValue: () => latestValueRef.current,
      onAppend: emit,
    });

    const cycleLang = () => {
      const next = (langIdx + 1) % VOICE_DICTATION_LANGS.length;
      setLangIdx(next);
      try {
        window.localStorage.setItem(VOICE_DICTATION_LANG_KEY, VOICE_DICTATION_LANGS[next].code);
      } catch {
        /* storage unavailable — in-memory selection still applies */
      }
    };

    const handleManualTranslate = async () => {
      const textToTranslate = latestValueRef.current;
      if (!textToTranslate.trim()) return;
      setIsTranslating(true);
      try {
        const translated = await translateTextToEnglish(textToTranslate);
        if (translated && translated !== textToTranslate) {
          emit(translated);
          toast.success('Translated to English');
        }
      } catch (err: any) {
        toast.error('Translation failed', { description: err?.message || 'Error converting text' });
      } finally {
        setIsTranslating(false);
      }
    };

    const hasDevanagari = DEVANAGARI.test(String(value || ''));

    return (
      <div className="relative">
        <Input
          ref={ref}
          className={cn(isSupported ? (hasDevanagari ? 'pr-32' : 'pr-16') : (hasDevanagari ? 'pr-20' : 'pr-9'), className)}
          value={value}
          onChange={(e) => {
            latestValueRef.current = e.target.value;
            onChange?.(e);
          }}
          {...props}
        />
        <div className="absolute top-1/2 right-1 -translate-y-1/2 flex items-center gap-1">
          {hasDevanagari && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isTranslating}
              onClick={handleManualTranslate}
              title="Translate Hindi / Marathi to English"
              className="h-6 px-1.5 text-[10px] gap-1 bg-primary/10 hover:bg-primary/20 text-primary"
            >
              {isTranslating ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Languages className="h-2.5 w-2.5" />}
              EN
            </Button>
          )}
          {isSupported && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isListening}
                className="h-7 min-w-[26px] px-1 text-[10px] font-semibold text-muted-foreground"
                onClick={cycleLang}
                title={
                  VOICE_DICTATION_LANGS[langIdx].code === 'en-IN'
                    ? 'Dictation language: English (click to switch)'
                    : `Dictation language: ${VOICE_DICTATION_LANGS[langIdx].label} (translates to English)`
                }
              >
                {VOICE_DICTATION_LANGS[langIdx].short}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={cn(
                  'h-7 w-7',
                  isListening && 'text-destructive animate-pulse'
                )}
                onClick={toggle}
                disabled={isNormalizing}
                title={
                  isNormalizing
                    ? 'Translating dictation to English…'
                    : isListening
                      ? 'Stop dictation'
                      : 'Start voice dictation'
                }
              >
                {isNormalizing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                ) : isListening ? (
                  <MicOff className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }
);

VoiceInput.displayName = 'VoiceInput';

export { VoiceInput };
