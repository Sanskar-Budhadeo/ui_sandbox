import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Star } from 'lucide-react';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface ScheduleTemplate {
  id: string;
  clinic_id: string;
  name: string;
  description: string | null;
  target_type: 'doctor' | 'staff' | 'both';
  days: Array<{ day_of_week: number; start_time: string; end_time: string; is_active: boolean }>;
  is_system: boolean;
}

interface Props {
  clinicId: string | null;
}

export default function ScheduleTemplatesTab({ clinicId }: Props) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ScheduleTemplate | null>(null);
  const [creating, setCreating] = useState(false);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['schedule-templates', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('schedule_templates')
        .select('*')
        .eq('clinic_id', clinicId!)
        .order('is_system', { ascending: false })
        .order('name');
      if (error) throw error;
      return (data || []) as ScheduleTemplate[];
    },
  });

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this template?')) return;
    const { error } = await (supabase as any).from('schedule_templates').delete().eq('id', id);
    if (error) return toast.error(error.message);
    toast.success('Template deleted');
    qc.invalidateQueries({ queryKey: ['schedule-templates', clinicId] });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          Reusable Mon–Sat working-hour patterns. Apply them to doctors or staff in one click.
        </p>
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4 mr-1" />New Template
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Working Days</TableHead>
                <TableHead>Hours</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>
              ) : templates.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">No templates yet.</TableCell></TableRow>
              ) : templates.map(t => {
                const activeDays = (t.days || []).filter(d => d.is_active);
                const sample = activeDays[0];
                return (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="font-medium flex items-center gap-1.5">
                        {t.name}
                        {t.is_system && <Star className="h-3 w-3 text-scoring-good" />}
                      </div>
                      {t.description && <div className="text-xs text-muted-foreground">{t.description}</div>}
                    </TableCell>
                    <TableCell><Badge variant="outline" className="capitalize">{t.target_type}</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {DAYS.map((label, i) => {
                          const on = activeDays.some(d => d.day_of_week === i);
                          return (
                            <span key={i} className={'text-[10px] px-1.5 py-0.5 rounded ' + (on ? 'bg-primary/10 text-primary font-semibold' : 'bg-muted text-muted-foreground')}>
                              {label}
                            </span>
                          );
                        })}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {sample ? `${sample.start_time.slice(0, 5)}–${sample.end_time.slice(0, 5)}` : '—'}
                      {activeDays.length > 1 && activeDays.some(d => d.start_time !== sample.start_time || d.end_time !== sample.end_time) && (
                        <span className="text-xs text-muted-foreground"> (varies)</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(t)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-scoring-poor" onClick={() => handleDelete(t.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {(creating || editing) && (
        <TemplateEditorDialog
          clinicId={clinicId}
          template={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['schedule-templates', clinicId] });
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function TemplateEditorDialog({ clinicId, template, onClose, onSaved }: any) {
  const [name, setName] = useState<string>(template?.name || '');
  const [description, setDescription] = useState<string>(template?.description || '');
  const [targetType, setTargetType] = useState<'doctor' | 'staff' | 'both'>(template?.target_type || 'both');
  const [rows, setRows] = useState<any[]>(
    DAYS.map((_, i) => {
      const ex = (template?.days || []).find((d: any) => d.day_of_week === i);
      return {
        day_of_week: i,
        is_active: ex?.is_active ?? (i >= 1 && i <= 6),
        start_time: ex?.start_time?.slice(0, 5) || '09:00',
        end_time: ex?.end_time?.slice(0, 5) || '18:00',
      };
    })
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim()) return toast.error('Template name is required');
    setSaving(true);
    try {
      const payload = {
        clinic_id: clinicId,
        name: name.trim(),
        description: description.trim() || null,
        target_type: targetType,
        days: rows.map(r => ({
          day_of_week: r.day_of_week,
          start_time: r.start_time,
          end_time: r.end_time,
          is_active: r.is_active,
        })),
      };
      if (template?.id) {
        const { error } = await (supabase as any).from('schedule_templates').update(payload).eq('id', template.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from('schedule_templates').insert(payload);
        if (error) throw error;
      }
      toast.success('Template saved');
      onSaved();
    } catch (e: any) {
      toast.error(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{template ? 'Edit Template' : 'New Schedule Template'}</DialogTitle>
          <DialogDescription>Pick the days and timings. Apply to doctors or staff later.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Name</Label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="Mon–Sat 9–6" />
            </div>
            <div>
              <Label className="text-xs">Applies to</Label>
              <Select value={targetType} onValueChange={(v: any) => setTargetType(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="both">Doctors & Staff</SelectItem>
                  <SelectItem value="doctor">Doctors only</SelectItem>
                  <SelectItem value="staff">Staff only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Description (optional)</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Standard full-day shift" />
          </div>
          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {rows.map((r, idx) => (
              <div key={r.day_of_week} className="flex items-center gap-3 p-2 rounded border">
                <Switch checked={r.is_active} onCheckedChange={(v) => setRows(prev => prev.map((x, i) => i === idx ? { ...x, is_active: v } : x))} />
                <Label className="w-10 text-sm">{DAYS[r.day_of_week]}</Label>
                <Input type="time" value={r.start_time} disabled={!r.is_active}
                  onChange={(e) => setRows(prev => prev.map((x, i) => i === idx ? { ...x, start_time: e.target.value } : x))}
                  className="w-28 h-8" />
                <span className="text-muted-foreground text-xs">to</span>
                <Input type="time" value={r.end_time} disabled={!r.is_active}
                  onChange={(e) => setRows(prev => prev.map((x, i) => i === idx ? { ...x, end_time: e.target.value } : x))}
                  className="w-28 h-8" />
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save Template'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
