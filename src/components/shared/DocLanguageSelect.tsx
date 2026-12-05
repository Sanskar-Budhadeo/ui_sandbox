import { useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { getDocLanguage, setDocLanguage } from '@/lib/translation/documentTranslate';

type Lang = { code: string; name: string };
let cache: Lang[] | null = null;

export const useDocLanguages = () => {
  const [langs, setLangs] = useState<Lang[]>(cache || []);
  useEffect(() => {
    if (cache) return;
    (supabase as any).from('prescription_languages').select('code, name').eq('is_active', true).order('sort_order')
      .then(({ data }: any) => { cache = data || []; setLangs(cache!); });
  }, []);
  return langs;
};

/** Language picker for printed documents. Choice is remembered on this device. */
export const DocLanguageSelect = ({ value, onChange, className = '' }: { value?: string; onChange?: (code: string) => void; className?: string }) => {
  const langs = useDocLanguages();
  const [local, setLocal] = useState(getDocLanguage());
  const current = value ?? local;
  return (
    <label className={`inline-flex items-center gap-1 ${className}`} title="Document language">
      <Languages className="h-3.5 w-3.5 text-muted-foreground" />
      <select
        aria-label="Document language"
        value={current}
        onChange={(e) => { setLocal(e.target.value); setDocLanguage(e.target.value); onChange?.(e.target.value); }}
        className="h-8 rounded-md border border-input bg-background px-2 text-xs"
      >
        <option value="en">English</option>
        {langs.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
      </select>
    </label>
  );
};
