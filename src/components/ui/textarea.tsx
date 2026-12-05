import * as React from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Mic, MicOff, Languages } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  useVoiceDictation,
  VOICE_DICTATION_LANG_KEY,
  VOICE_DICTATION_LANGS,
  DEVANAGARI,
  translateTextToEnglish,
} from "@/hooks/useVoiceDictation"
import { expandDotPhrase } from "@/hooks/useDotPhrases"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Set to true to hide the voice dictation mic button */
  disableVoice?: boolean;
  /** Translation / script normalization mode for voice dictation */
  voiceMode?: 'verbatim' | 'translate_english' | 'clinical_hindi';
  /** Set to false to disable dot macro expansion (e.g. .postpeel) */
  disableDotPhrases?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, disableVoice, voiceMode = 'translate_english', disableDotPhrases, onChange, onInput, onKeyDown, ...props }, ref) => {
    const internalRef = useRef<HTMLTextAreaElement | null>(null);
    const [currentVal, setCurrentVal] = useState<string>(String(props.value || props.defaultValue || ''));
    const [isTranslating, setIsTranslating] = useState(false);

    useEffect(() => {
      if (props.value !== undefined) {
        setCurrentVal(String(props.value));
      }
    }, [props.value]);

    const [langIdx, setLangIdx] = useState<number>(() => {
      try {
        const stored = window.localStorage.getItem(VOICE_DICTATION_LANG_KEY);
        const i = VOICE_DICTATION_LANGS.findIndex((l) => l.code === stored);
        return i >= 0 ? i : 0;
      } catch {
        return 0;
      }
    });

    const combinedRef = useCallback(
      (node: HTMLTextAreaElement | null) => {
        internalRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) (ref as React.MutableRefObject<HTMLTextAreaElement | null>).current = node;
      },
      [ref]
    );

    const applyValueToTextarea = useCallback((nextVal: string) => {
      const el = internalRef.current;
      if (!el) return;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      )?.set;
      nativeSetter?.call(el, nextVal);
      setCurrentVal(nextVal);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, []);

    const { isListening, isSupported, isNormalizing, toggle } = useVoiceDictation({
      lang: VOICE_DICTATION_LANGS[langIdx].code,
      mode: voiceMode,
      getCurrentValue: () => internalRef.current?.value || '',
      onAppend: applyValueToTextarea,
    });

    const showMic = !disableVoice && isSupported;

    const cycleLang = () => {
      const next = (langIdx + 1) % VOICE_DICTATION_LANGS.length;
      setLangIdx(next);
      try {
        window.localStorage.setItem(VOICE_DICTATION_LANG_KEY, VOICE_DICTATION_LANGS[next].code);
      } catch {}
    };

    const handleManualTranslate = async () => {
      const textToTranslate = internalRef.current?.value || currentVal;
      if (!textToTranslate.trim()) return;
      setIsTranslating(true);
      try {
        const translated = await translateTextToEnglish(textToTranslate);
        if (translated && translated !== textToTranslate) {
          applyValueToTextarea(translated);
          toast.success('Translated to English');
        }
      } catch (err: any) {
        toast.error('Translation failed', { description: err?.message || 'Error converting text' });
      } finally {
        setIsTranslating(false);
      }
    };

    const hasDevanagari = DEVANAGARI.test(currentVal);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!disableDotPhrases && (e.key === ' ' || e.key === 'Enter')) {
        const el = internalRef.current;
        if (el) {
          const cursor = el.selectionStart;
          const { newText, expanded, triggerMatched } = expandDotPhrase(el.value, cursor);
          if (expanded && triggerMatched) {
            e.preventDefault();
            applyValueToTextarea(newText);
            toast.info(`Expanded ${triggerMatched} macro`, { duration: 2000 });
            return;
          }
        }
      }
      onKeyDown?.(e);
    };

    return (
      <div className="relative w-full min-w-0 flex-1">
        <textarea
          className={cn(
            "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            showMic && "pr-16",
            hasDevanagari && "pb-7",
            className
          )}
          ref={combinedRef}
          {...props}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            setCurrentVal(e.target.value);
            onChange?.(e);
          }}
          onInput={(e) => {
            setCurrentVal((e.target as HTMLTextAreaElement).value);
            onInput?.(e);
          }}

        />
        {showMic && (
          <>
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
            <button
              type="button"
              className={cn(
                "absolute top-1.5 right-1.5 h-7 w-7 inline-flex items-center justify-center rounded-md hover:bg-muted transition-colors",
                isListening && "text-destructive animate-pulse"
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
            </button>
          </>
        )}
        {hasDevanagari && (
          <button
            type="button"
            onClick={handleManualTranslate}
            disabled={isTranslating}
            title="Translate Hindi / Marathi text to English"
            className="absolute bottom-1.5 right-2 inline-flex items-center gap-1 rounded bg-primary/10 hover:bg-primary/20 text-primary px-1.5 py-0.5 text-[10px] font-medium transition-colors disabled:opacity-50"
          >
            {isTranslating ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Languages className="h-3 w-3" />
            )}
            Translate (हि/मर → EN)
          </button>
        )}
      </div>
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
