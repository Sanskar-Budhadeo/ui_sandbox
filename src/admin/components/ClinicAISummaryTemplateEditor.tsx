import React from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { AI_SUMMARY_SECTIONS, resolveAiSummaryTemplate, type AiSummarySectionKey } from '@/lib/patientHistory/aiSummaryTemplate';

/** Super admin: per-clinic AI summary sections, names, order and extra instructions. */
export const ClinicAISummaryTemplateEditor: React.FC<{ clinicId: string; onSaved: () => void }> = ({ clinicId, onSaved }) => {
  const [order, setOrder] = React.useState<AiSummarySectionKey[]>([]);
  const [enabled, setEnabled] = React.useState<Set<AiSummarySectionKey>>(new Set());
  const [labels, setLabels] = React.useState<Partial<Record<AiSummarySectionKey, string>>>({});
  const [instructions, setInstructions] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const load = (raw: any) => {
    const t = resolveAiSummaryTemplate(raw);
    const rest = AI_SUMMARY_SECTIONS.map((s) => s.key).filter((k) => !t.sections.includes(k));
    setOrder([...t.sections, ...rest]);
    setEnabled(new Set(t.sections));
    setLabels(t.labels || {});
    setInstructions(t.instructions || '');
  };

  React.useEffect(() => {
    (async () => {
      const { data } = await (supabase as any).from('clinics').select('ai_summary_template').eq('id', clinicId).maybeSingle();
      load(data?.ai_summary_template);
    })();
  }, [clinicId]);

  const move = (i: number, dir: -1 | 1) => setOrder((o) => {
    const n = [...o]; const j = i + dir; if (j < 0 || j >= n.length) return o;
    [n[i], n[j]] = [n[j], n[i]]; return n;
  });

  const persist = async (value: any) => {
    setSaving(true);
    const { error } = await (supabase as any).from('clinics').update({ ai_summary_template: value }).eq('id', clinicId);
    setSaving(false);
    if (error) { toast.error(error.message); return false; }
    return true;
  };

  const save = async () => {
    const sections = order.filter((k) => enabled.has(k));
    if (!sections.length) { toast.error('Keep at least one section'); return; }
    if (await persist({ sections, labels, instructions: instructions.slice(0, 1000) })) { toast.success('AI summary template saved'); onSaved(); }
  };

  const reset = async () => {
    if (await persist(null)) { load(null); toast.success('Reset to Medikno default'); }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {order.map((k, i) => {
          const def = AI_SUMMARY_SECTIONS.find((s) => s.key === k)!;
          return (
            <div key={k} className="flex items-center gap-2">
              <Switch checked={enabled.has(k)} onCheckedChange={(v) => setEnabled((s) => { const n = new Set(s); v ? n.add(k) : n.delete(k); return n; })} />
              <Input className="h-9" title={def.hint} value={labels[k] ?? def.label} onChange={(e) => setLabels((l) => ({ ...l, [k]: e.target.value }))} />
              <Button variant="ghost" size="icon" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
            </div>
          );
        })}
      </div>
      <Textarea
        rows={3}
        maxLength={1000}
        placeholder="Extra instructions for this clinic (optional), e.g. focus on cosmetic treatment response"
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
      />
      <div className="flex justify-between">
        <Button variant="outline" onClick={reset} disabled={saving}><RotateCcw className="h-4 w-4 mr-1.5" />Use default</Button>
        <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save AI template'}</Button>
      </div>
    </div>
  );
};
