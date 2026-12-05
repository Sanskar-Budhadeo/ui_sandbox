import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, RefreshCw, Edit2, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import LoyaltyLevelDialog, { type LoyaltyLevel } from './LoyaltyLevelDialog';
import { recalcLoyaltyLevels } from './recalcLevels';

export default function LoyaltyLevelsTab({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LoyaltyLevel | null>(null);
  const [recalculating, setRecalculating] = useState(false);

  const { data: segments = [] } = useQuery({
    queryKey: ['patient-segments', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('patient_segments')
        .select('id, name')
        .eq('clinic_id', clinicId)
        .order('name');
      if (error) throw error;
      return data || [];
    },
  });

  const { data: levels = [], isLoading } = useQuery({
    queryKey: ['loyalty-levels', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('loyalty_levels' as any)
        .select('*, segment:patient_segments!loyalty_levels_segment_id_fkey(name)')
        .eq('clinic_id', clinicId)
        .order('priority', { ascending: false });
      if (error) throw error;
      return (data || []) as any[];
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['loyalty-levels', clinicId] });

  const toggleActive = async (id: string, is_active: boolean) => {
    const { error } = await supabase.from('loyalty_levels' as any).update({ is_active }).eq('id', id);
    if (error) return toast.error(error.message);
    refresh();
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this loyalty level?')) return;
    const { error } = await supabase.from('loyalty_levels' as any).delete().eq('id', id);
    if (error) return toast.error(error.message);
    toast.success('Level deleted');
    refresh();
  };

  const handleRecalc = async () => {
    setRecalculating(true);
    try {
      const r = await recalcLoyaltyLevels(clinicId);
      toast.success(`Evaluated ${r.evaluated} patients · ${r.assigned} assigned · ${r.removed} removed`);
    } catch (e: any) {
      toast.error(e.message || 'Recalculation failed');
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold">Loyalty Levels</h3>
          <p className="text-sm text-muted-foreground">
            Link patient segments to discount &amp; points benefits. Each patient is assigned to their highest-priority matching level.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRecalc} disabled={recalculating || levels.length === 0}>
            {recalculating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Recalculate Levels
          </Button>
          <Button onClick={() => { setEditing(null); setOpen(true); }} disabled={segments.length === 0}>
            <Plus className="h-4 w-4 mr-2" />Add Level
          </Button>
        </div>
      </div>

      {segments.length === 0 && (
        <Card><CardContent className="py-6 text-sm text-muted-foreground text-center">
          Create at least one segment under Marketing → Segments before adding loyalty levels.
        </CardContent></Card>
      )}

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-4">Loading…</p>
          ) : levels.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">No loyalty levels yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Segment</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Benefits</TableHead>
                  <TableHead>Max Inactive</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {levels.map((l: any) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">{l.level_name}</TableCell>
                    <TableCell>{l.segment?.name || '—'}</TableCell>
                    <TableCell>{l.priority}</TableCell>
                    <TableCell className="space-x-1">
                      {l.benefit_discount_enabled && (
                        <Badge variant="secondary">
                          {l.discount_type === 'percent' ? `${l.discount_value}%` : `₹${l.discount_value}`} off
                        </Badge>
                      )}
                      {l.benefit_points_enabled && (
                        <Badge variant="secondary">{l.points_percent}% pts · {l.point_expiry_days}d</Badge>
                      )}
                    </TableCell>
                    <TableCell>{l.max_inactive_days}d</TableCell>
                    <TableCell>
                      <Switch checked={l.is_active} onCheckedChange={(v) => toggleActive(l.id, v)} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(l); setOpen(true); }}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(l.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <LoyaltyLevelDialog
        open={open}
        onOpenChange={setOpen}
        clinicId={clinicId}
        segments={segments as any}
        initial={editing}
        onSaved={refresh}
      />
    </div>
  );
}
