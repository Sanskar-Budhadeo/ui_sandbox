import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Pencil, Trash2, Plus, Check, X, ArrowUp, ArrowDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useClinic } from '@/hooks/useClinic';
import { RX_OPTION_TYPES, RX_DEFAULTS, type RxOptionType } from '@/shared/hooks/useRxOptions';

interface Row { id: string; lookup_type: string; value_code: string; value_label: string; display_order: number }

/** Add / edit / delete / reorder the prescription dropdown lists for one clinic. */
export function RxOptionsManager({ clinicId }: { clinicId?: string | null }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<RxOptionType>('rx_dosage');
  const [newVal, setNewVal] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState('');
  const [editLabel, setEditLabel] = useState('');

  const key = ['rx-options-admin', clinicId];
  const { data: rows = [], isLoading } = useQuery({
    queryKey: key,
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('lookup_values')
        .select('id, lookup_type, value_code, value_label, display_order')
        .eq('clinic_id', clinicId).in('lookup_type', RX_OPTION_TYPES.map((t) => t.type)).order('display_order');
      if (error) throw error;
      return (data || []) as Row[];
    },
  });

  const refresh = () => { qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: ['rx-options', clinicId] }); };
  const run = useMutation({
    mutationFn: async (fn: () => Promise<any>) => { const r = await fn(); if (r?.error) throw r.error; },
    onSuccess: refresh,
    onError: (e: any) => toast.error(e.message || 'Could not save'),
  });
  const tbl = () => (supabase as any).from('lookup_values');

  const list = rows.filter((r) => r.lookup_type === tab);
  const isFreq = tab === 'rx_frequency';

  const loadDefaults = () => run.mutate(() => tbl().insert(RX_DEFAULTS[tab].map((o, i) => ({
    clinic_id: clinicId, lookup_type: tab, value_code: o.value, value_label: o.label, display_order: i, is_active: true, metadata: {},
  }))));

  const add = () => {
    const v = newVal.trim();
    if (!v) return;
    if (list.some((r) => r.value_code.toLowerCase() === v.toLowerCase())) return toast.error('Already in the list');
    run.mutate(() => tbl().insert({ clinic_id: clinicId, lookup_type: tab, value_code: v, value_label: (isFreq && newLabel.trim()) || v,
      display_order: list.length, is_active: true, metadata: {} }));
    setNewVal(''); setNewLabel('');
  };

  const move = (i: number, d: number) => {
    const a = list[i], b = list[i + d];
    if (!a || !b) return;
    run.mutate(async () => {
      await tbl().update({ display_order: i + d }).eq('id', a.id);
      return tbl().update({ display_order: i }).eq('id', b.id);
    });
  };

  if (!clinicId) return <p className="text-sm text-muted-foreground">No clinic selected.</p>;

  return (
    <Tabs value={tab} onValueChange={(v) => { setTab(v as RxOptionType); setEditId(null); }}>
      <TabsList className="flex-wrap h-auto">
        {RX_OPTION_TYPES.map((t) => <TabsTrigger key={t.type} value={t.type}>{t.title}</TabsTrigger>)}
      </TabsList>
      {RX_OPTION_TYPES.map((t) => (
        <TabsContent key={t.type} value={t.type} className="space-y-3">
          <p className="text-xs text-muted-foreground">{t.hint}</p>
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : list.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground space-y-2">
              <p>Doctors currently see the standard list: {RX_DEFAULTS[t.type].map((o) => o.value).join(', ')}.</p>
              <Button size="sm" variant="outline" onClick={loadDefaults}>Start from the standard list</Button>
            </div>
          ) : (
            <div className="divide-y rounded-lg border">
              {list.map((r, i) => (
                <div key={r.id} className="flex items-center gap-2 p-2">
                  {editId === r.id ? (
                    <>
                      <Input className="h-8" value={editVal} onChange={(e) => setEditVal(e.target.value)} />
                      {isFreq && <Input className="h-8" value={editLabel} onChange={(e) => setEditLabel(e.target.value)} placeholder="Plain wording" />}
                      <Button size="icon" variant="ghost" aria-label="Save" onClick={() => {
                        run.mutate(() => tbl().update({ value_code: editVal.trim(), value_label: (isFreq && editLabel.trim()) || editVal.trim() }).eq('id', r.id));
                        setEditId(null);
                      }}><Check className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Cancel" onClick={() => setEditId(null)}><X className="h-4 w-4" /></Button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-sm">{r.value_code}{isFreq && r.value_label !== r.value_code && <span className="text-muted-foreground"> — {r.value_label}</span>}</span>
                      <Button size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => { setEditId(r.id); setEditVal(r.value_code); setEditLabel(r.value_label); }}><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => run.mutate(() => tbl().delete().eq('id', r.id))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Input className="h-9" value={newVal} onChange={(e) => setNewVal(e.target.value)} placeholder={`New ${t.title.toLowerCase()}`}
              onKeyDown={(e) => e.key === 'Enter' && add()} />
            {isFreq && <Input className="h-9" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Plain wording (optional)" />}
            <Button size="sm" onClick={add} disabled={!newVal.trim()}><Plus className="h-4 w-4 mr-1" />Add</Button>
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}

export default function MasterRxOptionsPage() {
  const { clinic } = useClinic();
  return <div className="space-y-2"><h2 className="text-lg font-semibold">Prescription dropdowns</h2><RxOptionsManager clinicId={clinic?.id} /></div>;
}
