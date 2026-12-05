import React, { useState } from 'react';
import { Languages, FileText } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SUPPORTED_LANGUAGES, useTranslation } from '@/contexts/TranslationContext';
import { getReportLanguage, setReportLanguage } from '@/lib/reportLanguage';
import { toast } from 'sonner';

const LANGS = SUPPORTED_LANGUAGES.filter((l) => l.code === 'en' || l.region === 'indian');

/** App language (whole interface) and Report language (AI reports) — set separately. */
export const LanguageSettingsCard: React.FC<{ deviceOnly?: boolean }> = ({ deviceOnly }) => {
  const { currentLanguage, changeLanguage } = useTranslation();
  const [reportLang, setReportLang] = useState(getReportLanguage());

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4 space-y-4" translate="no">
      <div className="space-y-1.5">
        <label className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Languages className="h-4 w-4 text-primary" /> App language
        </label>
        <Select
          value={currentLanguage.code}
          onValueChange={(v) => {
            try { localStorage.setItem('mediknow_language_user', '1'); } catch { /* ignore */ }
            changeLanguage(v);
          }}
        >
          <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
          <SelectContent className="max-h-72">
            {LANGS.map((l) => (
              <SelectItem key={l.code} value={l.code}>{l.nativeName} · {l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <label className="flex items-center gap-2 text-sm font-medium text-foreground">
          <FileText className="h-4 w-4 text-primary" /> Report language
        </label>
        <Select
          value={reportLang}
          onValueChange={async (v) => {
            setReportLang(v);
            await setReportLanguage(v, { deviceOnly });
            toast.success(v === 'en' ? 'Reports will be in English' : 'Reports will include English plus this language');
          }}
        >
          <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
          <SelectContent className="max-h-72">
            {LANGS.map((l) => (
              <SelectItem key={l.code} value={l.code}>{l.nativeName} · {l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">When a language other than English is chosen, each report comes in English first, then in that language. Ingredient and medicine names stay in English.</p>
      </div>
    </div>
  );
};
