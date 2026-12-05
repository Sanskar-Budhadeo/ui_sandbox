import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SUPPORTED_LANGUAGES } from '@/contexts/TranslationContext';
import { cn } from '@/lib/utils';

interface Props {
  onDone: (code: string) => void;
}

/** First-install screen: pick the app + report language before anything else. */
export const FirstLaunchLanguagePicker: React.FC<Props> = ({ onDone }) => {
  const [selected, setSelected] = useState('en');
  const [q, setQ] = useState('');
  const langs = useMemo(
    () =>
      SUPPORTED_LANGUAGES.filter((l) => l.code === 'en' || l.region === 'indian').filter(
        (l) => !q || l.name.toLowerCase().includes(q.toLowerCase()) || l.nativeName.includes(q),
      ),
    [q],
  );

  return (
    <div className="fixed inset-0 flex flex-col bg-background" translate="no">
      <div className="relative bg-[#0a0a0a] px-6 pb-10 pt-[calc(2.5rem+env(safe-area-inset-top))] overflow-hidden">
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-emerald-500/20 blur-3xl" />
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative text-2xl font-semibold text-primary-foreground"
        >
          Choose your <span className="text-emerald-400">language</span>
        </motion.h1>
        <p className="relative mt-1 text-sm text-primary-foreground/60">अपनी भाषा चुनें · तुमची भाषा निवडा</p>
      </div>

      <div className="-mt-5 flex min-h-0 flex-1 flex-col rounded-t-3xl bg-background px-4 pt-4 shadow-2xl">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search language" className="h-10 pl-9" />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto pb-4">
          {langs.map((l) => (
            <button
              key={l.code}
              onClick={() => setSelected(l.code)}
              className={cn(
                'flex items-center justify-between rounded-xl border p-3 text-left transition-colors',
                selected === l.code ? 'border-primary bg-accent' : 'border-border bg-card',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate text-base font-medium text-foreground">{l.nativeName}</span>
                <span className="block text-xs text-muted-foreground">{l.name}</span>
              </span>
              {selected === l.code && <Check className="h-4 w-4 shrink-0 text-primary" />}
            </button>
          ))}
        </div>
        <div className="pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2">
          <Button className="h-11 w-full" onClick={() => onDone(selected)}>
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
};
