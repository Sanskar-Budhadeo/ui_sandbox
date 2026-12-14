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
    <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-4" translate="no">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div className="space-y-1.5 rounded-lg border border-stone-200 bg-[#FCFCFB] p-3.5">
          <label className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Languages className="h-4 w-4 text-slate-700" /> App language
          </label>
          <Select
            value={currentLanguage.code}
            onValueChange={(v) => {
              try { localStorage.setItem('mediknow_language_user', '1'); } catch { /* ignore */ }
              changeLanguage(v);
            }}
          >
            <SelectTrigger className="h-10 bg-white border-stone-200"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              {LANGS.map((l) => (
                <SelectItem key={l.code} value={l.code}>{l.nativeName} · {l.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5 rounded-lg border border-stone-200 bg-[#FCFCFB] p-3.5">
          <label className="flex items-center gap-2 text-sm font-medium text-foreground">
            <FileText className="h-4 w-4 text-slate-700" /> Report language
          </label>
          <Select
            value={reportLang}
            onValueChange={async (v) => {
              setReportLang(v);
              await setReportLanguage(v, { deviceOnly });
              toast.success(v === 'en' ? 'Reports will be in English' : 'Reports will include English plus this language');
            }}
          >
            <SelectTrigger className="h-10 bg-white border-stone-200"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              {LANGS.map((l) => (
                <SelectItem key={l.code} value={l.code}>{l.nativeName} · {l.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">When a language other than English is chosen, each report comes in English first, then in that language. Ingredient and medicine names stay in English.</p>
        </div>
      </div>
    </div>
  );
};
