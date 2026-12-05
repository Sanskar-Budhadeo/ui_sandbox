import React, { useEffect, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SUPPORTED_LANGUAGES } from '@/contexts/TranslationContext';
import { setReportLanguage } from '@/lib/reportLanguage';
import { cn } from '@/lib/utils';

const LANGS = SUPPORTED_LANGUAGES.filter((l) => l.code === 'en' || l.region === 'indian');

/**
 * Optional per-scan report language, shown right after the area is chosen.
 * Starts at English every time (no extra step); picking another language
 * makes the shared report bilingual (English + that language).
 * Device-only: never written to anyone's profile.
 */
export const ScanReportLanguageSelect: React.FC<{ className?: string; triggerClassName?: string }> = ({ className, triggerClassName }) => {
  const [lang, setLang] = useState('en');
  useEffect(() => { setReportLanguage('en', { deviceOnly: true }); }, []);
  const change = (code: string) => {
    setLang(code);
    setReportLanguage(code, { deviceOnly: true });
  };
  return (
    <div className={className}>
      <p className="text-[11px] text-muted-foreground mb-1">Report language</p>
      <Select value={lang} onValueChange={change}>
        <SelectTrigger className={cn('h-10', triggerClassName)}><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-72">
          {LANGS.map((l) => (
            <SelectItem key={l.code} value={l.code}>
              {l.code === 'en' ? 'English only' : `English + ${l.name} (${l.nativeName})`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

export default ScanReportLanguageSelect;
