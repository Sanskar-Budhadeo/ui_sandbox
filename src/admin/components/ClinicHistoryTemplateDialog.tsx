import React from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ArrowUp, ArrowDown } from 'lucide-react';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ClinicAISummaryTemplateEditor } from './ClinicAISummaryTemplateEditor';
import { HISTORY_COLUMNS, resolveHistoryTemplate, type HistoryColumnKey } from '@/lib/patientHistory/historyTemplate';

interface Props { clinic: { id: string; name: string } | null; onClose: () => void }

/** Super admin: choose columns/order/labels of the one-click patient history per clinic. */
export const ClinicHistoryTemplateDialog: React.FC<Props> = ({ clinic, onClose }) => {
  const [order, setOrder] = React.useState<HistoryColumnKey[]>([]);
  const [enabled, setEnabled] = React.useState<Set<HistoryColumnKey>>(new Set());
  const [labels, setLabels] = React.useState<Partial<Record<HistoryColumnKey, string>>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!clinic) return;
    (async () => {
      const { data } = await (supabase as any).from('clinics').select('history_template').eq('id', clinic.id).maybeSingle();
      const t = resolveHistoryTemplate(data?.history_template);
      const rest = HISTORY_COLUMNS.map((c) => c.key).filter((k) => !t.columns.includes(k));
      setOrder([...t.columns, ...rest]);
      setEnabled(new Set(t.columns));
      setLabels(t.labels || {});
    })();
  }, [clinic]);

  const move = (i: number, dir: -1 | 1) => setOrder((o) => {
    const n = [...o]; const j = i + dir; if (j < 0 || j >= n.length) return o;
    [n[i], n[j]] = [n[j], n[i]]; return n;
  });

  const save = async () => {
    if (!clinic) return;
    const columns = order.filter((k) => enabled.has(k));
    if (!columns.length) { toast.error('Keep at least one column'); return; }
    setSaving(true);
    const { error } = await (supabase as any).from('clinics').update({ history_template: { columns, labels } }).eq('id', clinic.id);
    setSaving(false);
    if (error) toast.error(error.message); else { toast.success('Patient history template saved'); onClose(); }
  };

  return (
    <Dialog open={!!clinic} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Patient Summary Templates — {clinic?.name}</DialogTitle></DialogHeader>
        <Tabs defaultValue="history">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="history">Complete History</TabsTrigger>
            <TabsTrigger value="ai">AI Summary</TabsTrigger>
          </TabsList>
          <TabsContent value="history">
        <div className="space-y-2">
          {order.map((k, i) => {
            const def = HISTORY_COLUMNS.find((c) => c.key === k)!;
            return (
              <div key={k} className="flex items-center gap-2">
                <Switch checked={enabled.has(k)} onCheckedChange={(v) => setEnabled((s) => { const n = new Set(s); v ? n.add(k) : n.delete(k); return n; })} />
                <Input className="h-9" value={labels[k] ?? def.label} onChange={(e) => setLabels((l) => ({ ...l, [k]: e.target.value }))} />
                <Button variant="ghost" size="icon" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
              </div>
            );
          })}
        </div>
        <DialogFooter className="mt-3"><Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save template'}</Button></DialogFooter>
          </TabsContent>
          <TabsContent value="ai">{clinic && <ClinicAISummaryTemplateEditor clinicId={clinic.id} onSaved={onClose} />}</TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
