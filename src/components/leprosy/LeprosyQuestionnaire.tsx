import React from 'react';
import { cn } from '@/lib/utils';
import { QUESTIONS, type Lang, type LeprosyView } from './leprosyTypes';

interface Props {
  view: LeprosyView;
  lang: Lang;
  answers: Record<string, string>;
  onChange: (id: string, value: string) => void;
}

export const LeprosyQuestionnaire: React.FC<Props> = ({ view, lang, answers, onChange }) => {
  const operator = view !== 'kiosk';
  const qs = QUESTIONS.filter((q) => operator || !q.operatorOnly);
  const groups = Array.from(new Set(qs.map((q) => q.group)));

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g} className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">{g}</h3>
          {qs.filter((q) => q.group === g).map((q) => {
            const label = operator ? q.clinical || q.text.en : q.text[lang] || q.text.en;
            return (
              <div key={q.id} className="rounded-xl border border-border bg-card p-3">
                <p className={cn('font-medium text-foreground', view === 'kiosk' ? 'text-base' : 'text-sm')}>{label}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {q.options?.map((o) => {
                    const active = answers[q.id] === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => onChange(q.id, o.value)}
                        className={cn(
                          'rounded-full border px-3 py-1.5 transition-colors',
                          view === 'kiosk' ? 'text-base min-h-11 px-4' : 'text-xs',
                          active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-muted',
                        )}
                      >
                        {(operator ? o.label.en : o.label[lang]) || o.label.en}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
};

export default LeprosyQuestionnaire;
