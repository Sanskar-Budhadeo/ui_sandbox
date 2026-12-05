import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Sparkles } from 'lucide-react';

interface PredictionProcedure {
  id: string;
  name: string;
  category: 'face' | 'hair_scalp' | 'skin' | 'body';
  description: string;
  body_area: string | null;
  week_timeline: number[];
  prompt_template: string;
  is_active: boolean;
  sort_order: number;
}

const emptyForm = {
  name: '',
  category: 'face' as PredictionProcedure['category'],
  description: '',
  body_area: '',
  week_timeline: '2,4,8,12',
  prompt_template:
    'Photorealistic prediction of the same person from the attached photo, {week} weeks after {procedure_name} on the {area}. Preserve identity, features, lighting, and framing. Show a natural, clinically realistic result appropriate for week {week}.',
  is_active: true,
  sort_order: 0,
};

export default function PredictionProceduresMaster() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PredictionProcedure | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: items, isLoading } = useQuery({
    queryKey: ['prediction-procedures-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('prediction_procedures')
        .select('*')
        .order('sort_order');
      if (error) throw error;
      return data as unknown as PredictionProcedure[];
    },
  });

  const parseWeeks = (s: string) =>
    s.split(',').map((x) => parseInt(x.trim(), 10)).filter((n) => Number.isFinite(n) && n > 0);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        description: form.description,
        body_area: form.body_area || null,
        week_timeline: parseWeeks(form.week_timeline),
        prompt_template: form.prompt_template,
        is_active: form.is_active,
        sort_order: form.sort_order,
      };
      if (editing) {
        const { error } = await supabase.from('prediction_procedures').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('prediction_procedures').insert(payload as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prediction-procedures-admin'] });
      qc.invalidateQueries({ queryKey: ['prediction-procedures'] });
      toast.success(editing ? 'Procedure updated' : 'Procedure created');
      reset();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prediction_procedures').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prediction-procedures-admin'] });
      toast.success('Deleted');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const reset = () => {
    setOpen(false);
    setEditing(null);
    setForm(emptyForm);
  };

  const openEdit = (p: PredictionProcedure) => {
    setEditing(p);
    setForm({
      name: p.name,
      category: p.category,
      description: p.description,
      body_area: p.body_area || '',
      week_timeline: (p.week_timeline || []).join(','),
      prompt_template: p.prompt_template,
      is_active: p.is_active,
      sort_order: p.sort_order,
    });
    setOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Prediction Procedures</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Procedures available in the Prediction Scan type (Kiosk & Dermatoscope). Only active procedures are shown to doctors.
          </p>
        </div>
        <Button onClick={() => { setEditing(null); setForm(emptyForm); setOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" /> Add Procedure
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Procedures</CardTitle>
          <CardDescription>{items?.length || 0} total</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground text-sm">Loading…</p>
          ) : (
            <div className="space-y-3">
              {items?.map((p) => (
                <div key={p.id} className="border border-border rounded-lg p-4 flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{p.name}</span>
                      <Badge variant="outline" className="text-xs">{p.category}</Badge>
                      {!p.is_active && <Badge variant="secondary" className="text-xs">Inactive</Badge>}
                      <span className="text-xs text-muted-foreground">
                        Weeks: {(p.week_timeline || []).join(', ')}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{p.description}</p>
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2 font-mono">{p.prompt_template}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(p)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Delete ${p.name}?`)) del.mutate(p.id); }}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : reset())}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Procedure' : 'New Prediction Procedure'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v: any) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="face">Face</SelectItem>
                    <SelectItem value="hair_scalp">Hair & Scalp</SelectItem>
                    <SelectItem value="skin">Skin</SelectItem>
                    <SelectItem value="body">Body</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Description (shown in report)</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Body area (used in prompt as {'{area}'})</Label>
                <Input value={form.body_area} onChange={(e) => setForm({ ...form, body_area: e.target.value })} placeholder="lips, forehead, scalp…" />
              </div>
              <div>
                <Label>Week timeline (comma-separated)</Label>
                <Input value={form.week_timeline} onChange={(e) => setForm({ ...form, week_timeline: e.target.value })} placeholder="2,4,8,12" />
              </div>
            </div>
            <div>
              <Label>AI Prompt Template</Label>
              <Textarea
                value={form.prompt_template}
                onChange={(e) => setForm({ ...form, prompt_template: e.target.value })}
                rows={6}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Placeholders: <code>{'{week}'}</code>, <code>{'{procedure_name}'}</code>, <code>{'{area}'}</code>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <Label>Sort order</Label>
                <Input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })} />
              </div>
              <div className="flex items-center gap-2 h-10">
                <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                <Label>Active</Label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={reset}>Cancel</Button>
              <Button onClick={() => save.mutate()} disabled={!form.name.trim() || !form.prompt_template.trim()}>
                {editing ? 'Update' : 'Create'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
