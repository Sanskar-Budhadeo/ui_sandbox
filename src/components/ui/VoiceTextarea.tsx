import React, { useRef, useState } from 'react';
import { Textarea, TextareaProps } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Loader2, Mic, MicOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useVoiceDictation,
  VOICE_DICTATION_LANG_KEY,
  VOICE_DICTATION_LANGS,
} from '@/hooks/useVoiceDictation';
import { expandDotPhrase } from '@/hooks/useDotPhrases';

interface VoiceTextareaProps extends TextareaProps {
  onValueChange?: (value: string) => void;
  voiceMode?: 'verbatim' | 'translate_english' | 'clinical_hindi';
}

const VoiceTextarea = React.forwardRef<HTMLTextAreaElement, VoiceTextareaProps>(
  ({ className, value, onChange, onValueChange, voiceMode = 'translate_english', ...props }, ref) => {
    const valueRef = useRef<string>((value as string) || '');
    valueRef.current = (value as string) || '';

    const [langIdx, setLangIdx] = useState<number>(() => {
      try {
        const stored = window.localStorage.getItem(VOICE_DICTATION_LANG_KEY);
        const i = VOICE_DICTATION_LANGS.findIndex((l) => l.code === stored);
        return i >= 0 ? i : 0;
      } catch {
        return 0;
      }
    });

    const { isListening, isNormalizing, toggle } = useVoiceDictation({
      lang: VOICE_DICTATION_LANGS[langIdx].code,
      mode: voiceMode,
      getCurrentValue: () => valueRef.current,
      onAppend: (nextVal) => {
        const { newText } = expandDotPhrase(nextVal);
        valueRef.current = newText;
        if (onValueChange) {
          onValueChange(newText);
        } else if (onChange) {
          onChange({
            target: { value: newText },
          } as React.ChangeEvent<HTMLTextAreaElement>);
        }
      },
    });

    const cycleLang = () => {
      const next = (langIdx + 1) % VOICE_DICTATION_LANGS.length;
      setLangIdx(next);
      try {
        window.localStorage.setItem(VOICE_DICTATION_LANG_KEY, VOICE_DICTATION_LANGS[next].code);
      } catch {}
    };

    return (
      <div className="relative">
        <Textarea
          ref={ref}
          className={cn('pr-16', className)}
          value={value}
          onChange={onChange}
          disableVoice
          {...props}
        />
        <button
          type="button"
          onClick={cycleLang}
          disabled={isListening}
          title={
            VOICE_DICTATION_LANGS[langIdx].code === 'en-IN'
              ? 'Dictation language: English (click to switch)'
              : `Dictation language: ${VOICE_DICTATION_LANGS[langIdx].label} (translates to English)`
          }
          className="absolute top-1 right-10 z-10 h-7 min-w-[28px] px-1 inline-flex items-center justify-center rounded-md text-[10px] font-semibold text-muted-foreground hover:bg-muted transition-colors disabled:opacity-40"
        >
          {VOICE_DICTATION_LANGS[langIdx].short}
        </button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn(
            'absolute top-1 right-1 h-7 w-7',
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
      </div>
    );
  }
);

VoiceTextarea.displayName = 'VoiceTextarea';

export { VoiceTextarea };
